"""Models the satellite antennas on top of an aircraft, as layers that come apart upwards.

Steered antenna with its radome, flat electronic antenna with its low radome, the piece of
fuselage skin below them, and the blade antenna of the belly for networks on the ground.
Sizes: data/raw/remote/aircraft.json. Place on the fuselage: src/lib/remote/layout/aircraft.json.
How it was made, what was compared and what is our own choice: research/part-06/modelling-antennas.md.

Frame: x forward, y up, z to starboard, metres; origin on the skin at the crown, below the
middle of the radome. Blender's axes while modelling: (x, -z, y).

Run:  .venv/bin/python scripts/assets/build_antennas.py --layout   # writes layout/antennas.json only
      .venv/bin/python scripts/assets/build_antennas.py            # layout and model
"""

import json
import pathlib
import sys

import numpy as np
from scipy.interpolate import PchipInterpolator

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/remote/layout/antennas.json"
CRAFT = json.loads((ROOT / "src/lib/remote/layout/aircraft.json").read_text())
TAU = 2 * np.pi

# ── The fuselage below ─────────────────────────────────────────────────────────
AT = np.array(CRAFT["radome"]["at"], float)
_row = {k: np.array([s[i] for s in CRAFT["fuselage"]["stations"]])[::-1] for i, k in enumerate(CRAFT["fuselage"]["columns"])}
TOP, HALF, MID = (float(np.interp(AT[0], _row["x"], _row[k])) for k in ("top", "half", "mid"))


def skin_y(z, out=0.0):
    """Height of the outer skin, moved outwards by `out`, above its crown. The section is constant here."""
    z = np.asarray(z, float)
    return MID + (TOP - MID + out) * np.sqrt(np.clip(1 - (z / (HALF + out)) ** 2, 0, None)) - AT[1]


def ground_y(x, z):
    """Height on which the shells and their seals stand: the doubler, and beyond its edge a short ramp down to the skin."""
    s = np.arcsin(np.clip(np.asarray(z, float) / HALF, -1, 1)) * HALF
    past = np.maximum(np.abs(x) - 1.15, np.abs(s) - 0.45)
    return skin_y(z) + 0.0023 * np.clip(1 - (past - 0.008) / 0.02, 0, 1)


def skin_point(x, s, out=0.0):
    """Point of the skin at `s`, the angle from the crown times its radius, positive to starboard."""
    a = np.asarray(s, float) / HALF
    return np.stack(np.broadcast_arrays(x, MID + (TOP - MID + out) * np.cos(a) - AT[1], (HALF + out) * np.sin(a)), -1)


_pitch, _one = CRAFT["frames"]["pitch"], CRAFT["frames"]["one"]
_k = np.arange(np.ceil((AT[0] - 1.6 - _one) / _pitch), np.floor((AT[0] + 1.6 - _one) / _pitch) + 1)
FRAMES = [round(float(_one + k * _pitch - AT[0]), 4) for k in _k]  # frames of the fuselage near the antenna
OPENINGS = [
    {**o, "at": (np.array(o["at"], float) - AT).round(4).tolist()} for o in CRAFT["radome"]["openings"]
]
LUGS = [tuple(p) for p in CRAFT["radome"]["lugs"]]
INNER = [x for x in FRAMES if abs(x) < 1.45]  # those that cross the piece of skin

# ── Heights and sizes, metres ──────────────────────────────────────────────────
SKIN = {"x": (-1.46, 1.46), "s": (-0.86, 0.86), "thick": 0.0022}
DOUBLER = 0.002
PLATE_TOP = 0.055
CENTRE = 0.15  # the antenna stands a little before the middle
AXIS_Y = PLATE_TOP + 0.129
PANEL = (0.060, 0.165, 0.830)
REACH = 0.4735  # radius that the turning antenna sweeps
SHELL = 0.010

# ── Radome of the steered antenna ──────────────────────────────────────────────
LENGTH, WIDTH, HEIGHT = (CRAFT["radome"][k] for k in ("length", "width", "height"))
SHIFT = 0.27  # the highest point lies this far before the middle
_front = PchipInterpolator([0, 0.2, 0.4, 0.6, 0.78, 0.9, 1], [1, 0.992, 0.935, 0.765, 0.475, 0.215, 0])
_rear = PchipInterpolator([0, 0.2, 0.4, 0.6, 0.78, 0.9, 0.95, 1], [1, 0.982, 0.875, 0.655, 0.415, 0.252, 0.175, 0])


def radome_point(k, w, inset=0.0):
    """Outer surface: k from the top (0) to the edge (1), w around it, 0 in front, π/2 to starboard."""
    k, w = np.broadcast_arrays(np.asarray(k, float), np.asarray(w, float))
    c, n = np.cos(w), np.sin(w)
    e = 2 / 2.35
    x0, z0 = np.sign(c) * np.abs(c) ** e, np.sign(n) * np.abs(n) ** e
    narrow = 1 - 0.2 * np.clip(-x0, 0, 1) ** 1.6
    x = x0 * LENGTH / 2 * k + SHIFT * (1 - k * k)
    z = z0 * WIDTH / 2 * k * narrow
    ahead, behind = np.clip(x0, 0, 1) ** 2.2, np.clip(-x0, 0, 1) ** 2.2
    side = (1 - np.clip(k, 0, 1) ** 3.6) ** (1 / 3.6)
    share = _front(k) * ahead + _rear(k) * behind + side * (1 - ahead - behind)
    return np.stack([x, HEIGHT * share + skin_y(z), z], -1)


# ── Cables and the way of the signal ───────────────────────────────────────────
# Connectors in the sealed plugs of the skin, [x, z]. The cables of the cabin end at the same points: layout/aircabin.json, equipment.crown.
PLUGS = {"transmit": (-0.40, 0.335), "receive": (-0.48, 0.335), "power": (-0.32, -0.345), "control": (-0.41, -0.335)}
PLUG_TOP = 0.034  # above the skin


GIRDER = {"x": (-0.020, 0.052), "y": (0.095, 0.215), "z": 0.424}
END = (0.424, 0.438)  # the end plates


def frame_coax(out=0.0):
    """Coaxial cable on the turning frame, from the rotary joint to the hollow axis of elevation; `out` for its neighbour."""
    (x0, x1), y0 = GIRDER["x"], GIRDER["y"][0]
    low, inner = PLATE_TOP + 0.0374, x0 + 0.016
    return [
        (CENTRE - 0.024, low, 0.004 + out), (0.075, low, 0.012 + out), (x1 - 0.022 - out, low + 0.001, 0.03 + out), (x1 - 0.024 - out, y0 + 0.035, 0.045 + out),
        (inner + 0.012 + out, 0.150 - out, 0.12), (inner + 0.010, 0.128 + 0.5 * out, 0.2), (inner + 0.014, 0.150 - out, 0.29), (inner + 0.012, 0.135 + out, 0.36),
        (inner + 0.03, 0.158 + 0.6 * out, 0.405), (x1 - 0.008, 0.166 + 0.6 * out, 0.4135),
    ]  # fmt: skip


def cable_courses():
    """Lines of the cables between the fixed half of the rotary joint and the skin."""
    y = PLATE_TOP
    out = {}
    for key, d, start, way in (
        ("transmit", 0.009, (0.1137, 0.0169), [(0.02, 0.06), (-0.17, 0.15), (-0.29, 0.315)]),
        ("receive", 0.009, (0.1101, 0.0035), [(0.0, 0.03), (-0.21, 0.115), (-0.36, 0.295)]),
        ("power", 0.010, (0.1124, -0.0137), [(0.02, -0.06), (-0.12, -0.17), (-0.215, -0.335)]),
        ("control", 0.013, (0.1227, -0.0293), [(0.0, -0.085), (-0.16, -0.2), (-0.275, -0.315)]),
    ):
        r = d / 2
        px, pz = PLUGS[key]
        s = float(skin_y(pz))
        lie = y + r + 0.0022
        points = [(start[0], lie, start[1]), *[(x, lie, z) for x, z in way]]
        points += [(px, lie + 0.012, pz), (px, s + PLUG_TOP, pz)]
        out[key] = {
            "diameter": d,
            "bend": 0.04,
            "points": [[round(float(v), 4) for v in p] for p in points],
        }
    return out


def r(v, n=4):
    return [round(float(q), n) for q in np.ravel(v)]


def layout():
    """Everything that the engine and other packages build against."""
    p = lambda x, y, z: r((x, y, z))  # noqa: E731
    on = lambda k, w: r(radome_point(k, np.radians(w)))  # noqa: E731

    def layer(name, order, distance, key, touch, **more):
        return {"part": name, "order": order, "direction": [0, 1, 0], "distance": distance, "key": key, "touch": touch, **more}

    cables = cable_courses()
    tx, rx = cables["transmit"]["points"], cables["receive"]["points"]
    (txx, txz), (rxx, rxz) = PLUGS["transmit"], PLUGS["receive"]
    ring = [CENTRE, PLATE_TOP]
    FRONT = max(range(len(LUGS)), key=lambda i: LUGS[i][0] + LUGS[i][1])  # the lug nearest to the camera
    end = END[1] - 0.0175  # face of the hollow axis, where the panel takes over
    steered = [
        layer("radome", 7, 2.2, "radome", on(0.55, 52)),
        layer("antenna-panel", 6, 1.5, "panel", p(CENTRE + 0.029, AXIS_Y + 0.03, 0.3), pivot=p(CENTRE, AXIS_Y, 0), axis=[0, 0, 1]),
        layer("turning-frame", 5, 1.16, "turning-frame", p(CENTRE, AXIS_Y, END[1] + 0.0052), pivot=p(CENTRE, ring[1], 0), axis=[0, 1, 0]),
        layer("antenna-base", 4, 0.86, "azimuth-bearing", p(CENTRE + 0.100, PLATE_TOP + 0.0195, 0.107), pivot=p(CENTRE, ring[1], 0)),
        layer("adapter-plate", 3, 0.5, "adapter-plate", p(0.84, PLATE_TOP, 0.197)),
        layer("antenna-cables", 3, 0.5, "coaxial-cables", p(-0.1635, 0.0642, 0.1559), note="lies on adapter-plate and moves with it"),
        layer("mounting-fittings", 2, 0.2, "fittings", p(LUGS[FRONT][0] + 0.045, PLATE_TOP - 0.0085, LUGS[FRONT][1])),
        layer("fuselage-skin", 1, 0, "fuselage-skin", r(skin_point(1.2, 0.5))),
        layer("fuselage-frames", 1, 0, "frames", p(1.46, -0.0588, 0.3812)),
    ]
    unit = [0.411, 0, 0]
    flat = [
        layer("flat-radome", 8, 1.95, "flat-radome", r(flat_radome_point(0.5, np.radians(50)))),
        layer("flat-cover", 7, 1.4, "cover", p(0.7, FLAT["cover"][1], 0.2)),
        layer("flat-elements", 6, 1.17, "radiating-elements", p(0.7, FLAT["elements"][1], 0.2)),
        layer("flat-board", 5, 0.94, "board", p(0.7, FLAT["board"][1], 0.2)),
        layer("flat-cooling", 4, 0.71, "cooling-plate", p(0.7, FLAT["cooling"][1], 0.2)),
        layer("flat-housing", 3, 0.48, "housing", p(0.792, 0.055, 0.2)),
        layer("flat-unit", 2, 0.25, "second-panel", p(-0.1, FLAT["cover"][1], 0.28), note="the second panel stays closed and moves with flat-plate"),
        layer("flat-plate", 2, 0.25, "flat-plate", p(0.8, FLAT["plate"][1], 0.3)),
        layer("flat-cables", 2, 0.25, "cables", p(-0.2, 0.041, 0.345), note="moves with flat-plate"),
        layer("fuselage-skin", 1, 0, "fuselage-skin", r(skin_point(1.2, 0.5))),
        layer("fuselage-frames", 1, 0, "frames", p(1.46, -0.0588, 0.3812)),
    ]
    data = {
        "about": "Satellite antennas on the crown of the aircraft and the antenna for ground networks on its belly. Written by scripts/assets/build_antennas.py --layout; do not edit by hand. Sizes: data/raw/remote/aircraft.json. What is published and what is our choice: research/part-06/modelling-antennas.md.",
        "file": "static/assets/models/antennas-1k.glb",
        "frame": {
            "axes": "x forward, y up, z to starboard, metres",
            "origin": "on the outer skin at the crown, below the middle of the radome",
            "at": r(AT, 3),
            "rule": "`at` is the origin in the frame of the aircraft (layout/aircraft.json, radome.at). No turn and no scale. All parts are in the file at their assembled place in this frame.",
        },
        "explode": {
            "rule": "Position of a layer = assembled place + direction × distance × share (0 assembled, 1 apart). Start from above: the radome leaves first, the layer of lowest order last. `touch` is the point for a leader line at the assembled place; add the same shift. `key` names the text, which is written elsewhere. Parts with the same order belong together.",
            "camera": {
                "rule": "Direction from the assembly to the camera for which the distances were chosen: from front and starboard, slightly above.",
                "azimuth": 42,
                "elevation": 16,
                "from": r([np.cos(np.radians(16)) * np.cos(np.radians(42)), np.sin(np.radians(16)), np.cos(np.radians(16)) * np.sin(np.radians(42))], 3),
            },
        },
        "steered": {
            "layers": steered,
            "azimuth": {
                "parts": ["turning-frame", "antenna-panel"],
                "pivot": p(CENTRE, ring[1], 0),
                "axis": [0, 1, 0],
                "range": None,
                "rule": "Heading a in degrees, 0 forward, positive to starboard: turn both parts about the vertical line through `pivot` by −a about +y. Turns without end.",
            },
            "elevation": {
                "parts": ["antenna-panel"],
                "pivot": p(CENTRE, AXIS_Y, 0),
                "axis": [0, 0, 1],
                "range": [-10, 90],
                "rule": "Elevation e in degrees above the horizon: turn the panel about the line along z through `pivot` by +e about +z, before the turn in azimuth. At e = 0 it looks forward.",
            },
            "panelFace": {"at": p(CENTRE + PANEL[0] / 2, AXIS_Y, 0), "normal": [1, 0, 0], "width": PANEL[2], "height": PANEL[1]},
        },
        "radome": {
            "length": LENGTH,
            "width": WIDTH,
            "height": HEIGHT,
            "shell": SHELL,
            "parts": ["radome", "radome-section"],
            "section": {
                "part": "radome-section",
                "direction": r(np.array([0.45, 0.35, 0.82]) / np.linalg.norm([0.45, 0.35, 0.82]), 3),
                "distance": 0.5,
                "rule": "A piece of the shell that fits exactly into `radome`. Closed it moves with the radome. Taken out, it shows the honeycomb core at the cut and the inside.",
            },
            "outline": {
                "columns": ["x", "top", "half width"],
                "rule": "Height of the centre line above the crown and half width at the edge on the skin, for other models of the same radome.",
                "stations": outline_table(),
            },
        },
        "flat": {
            "layers": flat,
            "units": [
                {"use": "receive", "at": r(unit), "opens": True},
                {"use": "transmit", "at": [-0.411, 0, 0], "opens": False},
            ],
            "face": {"at": [0.411, FLAT["cover"][1], 0], "normal": [0, 1, 0], "length": 0.762, "width": 0.625},
            "rule": "Nothing turns. Show the direction of the beam as a direction that swings above `face`, never as a moving part. The layers are representative: cover, elements, board, cooling plate, housing.",
        },
        "belly": {
            "part": "belly-antenna",
            "size": {"length": 0.383, "width": 0.115, "height": 0.198},
            "places": [{"name": a["name"], "at": a["at"]} for a in CRAFT["antennas"] if a.get("use") == "air to ground"],
            "key": "ground-antenna",
            "touch": p(0.02, -0.12, 0.022),
            "rule": "Modelled at the origin with its foot on y = 0, hanging down. Put it at `at` in the frame of the aircraft, no turn.",
        },
        "passages": {
            "openings": OPENINGS,
            "plugs": {k: r((x, skin_y(z), z)) for k, (x, z) in PLUGS.items()},
            "rule": "`plugs` are the points on the outer skin where each cable goes through a sealed plug. Inside the aircraft the cables go on from 0.06 m below these points.",
        },
        "cables": {
            **cables,
            "rule": "From the fixed half of the rotary joint to the plug in the skin, with the layer adapter-plate. Round the corners with `bend`, as `rounded` in src/lib/travel/path.ts does.",
        },
        "signal": {
            "rule": "Way of a signal from the satellite to the cabin, piece by piece. Shift every piece with its part (explode, azimuth, elevation). The other direction uses `transmit` backwards.",
            "receive": [
                {"part": "antenna-panel", "points": [p(CENTRE + 0.029, AXIS_Y, 0), p(CENTRE - 0.02, AXIS_Y, 0), p(CENTRE - 0.02, AXIS_Y, 0.335), p(CENTRE - 0.018, AXIS_Y - 0.004, 0.378), p(CENTRE - 0.006, AXIS_Y, 0.4105), p(CENTRE, AXIS_Y, end)]},
                {"part": "turning-frame", "points": [p(CENTRE, AXIS_Y, end), *[p(*q) for q in frame_coax()[::-1]], p(CENTRE, PLATE_TOP + 0.0355, 0)]},
                {"part": "antenna-base", "points": [p(CENTRE, PLATE_TOP + 0.0355, 0), p(CENTRE, 0.0637, 0), r(rx[0])]},
                {"part": "antenna-cables", "points": [r(q) for q in rx]},
                {"part": "fuselage-skin", "points": [r(rx[-1]), p(rxx, float(skin_y(rxz)) - 0.06, rxz)]},
            ],
            "transmit": [
                {"part": "antenna-cables", "points": [r(q) for q in tx]},
                {"part": "fuselage-skin", "points": [r(tx[-1]), p(txx, float(skin_y(txz)) - 0.06, txz)]},
            ],
        },
    }
    write(data)
    return data


def outline_table():
    k = np.linspace(0, 1, 4001)
    front, rear = radome_point(k, 0.0), radome_point(k, np.pi)
    x = np.concatenate([rear[::-1, 0], front[1:, 0]])
    y = np.concatenate([rear[::-1, 1], front[1:, 1]])
    w = np.linspace(0, np.pi, 4001)
    edge = radome_point(1.0, w)
    at = np.array([-1.22, -1.18, -1.1, -0.95, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 0.95, 1.05, 1.14, 1.2, 1.22])
    return [r(q) for q in zip(at, np.interp(at, x, y), np.interp(at, edge[::-1, 0], edge[::-1, 2]))]


def write(data):
    """Tabs, and short lists on one line, as the other layouts."""
    import re

    text = json.dumps(data, indent="\t", ensure_ascii=False)
    text = re.sub(r"\[\s+((?:-?[\d.]+,\s+)*-?[\d.]+)\s+\]", lambda m: "[" + re.sub(r"\s+", " ", m[1]) + "]", text)
    LAYOUT.write_text(text + "\n")



# ── Finishes ───────────────────────────────────────────────────────────────────
# Material of the file, colour as sRGB. Blue is missing on purpose: it belongs to the signal.
FINISH = {
    "radome": ("gloss", (231, 230, 225)),
    "skin": ("gloss", (237, 236, 231)),
    "laminate": ("matte", (219, 212, 190)),
    "laminate-edge": ("matte", (206, 198, 170)),
    "seal": ("matte", (122, 124, 124)),
    "rubber": ("matte", (30, 31, 32)),
    "primer": ("matte", (188, 205, 189)),
    "structure": ("matte", (178, 184, 152)),
    "black": ("matte", (38, 39, 42)),
    "film": ("matte", (236, 235, 230)),
    "white-cable": ("matte", (222, 219, 208)),
    "black-cable": ("matte", (34, 35, 38)),
    "clamp": ("matte", (134, 158, 116)),
    "plastic": ("matte", (46, 48, 51)),
    "core": ("matte", (222, 214, 192)),
    "aluminium": ("metal", (226, 228, 229)),
    "cast": ("metal", (206, 208, 209)),
    "steel": ("metal", (186, 188, 190)),
    "dark-steel": ("metal", (96, 98, 101)),
    "brass": ("metal", (204, 170, 104)),
}
# Parts of the picture `detail`, pixels of 2048: left, top, width, height.
SMOOTH = {"seal", "rubber", "white-cable", "black-cable", "clamp", "plastic", "core", "brass", "dark-steel", "black", "film", "laminate-edge"}  # without grain
TILES = {
    "cell": (16, 16, 256, 256),  # two by two openings of the steered panel
    "patch": (16, 1056, 960, 960),  # four by four elements
    "chips": (1008, 1056, 960, 960),  # two by two chips
    "pads": (1120, 480, 512, 512),  # two by two pads of the cooling plate, one flat heat pipe
    "cells-far": (1680, 480, 256, 256),  # four by four openings of the steered panel
    "pins": (1136, 16, 256, 256),
    "pins-many": (1424, 16, 256, 256),
    "screw": (1712, 16, 128, 128),
    "screw-dark": (1872, 16, 128, 128),
    "rivet": (1712, 176, 128, 128),
    "hole": (1872, 176, 128, 128),
    "coax": (1136, 304, 128, 128),
    "hex": (16, 576, 512, 448),
    "hex-edge": (560, 576, 512, 160),
    "board-edge": (560, 768, 512, 64),
}
SPAN = 3.2  # metres that the texture coordinates 0 to 1 of the plain finishes cover
REPEAT = 8  # how often the grain repeats in that span
ROUGH = {"gloss": (0.36, 0), "matte": (0.66, 0), "metal": (0.4, 1), "detail": (1, 1)}


def linear(q):
    q = np.asarray(q, float)
    return np.where(q <= 0.04045, q / 12.92, ((q + 0.055) / 1.055) ** 2.4)


# ── Textures ───────────────────────────────────────────────────────────────────
def pictures():
    """Grain for painted and for machined faces, and one picture for everything that is too fine to model."""
    from scipy.ndimage import gaussian_filter

    import forge as f

    rng = np.random.default_rng(6)

    def noise(shape, a, b=None):
        n = gaussian_filter(rng.standard_normal(shape), (a, b or a), mode="wrap")
        return n / n.std()

    def normal(h, px):
        dy, dx = np.gradient(np.pad(h, 1, mode="wrap"), 1 / px)
        return f.normal_image(dx[1:-1, 1:-1], -dy[1:-1, 1:-1])

    byte = lambda a: np.uint8(np.clip(np.round(a), 0, 255))  # noqa: E731
    grey = lambda a: byte(np.repeat(a[..., None], 3, 2))  # noqa: E731
    out = {}
    n, px = 512, 512 / 400  # pixels per millimetre
    # Paint: a faint orange peel, slow clouds in the gloss, a little dust.
    peel = noise((n, n), 1.6) * 0.006 + noise((n, n), 4) * 0.012
    cloud = noise((n, n), 26)
    out["paint-normal"] = normal(peel, px)
    out["paint-base"] = grey(255 * (0.988 + 0.0025 * cloud + 0.004 * noise((n, n), 1.0)))
    out["paint-orm"] = byte(np.dstack([np.full((n, n), 255.0), 255 * (0.92 + 0.03 * cloud + 0.02 * noise((n, n), 2.5)), np.full((n, n), 255.0)]))
    # Machined metal: fine lines along one direction, rubbed here and there.
    lines = noise((n, n), 0.55, 60)
    wide = noise((n, n), 3, 90)
    rub = noise((n, n), 18, 34)
    out["metal-normal"] = normal(lines * 0.0035 + wide * 0.006 + peel * 0.2, px)
    out["metal-base"] = grey(255 * np.clip(0.955 + 0.014 * lines + 0.01 * wide + 0.008 * rub, 0, 1))
    out["metal-orm"] = byte(np.dstack([np.full((n, n), 255.0), 255 * np.clip(0.82 + 0.06 * rub + 0.03 * lines, 0, 1), np.full((n, n), 255.0)]))

    # The picture with the details: colour, height in millimetres, roughness, metalness.
    size = 2048
    base = np.full((size, size, 3), 200.0)
    height = np.zeros((size, size))
    slope = np.zeros((size, size, 2))
    rough, metal = np.full((size, size), 0.5), np.zeros((size, size))

    def put(name, colour, h=None, ro=0.5, me=0.0, px=8.0, wrap="edge"):
        x, y, w, t = TILES[name]
        pad = 14
        big = lambda a: np.pad(np.broadcast_to(a, (t, w)), pad, mode=wrap)  # noqa: E731
        at = np.s_[y - pad : y + t + pad, x - pad : x + w + pad]
        base[at] = np.dstack([big(colour[..., k] if np.ndim(colour) == 3 else colour[k]) for k in range(3)])
        rough[at], metal[at] = big(ro), big(me)
        if h is not None:
            g = np.pad(h, 1, mode="wrap" if wrap == "wrap" else "edge")
            dy, dx = np.gradient(g, 1 / px)
            slope[at] = np.dstack([big(dx[1:-1, 1:-1]), big(-dy[1:-1, 1:-1])])

    def grid(w, t):
        return np.meshgrid((np.arange(w) + 0.5) / w - 0.5, (np.arange(t) + 0.5) / t - 0.5)

    smooth = lambda d, w: 1 / (1 + np.exp(np.clip(d / w, -40, 40)))  # noqa: E731
    mix = lambda a, b, k: np.asarray(a, float) * (1 - k[..., None]) + np.asarray(b, float) * k[..., None]  # noqa: E731
    box = lambda x, y, a, b, r: np.hypot(np.maximum(np.abs(x) - a + r, 0), np.maximum(np.abs(y) - b + r, 0)) + np.minimum(np.maximum(np.abs(x) - a + r, np.abs(y) - b + r), 0) - r  # noqa: E731

    # One opening of the antenna face below its white film: 11.2 mm.
    four = lambda a, n=4: np.tile(a, (n, n, 1)[: np.ndim(a)])  # noqa: E731
    two = lambda a: four(a, 2)  # noqa: E731
    x, y = grid(128, 128)
    d = box(x, y, 0.415, 0.415, 0.07)
    inside = smooth(d, 0.016)
    put("cell", two(mix((244, 243, 239), (208, 210, 208), inside * 0.95)) + noise((256, 256), 1.5)[..., None] * 0.8, two(-0.5 * smooth(d, 0.03)), two(0.52 - 0.12 * inside), px=128 / 11.2, wrap="wrap")
    x, y = grid(64, 64)
    d = box(x, y, 0.415, 0.415, 0.07)
    inside = smooth(d, 0.02)
    put("cells-far", four(mix((244, 243, 239), (188, 190, 189), inside * 0.95)), four(-0.6 * smooth(d, 0.03)), four(0.52 - 0.12 * inside), px=64 / 11.2, wrap="wrap")
    # One element of the flat antenna: a copper square with its slot on a pale board, 12.5 mm.
    x, y = grid(240, 240)
    d = box(x, y, 0.33, 0.33, 0.03)
    slot = np.minimum(box(x - 0.0, y - 0.2, 0.05, 0.14, 0.02), box(x, y + 0.2, 0.05, 0.14, 0.02))
    patch = smooth(d, 0.006) * (1 - smooth(slot, 0.006))
    ring = smooth(np.abs(box(x, y, 0.45, 0.45, 0.05)) - 0.008, 0.004) * 0.35
    put("patch", four(mix(mix((214, 211, 198), (172, 168, 152), ring), (204, 150, 112), patch)) + noise((960, 960), 1.5)[..., None] * 1.2, four(0.05 * patch), four(0.6 - 0.24 * patch), four(patch * 0.9), px=240 / 12.5, wrap="wrap")
    # Four elements of the board below: lines that fan out from one chip, which is modelled.
    x, y = grid(480, 480)
    line = np.full((480, 480), 9.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for k, w in ((0, 0.05), (1, 0.085)):
                a, b = np.array([0.11 * sx, w * sy]), np.array([(0.18 + 0.03 * k) * sx, w * sy])
                c, e = np.array([0.25 * sx, (w + 0.1 - 0.02 * k) * sy]), np.array([0.25 * sx, 0.25 * sy])
                for p, q in ((a, b), (b, c), (c, e)):
                    v = q - p
                    t = np.clip(((x - p[0]) * v[0] + (y - p[1]) * v[1]) / (v @ v), 0, 1)
                    line = np.minimum(line, np.hypot(x - p[0] - t * v[0], y - p[1] - t * v[1]))
    for k in (-0.03, 0.0, 0.03):
        line = np.minimum(line, np.where(np.abs(x) > 0.11, np.abs(y - k), 9))
        line = np.minimum(line, np.where(np.abs(y) > 0.11, np.abs(x - k), 9))
    track = smooth(line - 0.005, 0.0018)
    via = np.full((480, 480), 9.0)
    for px_, py_ in [(0.25, 0.25), (-0.25, 0.25), (0.25, -0.25), (-0.25, -0.25), *[(0.4 * np.cos(t), 0.4 * np.sin(t)) for t in np.radians(np.arange(8, 360, 24))]]:
        via = np.minimum(via, np.hypot(x - px_, y - py_))
    land, drill = smooth(via - 0.017, 0.002), smooth(via - 0.007, 0.002)
    pads = np.full((480, 480), 9.0)
    for q in np.arange(-3, 4) * 0.026:
        for s_ in (-1, 1):
            pads = np.minimum(pads, np.minimum(box(x - 0.105 * s_, y - q, 0.02, 0.008, 0.002), box(x - q, y - 0.105 * s_, 0.008, 0.02, 0.002)))
    small = np.full((480, 480), 9.0)
    for px_, py_ in ((0.17, -0.0), (-0.17, 0.0), (0.0, 0.18), (0.0, -0.18)):
        small = np.minimum(small, box(x - px_ - 0.012, y - py_ - 0.02, 0.016, 0.01, 0.002))
    colour = mix((38, 92, 70), (58, 122, 92), track)
    colour = mix(colour, (206, 172, 104), np.maximum(land, smooth(pads, 0.002)))
    colour = mix(colour, (24, 40, 34), drill)
    colour = mix(colour, (186, 176, 158), smooth(small, 0.002))
    shine = np.clip(land * (1 - drill) + smooth(pads, 0.002), 0, 1)
    chip = smooth(box(x, y, 0.104, 0.104, 0.01), 0.004)
    rim = smooth(np.abs(box(x, y, 0.097, 0.097, 0.01)) - 0.004, 0.003)
    colour = mix(mix(colour, (24, 25, 27), chip), (44, 46, 49), chip * rim)
    put("chips", two(colour), two(0.05 * track + 0.05 * shine * (1 - chip) + 1.1 * smooth(box(x, y, 0.104, 0.104, 0.01), 0.008)), two(0.42 - 0.08 * shine * (1 - chip)), two(shine * 0.9 * (1 - chip)), px=480 / 25, wrap="wrap")
    # The cooling plate, 50 x 50 mm: soft pads for the chips, and a copper heat pipe pressed flat into every second row.
    u, v = np.meshgrid((np.arange(512) + 0.5) / 10.24, (np.arange(512) + 0.5) / 10.24)
    pad = smooth(box((u - 12.5 + 12.5) % 25 - 12.5, (v - 12.5 + 12.5) % 25 - 12.5, 4.6, 4.6, 0.6), 0.1)
    far = np.abs(v - 12.5)
    pipe, gap = smooth(far - 3.0, 0.08), smooth(np.abs(far - 3.3) - 0.25, 0.08)
    brush = noise((512, 512), 0.6, 40)[..., None]
    colour = mix(mix((222, 224, 225) + 3.0 * brush, (200, 138, 102) + 4.0 * brush, pipe), (92, 94, 96), gap)
    colour = mix(colour, (164, 168, 172), pad)
    put("pads", colour, 0.6 * pad - 0.5 * (1 - pad) * smooth(far - 3.5, 0.08), 0.36 + 0.004 * brush[..., 0] + 0.34 * pad + 0.2 * gap * (1 - pad), 1 - np.maximum(pad, gap * 0.6), px=10.24, wrap="wrap")
    # Faces of round connectors.
    x, y = grid(256, 256)
    rad = np.hypot(x, y)
    for name, rows in (("pins", (0.12, 0.27)), ("pins-many", (0.0, 0.13, 0.25, 0.36))):
        pins = np.full((256, 256), 9.0)
        for q in rows:
            for t in np.linspace(0, TAU, max(1, round(q * 44)), endpoint=False):
                pins = np.minimum(pins, np.hypot(x - q * np.cos(t), y - q * np.sin(t)))
        pin = smooth(pins - 0.02, 0.004)
        shell = smooth(0.43 - rad, 0.004)
        put(name, mix(mix((44, 45, 48), (212, 180, 112), pin), (150, 153, 155), shell), 0.6 * pin + 1.2 * shell, 0.5 - 0.15 * pin, np.maximum(pin, shell), px=256 / 30)
    x, y = grid(128, 128)
    rad = np.hypot(x, y)
    pin, cup = smooth(rad - 0.07, 0.01), smooth(0.36 - rad, 0.01)
    put("coax", mix(mix((232, 230, 222), (212, 176, 104), pin), (196, 170, 116), cup), None, 0.4, np.maximum(pin, cup))
    angle = np.arctan2(y, x)
    star = smooth(rad - 0.2 - 0.035 * np.cos(6 * angle), 0.012)
    edge = smooth(0.46 - rad, 0.012)
    put("screw", mix(mix((206, 207, 206), (60, 61, 63), star), (120, 122, 124), edge * 0.5), -0.8 * star - 0.2 * edge, 0.32 + 0.3 * star, 1.0, px=128 / 10)
    put("screw-dark", mix(mix((52, 54, 58), (18, 19, 21), star), (30, 31, 33), edge * 0.5), -0.8 * star - 0.2 * edge, 0.45 + 0.3 * star, 0.0, px=128 / 10)
    seam = np.exp(-(((rad - 0.4) / 0.045) ** 2))
    put("rivet", mix((237, 236, 231), (168, 168, 164), seam * 0.75), -0.05 * seam, 0.33 + 0.2 * seam, 0.0, px=128 / 8)
    holes = np.full((128, 128), 9.0)
    for q, m in ((0, 1), (0.17, 6), (0.32, 12)):
        for t in np.linspace(0, TAU, m, endpoint=False):
            holes = np.minimum(holes, np.hypot(x - q * np.cos(t), y - q * np.sin(t)))
    put("hole", mix(mix((58, 60, 62), (14, 15, 16), smooth(holes - 0.055, 0.01)), (92, 94, 95), edge), -0.5 * smooth(holes - 0.055, 0.01), 0.6, 0.0, px=128 / 25)
    # Honeycomb: cells of 6.4 mm between their flat sides, seen from above (32 x 28 mm) and cut (32 x 8 mm).
    w, t = TILES["hex"][2:]
    u, v = np.meshgrid((np.arange(w) + 0.5) / 16, (np.arange(t) + 0.5) / 16)
    pitch = 6.4
    far = np.full((t, w), 9.0)
    second = far.copy()
    for j in range(-1, 8):
        for i in range(-1, 7):
            q = np.hypot(u - (i + 0.5 * (j % 2)) * pitch, v - j * pitch * np.sqrt(3) / 2)
            second = np.where(q < far, far, np.minimum(second, q))
            far = np.minimum(far, q)
    wall = smooth((second - far) / 2 - 0.2, 0.06)
    depth = np.clip((second - far) / 2 / 2.2, 0, 1)
    cell = mix((178, 163, 124), (134, 121, 90), np.clip(depth + 0.25 * np.clip(v / 28, 0, 1), 0, 1))
    put("hex", mix(cell, (246, 240, 220), wall), 2.2 * wall - 0.6 * depth, 0.75, 0.0, px=16, wrap="wrap")
    w, t = TILES["hex-edge"][2:]
    u, v = np.meshgrid((np.arange(w) + 0.5) / 16, np.arange(t) / t)
    # A straight cut meets the walls at uneven distances: long and short cells in turn.
    cuts = np.array([0, 4.4, 6.4, 10.8, 12.8, 17.2, 19.2, 23.6, 25.6, 30.0, 32.0])
    near = np.min([np.abs(u - c) for c in cuts], 0)
    wall = smooth(near - 0.16, 0.05)
    deep = np.clip(near / 2.0, 0, 1)
    put("hex-edge", mix(mix((206, 193, 156), (128, 116, 86), deep), (244, 237, 214), wall), 1.6 * wall - 1.0 * deep, 0.75, 0.0, px=16)
    w, t = TILES["board-edge"][2:]
    v = np.broadcast_to((np.arange(t) / t)[:, None], (t, w))
    put("board-edge", mix((196, 186, 142), (176, 126, 86), (np.abs((v * 5) % 1 - 0.5) < 0.12) * 1.0), None, 0.6, 0.0)
    nrm = np.dstack([-slope[..., 0], -slope[..., 1], np.ones((size, size))])
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    out["detail-normal"] = byte(nrm * 127.5 + 127.5)
    out["detail-base"] = byte(base)
    out["detail-orm"] = byte(np.dstack([np.full((size, size), 255.0), rough * 255, metal * 255]))
    return out


def materials():
    import forge as f

    maps = {k: f.image(f"antennas-{k}", a) for k, a in pictures().items()}
    out = {}
    for name in ROUGH:
        source = {"gloss": "paint", "matte": "paint", "metal": "metal", "detail": "detail"}[name]
        out[name] = f.material(f"antennas-{name}", **{k: maps[f"{source}-{k}"] for k in ("base", "normal", "orm")})
        out[name].use_backface_culling = True
    return out


# ── Pieces ─────────────────────────────────────────────────────────────────────
# All of them are made in the frame of the antenna. A part turns into Blender's axes when it is finished.
AXES = {  # where the plan (a, b) and the height c of a prism go
    "y": ((0, 2, 1), True),  # plan x, z
    "z": ((0, 1, 2), False),  # plan x, y
    "x": ((2, 1, 0), True),  # plan z, y
}


class Part:
    """Collects the pieces of one object of the file."""

    def __init__(self, name, level, pivot=(0, 0, 0)):
        self.name, self.level, self.pivot = name, level, np.array(pivot, float)
        self.pieces = []

    def pick(self, *values):
        return values[min(self.level, len(values) - 1)]

    def coarse(self, g):
        """How far an outline may be off in the lighter versions."""
        size = float(np.sqrt(g.area))
        return (1e-5, min(1.6e-3, 0.02 * size), min(6e-3, 0.05 * size))[self.level]

    def take(self, ob, finish, normals=None):
        """Colour, texture coordinates and, where they are known exactly, normals of a piece."""
        me = ob.data
        material, colour = ("detail", (255, 255, 255)) if finish == "detail" else FINISH[finish]
        if self.level == 2 and material == "metal":  # from afar fewer materials count for more than a shine
            material, colour = "matte", tuple(0.8 * q for q in colour)
        me.materials.clear()
        me.materials.append(MATERIALS[material])
        me.polygons.foreach_set("material_index", np.zeros(len(me.polygons), np.int32))
        if not me.uv_layers:
            me.uv_layers.new(name="UVMap")
        a = me.attributes.new("paint", "FLOAT_VECTOR", "POINT")
        a.data.foreach_set("vector", np.tile(linear(np.array(colour) / 255), (len(me.vertices), 1)).astype(np.float32).ravel())
        a = me.attributes.new("exact", "FLOAT_VECTOR", "POINT")
        if normals is not None:
            a.data.foreach_set("vector", np.asarray(normals, np.float32).ravel())
        plain = finish in SMOOTH or self.level > 0
        me.attributes.new("grain", "FLOAT", "POINT").data.foreach_set("value", np.full(len(me.vertices), 0.0 if plain else 1.0, np.float32))
        self.pieces.append(ob)
        return ob

    # Shapes ------------------------------------------------------------------
    def mesh(self, verts, faces, finish, uv=None, normals=None, sharp=35):
        """`uv` per corner, in the order of the faces."""
        import bpy

        import forge as f

        me = bpy.data.meshes.new(self.name)
        me.from_pydata(np.asarray(verts, float).tolist(), [], [tuple(map(int, q)) for q in faces])
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if uv is not None:
            me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, np.float32).ravel())
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        f.auto_smooth(ob, sharp)
        return self.take(ob, finish, normals)

    def prism(self, poly, lo, hi, finish, axis="y", bevel=0.0, turn=None, move=(0, 0, 0), on="both"):
        """Extrudes a polygon along an axis. `turn` is a matrix that is applied before `move`. `on`: bevel at hi, lo or both."""
        import forge as f
        import shapely

        out = []
        for g in getattr(poly, "geoms", [poly]):
            if g.is_empty or g.geom_type != "Polygon" or g.area < 1e-9:
                continue
            g = shapely.geometry.polygon.orient(g.simplify(self.coarse(g)))
            if g.is_empty or g.area < 1e-9:
                continue
            ob = f.prism(self.name, g, lo, hi, None, 0)
            order, flip = AXES[axis]
            v = np.empty(len(ob.data.vertices) * 3)
            ob.data.vertices.foreach_get("co", v)
            v = v.reshape(-1, 3)
            w = np.empty_like(v)
            for k, to in enumerate(order):
                w[:, to] = v[:, k]
            if turn is not None:
                w = w @ np.asarray(turn).T
            ob.data.vertices.foreach_set("co", (w + move).ravel())
            if flip:
                ob.data.flip_normals()
            b = bevel if self.level == 0 else 0
            if b:
                mod = ob.modifiers.new("bevel", "BEVEL")
                mod.width, mod.segments, mod.limit_method, mod.angle_limit = b, 1, "ANGLE", np.radians(40)
                mod.use_clamp_overlap = True
                if on != "both":
                    ends = np.empty(len(ob.data.edges) * 2, np.int32)
                    ob.data.edges.foreach_get("vertices", ends)
                    there = (np.abs(v[:, 2] - (hi if on == "hi" else lo)) < 1e-6)[ends.reshape(-1, 2)].all(1)
                    ob.data.attributes.new("bevel_weight_edge", "FLOAT", "EDGE").data.foreach_set("value", there.astype(np.float32))
                    mod.limit_method = "WEIGHT"
                f.apply_modifiers(ob)
            ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
            f.auto_smooth(ob, 50 if b else 35)
            out.append(self.take(ob, finish))
        return out

    def rib(self, a, b, out, half, finish="aluminium"):
        """A slim rib from `a` to `b` that stands out of a wall: three sides with a soft ridge."""
        a, b, out = (np.asarray(q, float) for q in (a, b, out))
        side = np.cross(b - a, out)
        side *= half / np.linalg.norm(side)
        row = lambda p: [p - side, p - side * 0.7 + out, p + side * 0.7 + out, p + side]  # noqa: E731
        self.mesh([*row(a), *row(b)], [(i, i + 1, i + 5, i + 4) for i in range(3)] + [(3, 2, 1, 0), (4, 5, 6, 7)], finish, sharp=80)

    def curtain(self, hole, without, lo, hi, finish):
        """Thin upright walls below the border of a cut-out: the side in the opening, the lower edge, the side behind."""
        import shapely

        lines = shapely.line_merge(shapely.MultiLineString([hole.exterior.coords]).difference(without))
        for g in getattr(lines, "geoms", [lines]):
            q = np.asarray(g.coords)
            n = len(q)
            if n < 2:
                continue
            k = int(np.argmax(np.linalg.norm(np.diff(q, axis=0), axis=1)))
            d = (q[k + 1] - q[k]) / np.linalg.norm(q[k + 1] - q[k])
            if not hole.contains(shapely.Point((q[k] + q[k + 1]) / 2 + 1e-4 * np.array([-d[1], d[0]]))):
                q = q[::-1]
            d = np.diff(q, axis=0)
            d /= np.linalg.norm(d, axis=1, keepdims=True)
            d = np.concatenate([d[:1], d[:-1] + d[1:], d[-1:]])
            back = q + 0.002 * np.column_stack([d[:, 1], -d[:, 0]]) / np.linalg.norm(d, axis=1, keepdims=True)
            v = np.concatenate([np.column_stack([u[:, 0], np.full(n, y), u[:, 1]]) for u, y in ((q, hi), (q, lo), (back, lo), (back, hi))])
            self.mesh(v, [(k * n + n + i, k * n + n + i + 1, k * n + i + 1, k * n + i) for k in range(3) for i in range(n - 1)], finish)

    def box(self, lo, hi, finish, bevel=0.0, **more):
        import shapely

        return self.prism(shapely.box(lo[0], lo[2], hi[0], hi[2]), lo[1], hi[1], finish, "y", bevel, **more)

    def lathe(self, profile, finish, at=(0, 0, 0), axis="y", sides=32, sharp=35, angles=None):
        """Revolves (radius, height) pairs; heights run along the axis (a vector or a letter)."""
        n = max(6, round(sides * self.pick(1, 0.5, 0.3)))
        prof = np.array(profile, float)
        a = np.linspace(0, TAU, n, endpoint=False)
        z = np.array({"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}.get(axis, axis) if isinstance(axis, str) else axis, float)
        z /= np.linalg.norm(z)
        x = np.cross(z, (0, 0, 1) if abs(z[2]) < 0.9 else (1, 0, 0))
        x /= np.linalg.norm(x)
        y = np.cross(z, x)
        ring = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
        v = np.asarray(at, float) + prof[None, :, :1] * ring[:, None] + prof[None, :, 1:] * z
        m = len(prof)
        faces = []
        for i in range(n):
            j = (i + 1) % n
            for k in range(m - 1):
                r0, r1 = prof[k, 0], prof[k + 1, 0]
                q = [i * m + k, j * m + k, j * m + k + 1, i * m + k + 1]
                if r0 < 1e-9:
                    q = [q[0], q[2], q[3]]
                elif r1 < 1e-9:
                    q = q[:3]
                faces.append(q)
        ob = self.mesh(v.reshape(-1, 3), faces, finish)
        import forge as f

        f.clean(ob, 1e-6)
        f.auto_smooth(ob, sharp)
        return ob

    def tube(self, points, radius, finish, sides=10, bend=0.03, corner=6, closed=True):
        """A round cable or rod along a line with rounded corners."""
        import travel as t

        sides, corner = self.pick(sides, 5, 4), self.pick(corner, 2, 2)
        p = t.rounded(points, bend, corner) if len(points) > 2 else np.asarray(points, float)
        d = np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        n = np.cross(d[0], (0, 1, 0) if abs(d[0][1]) < 0.9 else (1, 0, 0))
        rows, out = [], []
        for i in range(len(p)):
            n = n - d[i] * np.dot(n, d[i])
            n /= np.linalg.norm(n)
            b = np.cross(d[i], n)
            a = np.arange(sides) * TAU / sides
            off = np.cos(a)[:, None] * n + np.sin(a)[:, None] * b
            rows.append(p[i] + radius * off)
            out.append(off)
        m = len(p)
        faces = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(m - 1) for k in range(sides)]
        ob = self.mesh(np.concatenate(rows), faces, finish, None, np.concatenate(out))
        if closed:
            for end, flip in ((rows[0], True), (rows[-1], False)):
                self.mesh(end, [tuple(range(sides))[::-1] if flip else tuple(range(sides))], finish)
        return ob

    def studs(self, at, up, radius, height, tile, sides=8, cone=0.9, wall=True):
        """Many round heads at once; the picture `tile` lies on top of each."""
        at = np.atleast_2d(np.asarray(at, float))
        if not at.size:
            return None
        sides = min(self.pick(sides, 6, 4), 6 if radius < 0.0034 else 8 if radius < 0.005 else 12)
        up = np.broadcast_to(np.asarray(up, float), at.shape)
        up = up / np.linalg.norm(up, axis=1, keepdims=True)
        x = np.cross(up, np.where(np.abs(up[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 0, 1.0]]))
        x /= np.linalg.norm(x, axis=1, keepdims=True)
        y = np.cross(up, x)
        a = np.arange(sides) * TAU / sides
        ring = np.cos(a)[None, :, None] * x[:, None] + np.sin(a)[None, :, None] * y[:, None]
        height = height if wall else max(height, 0.0006)  # flat ones must not sink into the face when the file is rounded
        top = at[:, None] + height * up[:, None] + radius * cone * ring
        low = at[:, None] + radius * ring
        n = len(at)
        u0, v0, w, h = TILES[tile]
        disc = np.column_stack([u0 + w * (0.5 + 0.47 * np.cos(a)), 2048 - v0 - h * (0.5 - 0.47 * np.sin(a))]) / 2048
        verts, first = [top.reshape(-1, 3)], sides * np.arange(n)
        k, j = np.arange(sides), np.roll(np.arange(sides), -1)
        faces, uv = [tuple(q + k) for q in first], [np.tile(disc, (n, 1))]
        normals = np.repeat(up, sides, 0)
        if wall:
            m = n * sides
            verts.append(low.reshape(-1, 3))
            side = np.stack([k, m + k, m + j, j], 1)
            faces += [tuple(q) for q in (side[None] + first[:, None, None]).reshape(-1, 4)]
            uv.append(np.tile(np.stack([disc, disc, disc[j], disc[j]], 1).reshape(-1, 2), (n, 1)))
            lean = ring + up[:, None] * 1.2
            normals = np.concatenate([(lean / np.linalg.norm(lean, axis=2, keepdims=True)).reshape(-1, 3), ring.reshape(-1, 3)])
        return self.mesh(np.concatenate(verts), faces, "detail", np.concatenate(uv), normals)

    def quads(self, corners, tile, inset=2.0, spans=None):
        """Four-cornered faces that each show the whole of a picture: corners n × 4 × 3, from the lower left."""
        corners = np.asarray(corners, float)
        n = len(corners)
        u0, v0, w, h = TILES[tile]
        e = inset
        box = np.array([[u0 + e, v0 + h - e], [u0 + w - e, v0 + h - e], [u0 + w - e, v0 + e], [u0 + e, v0 + e]], float)
        uv = np.tile(box, (n, 1, 1))
        if spans is not None:  # the share of the picture's width that each face needs
            uv[:, 1, 0] = uv[:, 2, 0] = u0 + e + (w - 2 * e) * np.asarray(spans)
        uv = np.stack([uv[..., 0], 2048 - uv[..., 1]], -1) / 2048
        return self.mesh(corners.reshape(-1, 3), np.arange(4 * n).reshape(-1, 4), "detail", uv.reshape(-1, 2))

    def slab(self, poly, lo, hi, place, finish, grid=0.1, sides=None, faces="both", exact=False, wall=True):
        """A sheet over a plan (u, v), bent by place(u, v, w); w from `lo` to `hi`, the outside."""
        pts, tris, rings = plan(poly.simplify(self.coarse(poly)), grid)
        e = 1e-4
        c = pts[tris[0]].mean(0)
        m = np.stack([place(*(c + d), hi) - place(*c, hi) for d in ((e, 0), (0, e))])
        up = place(*c, hi) - place(*c, lo)
        flip = np.dot(np.cross(m[0], m[1]), up) < 0

        def normal(w, sign):
            if not exact:
                return None
            q = [place(pts[:, 0] + a, pts[:, 1] + b, np.full(len(pts), w)) for a, b in ((e, 0), (-e, 0), (0, e), (0, -e))]
            n = np.cross(q[0] - q[1], q[2] - q[3])
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
            return n * sign * (-1 if flip else 1)

        if faces in ("both", "top"):
            self.mesh(place(pts[:, 0], pts[:, 1], np.full(len(pts), hi)), tris[:, ::-1] if flip else tris, finish, None, normal(hi, 1))
        if faces in ("both", "bottom"):
            self.mesh(place(pts[:, 0], pts[:, 1], np.full(len(pts), lo)), tris if flip else tris[:, ::-1], finish, None, normal(lo, -1))
        for ring in rings if wall else []:
            n = len(ring)
            a, b = place(ring[:, 0], ring[:, 1], np.full(n, lo)), place(ring[:, 0], ring[:, 1], np.full(n, hi))
            q = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
            self.mesh(np.concatenate([a, b]), [f[::-1] for f in q] if flip else q, sides or finish)
        return pts

    # Finishing ---------------------------------------------------------------
    def finish(self):
        import bpy
        from mathutils import Matrix

        import forge as f

        if "--weigh" in sys.argv:
            size = sorted(((sum(len(q.vertices) - 2 for q in o.data.polygons), k, o.data.materials[0].name[9:] if o.data.materials else "") for k, o in enumerate(self.pieces)), reverse=True)
            print(self.name, len(size), "pieces; heaviest", " ".join(f"{a}:{k}{m[:3]}" for a, k, m in size[:26]))
        ob = f.join(self.name, self.pieces)
        me = ob.data
        n, m = len(me.loops), len(me.polygons)
        mod = ob.modifiers.new("weighted", "WEIGHTED_NORMAL")
        mod.keep_sharp, mod.weight = True, 60
        f.apply_modifiers(ob)
        me = ob.data
        # Exact normals win over measured ones.
        index = np.empty(n, np.int32)
        me.loops.foreach_get("vertex_index", index)
        exact = np.empty(len(me.vertices) * 3, np.float32)
        me.attributes["exact"].data.foreach_get("vector", exact)
        exact = exact.reshape(-1, 3)[index]
        now = np.empty(n * 3, np.float32)
        me.corner_normals.foreach_get("vector", now)
        now = now.reshape(-1, 3)
        known = np.linalg.norm(exact, axis=1) > 0.5
        now[known] = exact[known]
        # Texture coordinates of the plain finishes: metres on the face that looks most towards us.
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)[index]
        normal = np.empty(m * 3, np.float32)
        me.polygon_normals.foreach_get("vector", normal)
        sizes = np.empty(m, np.int32)
        me.polygons.foreach_get("loop_total", sizes)
        which = np.repeat(np.abs(normal.reshape(-1, 3)).argmax(1), sizes)
        slot = np.empty(m, np.int32)
        me.polygons.foreach_get("material_index", slot)
        plain = np.repeat(np.array([not s.name.endswith("detail") for s in me.materials])[slot], sizes)
        layer = me.uv_layers["UVMap"].data
        uv = np.empty(n * 2, np.float32)
        layer.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2)
        flat = np.where((which == 1)[:, None], co[:, [0, 2]], np.where((which == 2)[:, None], co[:, [0, 1]], co[:, [2, 1]]))
        areas = np.empty(m, np.float32)
        me.polygons.foreach_get("area", areas)
        metal = np.array([s.name.endswith("metal") for s in me.materials])[slot]
        lines = np.repeat(metal & (areas > 0.0012), sizes)  # large metal faces: the grain runs along them
        skew = co @ np.array([[1, 0], [0.6, 0.6], [0, 1]])
        uv[plain] = np.where(lines[:, None], flat, skew)[plain] / SPAN + 0.5
        uv[plain] = np.round(uv[plain] * 256) / 256  # 12 mm: enough for the grain, and it packs well
        grain = np.empty(len(me.vertices), np.float32)
        me.attributes["grain"].data.foreach_get("value", grain)
        uv[plain & (grain[index] < 0.5)] = 0.5  # rubber, cables and everything seen from afar: no grain
        me.attributes.remove(me.attributes["grain"])
        layer.foreach_set("uv", uv.ravel())
        me.attributes.remove(me.attributes["exact"])
        # Into Blender's axes, with the pivot at the origin of the object.
        turn = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        me.transform(turn @ Matrix.Translation(tuple(-self.pivot)))
        now = now @ np.array(turn)[:3, :3].T
        me.normals_split_custom_set(now.tolist())
        ob.location = (self.pivot[0], -self.pivot[2], self.pivot[1])
        ob.name = me.name = self.name + ("", "-mid", "-low")[self.level]
        return ob


def plan(poly, grid):
    """Triangles over a polygon that follow its rings and have points on a grid of this pitch (one number or two)."""
    import shapely
    import shapely.affinity
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt

    du, dv = (grid, grid) if np.isscalar(grid) else grid
    if du != dv:
        # Triangulated in a plan that is squeezed until the grid is square. Otherwise long triangles cut across the bend.
        k = np.array([min(1, dv / du), min(1, du / dv)])
        p, t, rings = plan(shapely.affinity.scale(poly, *k, origin=(0, 0)), min(du, dv))
        return p / k, t, [q / k for q in rings]
    verts, edges, rings = [], [], []
    for g in getattr(poly, "geoms", [poly]):
        for k, ring in enumerate([g.exterior, *g.interiors]):
            line = shapely.segmentize(ring, min(du, dv))
            p = np.asarray(line.coords)[:-1]
            if shapely.LinearRing(p).is_ccw != (k == 0):
                p = p[::-1]
            first = len(verts)
            verts += [Vector(q) for q in p]
            edges += [(first + i, first + (i + 1) % len(p)) for i in range(len(p))]
            rings.append(p)
    x0, y0, x1, y1 = poly.bounds
    nu, nv = max(1, round((x1 - x0) / du)), max(1, round((y1 - y0) / dv))
    u, v = np.meshgrid(np.linspace(x0, x1, nu + 1)[1:-1], np.linspace(y0, y1, nv + 1)[1:-1])
    inner = poly.buffer(-0.35 * min(du, dv))
    keep = shapely.contains_xy(inner, u.ravel(), v.ravel())
    verts += [Vector(q) for q in np.column_stack([u.ravel(), v.ravel()])[keep]]
    co, _, faces, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-7)
    p = np.array([c[:] for c in co])
    t = np.array([q[:] for q in faces if len(q) == 3])
    c = p[t].mean(1)
    t = t[shapely.contains_xy(poly, c[:, 0], c[:, 1])]
    a = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    t[a < 0] = t[a < 0][:, ::-1]
    return p, t, rings


def rect(x0, y0, x1, y1, r=0.0):
    import shapely

    b = shapely.box(x0 + r, y0 + r, x1 - r, y1 - r)
    return b.buffer(r, quad_segs=5) if r else b


def disc(x, y, r, n=12):
    import shapely

    return shapely.Point(x, y).buffer(r, quad_segs=n)


def soften(poly, r, n=5):
    """Rounds outer and inner corners."""
    return poly.buffer(-r, quad_segs=n).buffer(2 * r, quad_segs=n).buffer(-r, quad_segs=n)


def along(ring, pitch, start=0.0):
    """Points on a line at equal distances."""
    n = max(1, round(ring.length / pitch))
    return np.array([ring.interpolate((k + start) / n, normalized=True).coords[0] for k in range(n)])


# ── The fuselage ───────────────────────────────────────────────────────────────
STRINGERS = [-0.825, -0.675, -0.525, -0.375, -0.225, -0.075, 0.075, 0.225, 0.375, 0.525, 0.675, 0.825]
arc = lambda z: HALF * np.arcsin(np.asarray(z, float) / HALF)  # noqa: E731  distance from the crown along the skin


def opening_plans(grow=0.0):
    out = []
    for o in OPENINGS:
        x, z, a, b = o["at"][0], arc(o["at"][2]), o["length"] / 2 + grow, o["width"] / 2 + grow
        out.append(rect(x - a, z - b, x + a, z + b, 0.02 + max(grow, -0.01)))
    return out


def fuselage_skin(level):
    import shapely

    P = Part("fuselage-skin", level)
    (x0, x1), (s0, s1) = SKIN["x"], SKIN["s"]
    grid = P.pick((0.3, 0.06), (0.5, 0.12), (1.5, 0.12))
    holes = shapely.union_all(opening_plans())
    sheet = shapely.box(x0, s0, x1, s1)
    at = lambda u, v, w: skin_point(u, v, w)  # noqa: E731
    P.slab(sheet if level == 2 else sheet.difference(holes), -SKIN["thick"], 0.0, at, "skin", grid, "aluminium", "top", exact=True)
    P.slab(sheet if level == 2 else sheet.difference(holes), -SKIN["thick"], 0.0, at, "structure", grid, None, "bottom", exact=True, wall=False)
    plate = rect(-1.15, -0.45, 1.15, 0.45, 0.07)
    if level < 2:
        P.slab(plate.difference(holes), 0.0, DOUBLER, at, "skin", grid, None, "top", exact=True)
        ring = shapely.union_all(opening_plans(0.05))
        P.slab(ring.difference(holes), DOUBLER, DOUBLER + 0.0016, at, "skin", grid, None, "top", exact=True)
    # Rivets: the edge of the doubler in two rows, frames, stringers.
    if level == 0:
        rows = [along(plate.buffer(-d).exterior, 0.029, k * 0.5) for k, d in enumerate((0.014, 0.036))]
        on = np.concatenate(rows)
        inner = [np.column_stack([np.arange(x0 + 0.02, x1, 0.036), np.full(len(np.arange(x0 + 0.02, x1, 0.036)), s)]) for s in STRINGERS]
        inner += [np.column_stack([np.full(48, f_ + 0.012), np.linspace(s0 + 0.02, s1 - 0.02, 48)]) for f_ in INNER]
        inner = np.concatenate(inner)
        blocked = shapely.union_all([*opening_plans(0.06), *[disc(x, arc(z), 0.05) for x, z in LUGS]])
        near = plate.buffer(0.012).difference(plate.buffer(-0.045))
        inner = inner[~shapely.contains_xy(shapely.union_all([blocked, near]), inner[:, 0], inner[:, 1])]
        around = np.concatenate([along(q.exterior, 0.024) for q in opening_plans(0.037)])
        for pts, out in ((on, DOUBLER), (inner, None), (around, DOUBLER + 0.0016)):
            h = np.where(shapely.contains_xy(plate, pts[:, 0], pts[:, 1]), DOUBLER, 0.0) if out is None else out
            p = skin_point(pts[:, 0], pts[:, 1], h)
            P.studs(p, np.column_stack([np.zeros(len(p)), np.cos(pts[:, 1] / HALF), np.sin(pts[:, 1] / HALF)]), 0.0038, 0.0006, "rivet", 6, 1.0, wall=False)
    # Sealed plates in the openings, with the plugs.
    for o, plan_, cover in zip(OPENINGS, opening_plans(), opening_plans(0.022)):
        base = DOUBLER + 0.0016
        P.slab(cover, base, base + 0.003, at, "aluminium", 0.2, None, "top")
        if level < 2:
            P.slab(plan_, -0.004, 0.0, at, "aluminium", 0.2, None, "bottom")
            p = along(cover.buffer(-0.009).exterior, P.pick(0.042, 0.09))
            P.studs(skin_point(p[:, 0], p[:, 1], base + 0.003), skin_point(p[0, 0], p[0, 1], 1) - skin_point(p[0, 0], p[0, 1], 0), 0.0042, 0.0012, "screw", 8)
    for key, (x, z) in PLUGS.items():
        round_, pins = {"transmit": (0.0095, "coax"), "receive": (0.0095, "coax"), "power": (0.0150, "pins"), "control": (0.0165, "pins-many")}[key]
        s = arc(z)
        foot = np.array([x, float(skin_y(z)) + DOUBLER + 0.0046, z])
        w = round_ + 0.0045
        P.prism(rect(x - w, z - w, x + w, z + w, 0.003), foot[1] - 0.002, foot[1] + 0.0025, "steel", bevel=0.0005, on="hi")
        P.lathe([(round_, 0), (round_, 0.011), (round_ * 0.93, 0.0115), (round_ * 0.93, 0.0165), (round_ * 0.86, 0.0165), (round_ * 0.86, 0.0145), (0, 0.0145)], "brass" if pins == "coax" else "cast", foot, sides=20)
        if level == 0:
            c = w - 0.0032
            P.studs([foot + [a * c, 0.0025, b * c] for a in (-1, 1) for b in (-1, 1)], (0, 1, 0), 0.002, 0.001, "screw", 6)
            a = np.arange(16) * TAU / 16
            q = foot + np.column_stack([np.cos(a), np.zeros(16), np.sin(a)]) * round_ * 0.86 + [0, 0.0146, 0]
            uv = np.column_stack([0.5 + 0.47 * np.cos(a), 0.5 + 0.47 * np.sin(a)])
            u0, v0, tw, th = TILES[pins]
            P.mesh(q, [tuple(range(16))[::-1]], "detail", (np.column_stack([u0 + tw * uv[:, 0], 2048 - v0 - th * uv[:, 1]]) / 2048)[::-1])
        if level == 2:
            continue
        # The way on inside the aircraft: plug, nut and the first centimetres of cable.
        below = np.array([x, float(skin_y(z)) - 0.004, z])
        P.lathe([(round_ * 1.15, 0), (round_ * 1.15, -0.006), (round_, -0.006), (round_, -0.018), (round_ * 1.2, -0.018), (round_ * 1.2, -0.036), (round_ * 0.8, -0.041), (0, -0.041)], "cast", below, sides=12)
        d = {"transmit": 0.009, "receive": 0.009, "power": 0.01, "control": 0.013}[key]
        P.tube([below - [0, 0.04, 0], below - [0, 0.056, 0]], d / 2, "white-cable" if pins == "coax" else "black-cable")
    # Lugs: a foot on the skin and two ears, a spherical bearing goes between them.
    for x, z in LUGS:
        lug(P, x, z)
    return P


def lug_frame(x, z):
    """Foot point on the doubler, and the height of the bolt above the crown."""
    y = float(skin_y(z)) + DOUBLER
    return np.array([x, y, z]), y + 0.022


def lug(P, x, z):
    from shapely import affinity
    import shapely

    foot, bolt = lug_frame(x, z)
    a = np.arcsin(z / HALF)
    tilt = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    P.prism(rect(-0.034, -0.028, 0.034, 0.028, 0.007), -0.001, 0.0045, "steel", bevel=0.0008, turn=tilt, move=foot, on="hi")
    if P.level == 0:
        n = tilt @ [0, 1, 0]
        P.studs([foot + tilt @ [i * 0.026, 0.0045, k * 0.0205] for i in (-1, 1) for k in (-1, 1)], n, 0.0045, 0.0028, "screw-dark", 8)
    h = bolt - foot[1]
    ear = shapely.union_all([disc(0, h, 0.0125, 6), shapely.Polygon([(-0.023, 0.001), (0.023, 0.001), (0.0118, h + 0.004), (-0.0118, h + 0.004)])])
    if P.level == 0:
        ear = ear.difference(disc(0, h, 0.0052, 5))
    across = abs(x) < 0.01  # these two take the loads along the aircraft
    for s in (-1, 1):
        lo, hi = sorted((s * 0.0088, s * 0.0148))
        if across:
            # Plan of an ear in z, y; the foot is inclined, so the ear goes a little deeper.
            P.prism(affinity.translate(ear, z, 0), x + lo, x + hi, "steel", "x", 0.0008, move=(0, foot[1], 0), on="hi" if s > 0 else "lo")
        else:
            P.prism(affinity.translate(ear, x, 0), z + lo, z + hi, "steel", "z", 0.0008, move=(0, foot[1], 0), on="hi" if s > 0 else "lo")


def fuselage_frames(level):
    """Frames, stringers and the short beams that carry the lugs, as they are seen from the cabin."""
    import shapely

    P = Part("fuselage-frames", level)
    (x0, x1), (s0, s1) = SKIN["x"], SKIN["s"]
    grid = P.pick(0.07, 0.15, 0.3)
    up = SKIN["thick"] + P.pick(0, 0.002, 0.004)  # the coarser skin sags between its points
    # Seen from below the stringers are closed by the skin, so the lighter versions need no sheet with two faces.
    hat = [(-0.032, 0.0011), (-0.0155, 0.0011), (-0.0115, 0.031), (0.0115, 0.031), (0.0155, 0.0011), (0.032, 0.0011)]
    for s in STRINGERS:
        runs = [(x0, x1)] if abs(s) != 0.375 else [(x0, INNER[0] - 0.01), (INNER[-1] + 0.01, x1)]
        for a, b in runs:
            if level:
                section = shapely.Polygon([(-0.0155, 0), (-0.0115, 0.031), (0.0115, 0.031), (0.0155, 0)])
            else:
                section = shapely.LineString(hat).buffer(0.001, cap_style="flat", join_style="mitre")
            P.slab(section, a, b, lambda u, v, w, s=s: skin_point(w, s + u, -up - v), "structure", P.pick(0.05, 0.4, 0.4), None, "both")
    deep = 0.112
    beams = [(x, arc(z)) for x, z in LUGS]
    for x in FRAMES:
        if not x0 < x < x1:
            continue
        web = shapely.box(s0, 0.005, s1, deep)
        if level == 0:
            cuts = [shapely.Polygon([(s - 0.037, 0), (s - 0.02, 0.036), (s + 0.02, 0.036), (s + 0.037, 0)]) for s in STRINGERS if abs(s) != 0.375 or abs(x) > 0.9]
            web = web.difference(shapely.union_all(cuts))
        P.slab(web, x - 0.0011, x + 0.0011, lambda u, v, w: skin_point(w, u, -up - v), "structure", (grid, 0.12))
        flat = lambda u, v, w: skin_point(u, v, -up - w)  # noqa: E731
        P.slab(shapely.box(x - 0.015, s0, x + 0.015, s1), deep, deep + 0.0022, flat, "structure", (0.05, grid))
        if level < 2:
            P.slab(shapely.box(x - 0.015, s0, x - 0.0128, s1), deep - 0.012, deep, flat, "structure", (0.05, grid))
        if level == 0:
            edge = [s0, *[s + d for s in STRINGERS if abs(s) != 0.375 or abs(x) > 0.9 for d in (-0.04, 0.04)], s1]
            for a, b in zip(edge[::2], edge[1::2]):
                if b - a > 0.01:
                    P.slab(shapely.box(x + 0.0011, a, x + 0.024, b), 0.0002, 0.0022, flat, "structure", (0.05, grid), faces="top")
    # Beams below the lugs and around the openings, from frame to frame.
    def beam(a, b, s, depth=0.07):
        lines = shapely.LineString([(-0.012, 0.0016), (0.0, 0.0016), (0.0, depth), (-0.014, depth)]) if s >= 0 else shapely.LineString([(0.012, 0.0016), (0.0, 0.0016), (0.0, depth), (0.014, depth)])
        section = lines.buffer(0.0012, cap_style="flat", join_style="mitre")
        P.slab(section, a, b, lambda u, v, w: skin_point(w, s + u, -up - v), "structure", 0.1)

    bays = [x0 - 1, *FRAMES, x1 + 1]
    if level == 0:
        for x, s in beams:
            k = np.searchsorted(bays, x)
            a, b = max(bays[k - 1] + 0.002, x0), min(bays[k] - 0.026, x1)
            if abs(x + 0.602) < 0.01:
                b = -0.585  # ends at the header of the opening
            for d in (-0.011, 0.011):
                beam(a, b, s + d)
        for o in OPENINGS:
            c, half, a = arc(o["at"][2]), o["width"] / 2 + 0.014, -0.583
            for d in (-half, half):
                beam(a, INNER[1] - 0.002, c + d, 0.05)
            P.slab(shapely.box(c - half, 0.004, c + half, 0.05), a - 0.0012, a + 0.0012, lambda u, v, w: skin_point(w, u, -up - v), "structure", 0.1)
    return P


# ── Fittings, plate, cables ────────────────────────────────────────────────────
def mounting_fittings(level):
    """Seven brackets below the plate. Each has a tongue with a spherical bearing that goes between the ears of a lug."""
    import shapely
    from shapely import affinity

    P = Part("mounting-fittings", level)
    for x, z in LUGS:
        foot, bolt = lug_frame(x, z)
        top = PLATE_TOP - 0.005
        across = abs(x) < 0.01
        a, b = (0.034, 0.045) if across else (0.045, 0.034)
        P.prism(rect(x - a, z - b, x + a, z + b, 0.008), top - 0.007, top, "cast", bevel=0.0008, on="hi")
        h = top - 0.006
        tongue = shapely.union_all([disc(0, bolt, 0.0125, 5), shapely.Polygon([(-0.0125, bolt), (0.0125, bolt), (0.024, h), (-0.024, h)])])
        tongue = tongue.difference(disc(0, bolt, 0.0088, 4)) if level == 0 else tongue
        axis, centre = ("x", z) if across else ("z", x)
        mid = x if across else z
        P.prism(affinity.translate(tongue, centre, 0), mid - 0.0065, mid + 0.0065, "cast", axis, 0.0007)
        way = np.array([1.0, 0, 0]) if across else np.array([0, 0, 1.0])
        at = np.array([x, bolt, z])
        if level == 0:
            P.lathe([(0.0052, -0.0075), (0.0075, -0.007), (0.0086, -0.003), (0.0086, 0.003), (0.0075, 0.007), (0.0052, 0.0075)], "brass", at, way, 12)
            # A stiffening web on each side of the tongue.
            for s in (-1, 1):
                web = shapely.Polygon([(0.0062, h), (0.026, h), (0.0062, h - 0.016)])
                side = [(s * p, q) for p, q in web.exterior.coords]
                if h - 0.016 > bolt + 0.014:
                    P.prism(affinity.translate(shapely.Polygon(side), mid, 0), centre - 0.0022, centre + 0.0022, "cast", "z" if across else "x")
        if level == 2:
            continue
        # The bolt stays with the fitting in the drawing: head, shank, nut.
        head = 0.0090 if level == 0 else 0.0085
        P.lathe([(0, -0.0245), (0.0046, -0.0245), (0.0046, 0.0245), (0, 0.0245)], "steel", at, way, 12)
        hexagon = lambda lo, hi: P.lathe([(0, lo), (head, lo), (head, hi), (0, hi)], "dark-steel", at, way, 6)  # noqa: E731
        hexagon(0.0156, 0.0216)
        hexagon(-0.0226, -0.0156)
        if level == 0:
            P.lathe([(0.0048, 0.0149), (0.0105, 0.0149), (0.0105, 0.0156), (0.0048, 0.0156)], "steel", at, way, 10)
            P.lathe([(0.0048, -0.0156), (0.0105, -0.0156), (0.0105, -0.0149), (0.0048, -0.0149)], "steel", at, way, 10)
    return P


_rim = {}


def rim_lines(gap=0.0035):
    """The inside of the shell where the rim of the plate meets it: k for a height, for each direction."""
    if not _rim:
        w = np.linspace(0, TAU, 145)[:-1]
        k = np.concatenate([np.linspace(0.2, 0.93, 240), 1 - np.geomspace(0.07, 1e-5, 260)])
        K, W = np.meshgrid(k, w, indexing="ij")
        inside = radome_point(K, W) - radome_normal(K, W) * (SHELL + gap)
        _rim.update(w=w, inside=inside)
    return _rim["w"], _rim["inside"]


def radome_normal(k, w):
    e = 1e-5
    k = np.asarray(k, float)
    lo, hi = np.clip(k - e, 1e-6, 1 - 1e-9), np.clip(k + e, 1e-6, 1 - 1e-9)
    n = np.cross(radome_point(k, np.asarray(w) + 1e-4) - radome_point(k, np.asarray(w) - 1e-4), radome_point(hi, w) - radome_point(lo, w))
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-15)
    return np.where(k[..., None] < 1e-4, np.array([0, 1.0, 0]), n)


def rim_at(height):
    """Points of that inside at `height` above the crown, or at a fixed distance from the skin where this is higher."""
    w, inside = rim_lines()
    out = []
    for j in range(len(w)):
        p = inside[:, j]
        target = height(p) if callable(height) else np.full(len(p), height)
        d = p[:, 1] - target
        i = np.nonzero(d > 0)[0][-1]
        t = d[i] / (d[i] - d[min(i + 1, len(d) - 1)]) if i + 1 < len(d) else 0
        out.append(p[i] + t * (p[min(i + 1, len(p) - 1)] - p[i]))
    return np.array(out)


PLATE_REAR = -1.115


def plate_plans():
    """Outline of the plate at its top, and its cut-outs. Plan x, z."""
    import shapely

    top = rim_at(PLATE_TOP)
    outline = shapely.Polygon(top[:, [0, 2]]).intersection(shapely.box(PLATE_REAR, -1, 2, 1))
    field = outline.buffer(-0.032)
    keep = [disc(CENTRE, 0, 0.205, 24)]
    keep += [shapely.box(x - 0.026, -1, x + 0.026, 1) for x in (0.83, 0.47, 0.0, -0.2, -0.245, -0.68, -0.9)]
    keep += [shapely.LineString([(CENTRE, 0), (CENTRE + 0.5 * c, 0.5 * s)]).buffer(0.02) for c, s in ((0.64, 0.77), (0.64, -0.77), (-0.64, 0.77), (-0.64, -0.77))]
    keep += [shapely.box(-2, s * 0.215 - 0.02, -0.2, s * 0.215 + 0.02) for s in (-1, 1)]
    keep += [shapely.box(0.35, -0.018, 2, 0.018), shapely.box(-2, -0.018, -0.9, 0.018)]
    keep += [rect(x - 0.062, z - 0.055, x + 0.062, z + 0.055, 0.01) for x, z in LUGS]
    keep += [shapely.box(-2, -1, PLATE_REAR + 0.07, 1)]
    holes = field.difference(shapely.union_all(keep))
    windows = [rect(o["at"][0] - o["length"] / 2 - 0.004, o["at"][2] - o["width"] / 2 - 0.004, o["at"][0] + o["length"] / 2 + 0.004, o["at"][2] + o["width"] / 2 + 0.004, 0.02) for o in OPENINGS]
    frame = shapely.union_all([q.buffer(0.03) for q in windows])
    holes = holes.difference(frame)
    out = []
    for g in getattr(holes, "geoms", [holes]):
        g = soften(g, 0.016, 2)
        for h in getattr(g, "geoms", [g]):
            if h.area > 0.0022 and h.buffer(-0.013).area > 0:
                out.append(h.simplify(0.0004))
    return outline, [*out, *windows]


def adapter_plate(level):
    import shapely

    P = Part("adapter-plate", level)
    outline, holes = plate_plans()
    web = PLATE_TOP - 0.005
    pockets = []
    for x, z in LUGS:
        a, b = (0.011, 0.02) if abs(x) < 0.01 else (0.02, 0.011)
        pockets.append(rect(x - a, z - b, x + a, z + b, 0.008))
    solid = outline.difference(shapely.union_all(holes))
    top = solid.difference(shapely.union_all(pockets)) if level == 0 else solid
    P.prism(top, web, PLATE_TOP, "primer", bevel=0.0008, on="hi")
    # Stiffening walls around the cut-outs.
    if level < 2:
        brackets = shapely.union_all([shapely.box(x - 0.047, z - 0.047, x + 0.047, z + 0.047) for x, z in LUGS])
        for h in holes if level == 0 else []:
            P.curtain(h, brackets, PLATE_TOP - 0.025, web, "primer")
        ring = disc(CENTRE, 0, 0.17, 20).difference(disc(CENTRE, 0, 0.165, 20))
        P.prism(ring, PLATE_TOP - 0.025, web, "primer")
    # The rim leans against the inside of the shell and reaches down towards the skin.
    step = P.pick(1, 3, 6)
    hi = rim_at(PLATE_TOP)[::step]
    lo = rim_at(lambda p: np.maximum(skin_y(p[:, 2]) + 0.012, -0.026))[::step]
    ahead = hi[:, 0] > PLATE_REAR + 0.004
    start = np.nonzero(ahead & ~np.roll(ahead, 1))[0][0]
    order = np.roll(np.arange(len(hi)), -start)[: ahead.sum()]
    hi, lo = hi[order], lo[order]
    d = np.gradient(hi, axis=0)
    inward = np.cross(d, hi - lo)
    inward /= np.linalg.norm(inward, axis=1, keepdims=True)
    centre = np.array([0.0, 0, 0]) - hi
    inward *= np.sign((inward * centre).sum(1))[:, None]
    n = len(hi)
    v = np.concatenate([hi, lo, hi + inward * 0.004, lo + inward * 0.004])
    faces = []
    for i in range(n - 1):
        faces += [(i, i + 1, n + i + 1, n + i), (2 * n + i + 1, 2 * n + i, 3 * n + i, 3 * n + i + 1), (n + i, n + i + 1, 3 * n + i + 1, 3 * n + i), (i + 1, i, 2 * n + i, 2 * n + i + 1)]
    for i in (0, n - 1):
        faces.append((i, n + i, 3 * n + i, 2 * n + i))
    ob = P.mesh(v, faces, "primer")
    import forge as f

    f.clean(ob, 1e-6)
    f.auto_smooth(ob, 40)
    # Straight end at the rear.
    z = float(np.abs(hi[[0, -1], 2]).min())
    P.box((PLATE_REAR, 0.012, -z), (PLATE_REAR + 0.004, PLATE_TOP - 0.0005, z), "primer", 0.0008)
    if level < 2:
        # Strap at the rear and the joint between the two halves of the plate, each with its rows of fasteners.
        P.box((PLATE_REAR + 0.008, PLATE_TOP, -z + 0.02), (PLATE_REAR + 0.062, PLATE_TOP + 0.002, z - 0.02), "primer", 0.0006)
        joint = -0.2225
        half = float(np.interp(joint, *np.array(sorted(hi[hi[:, 2] > 0][:, [0, 2]].tolist())).T)) - 0.012
        P.box((joint - 0.0009, PLATE_TOP - 0.001, -half), (joint + 0.0009, PLATE_TOP + 0.0002, half), "rubber")
    if level == 0:
        rows = []
        for x in (PLATE_REAR + 0.02, PLATE_REAR + 0.05):
            rows += [(x, PLATE_TOP + 0.002, q) for q in np.linspace(-z + 0.035, z - 0.035, 9)]
        P.studs(rows, (0, 1, 0), 0.003, 0.0004, "screw", 8, wall=False)
        rows = []
        for x in (joint - 0.027, joint - 0.012, joint + 0.012, joint + 0.027):
            for q in np.arange(-half + 0.02, half - 0.01, 0.028):
                if solid.contains(shapely.Point(x, q).buffer(0.005)):
                    rows.append((x, PLATE_TOP, q))
        P.studs(rows, (0, 1, 0), 0.0027, 0.0004, "screw", 8, wall=False)
        # Four screws per fitting, and those that hold the shell in the rim.
        rows = [(x + i * (0.025 if abs(x) < 0.01 else 0.035), PLATE_TOP, z_ + k * (0.035 if abs(x) < 0.01 else 0.025)) for x, z_ in LUGS for i in (-1, 1) for k in (-1, 1)]
        P.studs(rows, (0, 1, 0), 0.0052, 0.0036, "screw-dark", 10)
        at, up = screw_line(inside=True)
        P.studs(at, up, 0.005, 0.0004, "hole", 8, wall=False)
        # Small holes that other installations use.
        rows = [p for p in along(outline.buffer(-0.016).exterior, 0.085) if solid.contains(shapely.Point(p).buffer(0.006))]
        P.studs([(x, PLATE_TOP, q) for x, q in rows], (0, 1, 0), 0.0032, 0.0003, "hole", 8, wall=False)
    return P


def screw_line(inside=False):
    """Where the screws go through the shell into the rim of the plate, with their direction outwards."""
    w, _ = rim_lines()
    k = np.concatenate([np.linspace(0.2, 0.93, 240), 1 - np.geomspace(0.07, 1e-5, 260)])
    dense = np.linspace(0, TAU, 1441)[:-1]
    K, W = np.meshgrid(k, dense, indexing="ij")
    p = radome_point(K, W)
    lift = p[..., 1] - np.maximum(skin_y(p[..., 2]) + 0.048, 0.016)
    i = len(k) - 1 - np.argmax(lift[::-1] > 0, axis=0)
    line = p[i, np.arange(len(dense))]
    normal = radome_normal(k[i], dense)
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0, append=line[:1]), axis=1))])
    at = np.searchsorted(length, (np.arange(52) + 0.5) / 52 * length[-1]) % len(dense)
    at = at[line[at, 0] > PLATE_REAR + 0.02] if inside else at
    q, n = line[at], normal[at]
    return (q - n * (SHELL + 0.0037), n) if inside else (q, n)


def antenna_cables(level):
    P = Part("antenna-cables", level)
    for key, c in cable_courses().items():
        r_ = c["diameter"] / 2
        coax = key in ("transmit", "receive")
        pts = np.array(c["points"])
        finish = "white-cable" if coax else "black-cable"
        P.tube(pts, r_, finish, 10, c["bend"], 6)
        # Plug at the skin: sleeve, coupling nut, boot.
        round_ = {"transmit": 0.0095, "receive": 0.0095, "power": 0.0150, "control": 0.0165}[key]
        x, _, z = pts[-1]
        foot = np.array([x, float(skin_y(z)) + DOUBLER + 0.0046 + 0.0175, z])
        if level == 2:
            continue
        g = round_ * 1.12
        P.lathe([(0, 0), (g, 0), (g, 0.002), (g * 0.96, 0.0025), (g, 0.003), (g, 0.011), (round_ * 0.9, 0.0125), (r_ * 1.5, 0.0155), (r_ * 1.45, 0.024), (r_, 0.027)], "brass" if coax else "cast", foot, sides=16)
        # At the rotary joint, below the hub of the bearing.
        wide = min(r_ * 1.45, 0.0074)
        a = pts[0]
        way = np.array([pts[1][0] - a[0], 0, pts[1][2] - a[2]])
        way /= np.linalg.norm(way)
        P.lathe([(0, -0.002), (wide, -0.002), (wide, 0.008), (wide * 0.9, 0.0095), (wide * 0.9, 0.016), (r_, 0.018)], "brass" if coax else "cast", a, way, 14)
        # Clamps that hold the cable on the plate.
        if level == 0:
            p = clamp_places(pts, c["bend"])
            for q, d in p:
                side = np.cross(d, (0, 1, 0))
                turn = np.column_stack([d, (0, 1, 0), side])
                import shapely

                loop = disc(0, 0, r_ + 0.0016, 5).difference(disc(0, 0, r_ + 0.0002, 5))
                P.prism(loop, -0.006, 0.006, "clamp", "x", turn=turn, move=q)
                P.prism(rect(-0.006, r_ + 0.0008, 0.006, r_ + 0.014, 0.003), -r_ - 0.0018, -r_ + 0.0002, "clamp", "y", turn=turn, move=q)
                if level == 0:
                    P.studs([q + side * (r_ + 0.0085) + [0, -r_ + 0.0002, 0]], (0, 1, 0), 0.0036, 0.0026, "screw", 8)
    return P


def clamp_places(pts, bend):
    import travel as t

    p = t.rounded(pts, bend, 8)
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    outline, holes = plate_plans()
    import shapely

    solid = outline.difference(shapely.union_all(holes))
    out, last = [], -1
    for s in np.arange(0.17, length[-1] - 0.12, 0.004):
        q = np.array([np.interp(s, length, p[:, k]) for k in range(3)])
        e = np.array([np.interp(s + 0.004, length, p[:, k]) for k in range(3)])
        d = (e - q) / np.linalg.norm(e - q)
        side = q + np.cross(d, (0, 1, 0)) * 0.013
        if s - last > 0.1 and abs(d[1]) < 0.02 and solid.contains(shapely.Point(side[0], side[2]).buffer(0.008)):
            out.append((q, d))
            last = s
    return out


# ── The steered antenna ────────────────────────────────────────────────────────
GEAR = 0.1385  # outer radius of the fixed gear ring


def polar(radius, degrees, y):
    """Point around the azimuth axis, 0 forward, positive to starboard."""
    a = np.radians(degrees)
    return np.array([CENTRE + radius * np.cos(a), y, radius * np.sin(a)])


def pinion_at():
    """Middle of the pinion, plan x, z: one pitch radius of each wheel away from the axis."""
    apart = 2 * GEAR / 98 * (96 + 11) / 2
    return np.array([CENTRE - np.sqrt(apart**2 - 0.06**2), 0.06])


def gear_angle():
    x, z = pinion_at()
    return np.arctan2(z, x - CENTRE)


def antenna_base(level):
    """What stands still: feet, bearing, gear ring and the lower half of the rotary joint."""
    import shapely
    from shapely import affinity

    P = Part("antenna-base", level)
    y = PLATE_TOP
    sector = lambda a, half, r0, r1: shapely.Polygon([(CENTRE + q * np.cos(t), q * np.sin(t)) for q, ts in ((r0, np.linspace(a - half, a + half, 6)), (r1, np.linspace(a + half, a - half, 6))) for t in np.radians(ts)])  # noqa: E731
    for a in (45, 128, -45, -128):
        P.prism(soften(sector(a, 11, 0.116, 0.172), 0.004, 3), y, y + 0.006, "black", bevel=0.0008, on="hi")
        P.prism(soften(sector(a, 8, 0.118, 0.147), 0.003, 3), y + 0.006, y + 0.0165, "black", bevel=0.0008, on="hi")
        if level == 0:
            P.studs([polar(0.1615, a + d, y + 0.006) for d in (-6.5, 6.5)], (0, 1, 0), 0.0055, 0.0045, "screw", 10)
    flange = disc(CENTRE, 0, 0.150, P.pick(24, 12, 6)).difference(disc(CENTRE, 0, 0.100, P.pick(24, 12, 6)))
    P.prism(flange, y + 0.0165, y + 0.0195, "cast", bevel=0.0005, on="hi")
    if level == 0:
        n = 96
        a = np.arange(n * 4) * TAU / (n * 4) + gear_angle() - 3.5 * TAU / (n * 4)
        rad = np.tile([GEAR - 0.0042, GEAR, GEAR, GEAR - 0.0042], n)
        shift = np.tile([0.0040, 0.0016, -0.0016, -0.0040], n)  # play between the teeth
        teeth = shapely.Polygon(np.column_stack([CENTRE + rad * np.cos(a + shift), rad * np.sin(a + shift)]))
    else:
        teeth = disc(CENTRE, 0, GEAR - 0.001, P.pick(24, 12, 6))
    P.prism(teeth.difference(disc(CENTRE, 0, 0.122, P.pick(24, 12, 6))), y + 0.0195, y + 0.0245, "steel")
    P.lathe([(0.1205, 0), (0.1205, 0.005), (0.1165, 0.005), (0.1155, 0.0038), (0.1145, 0.0038), (0.1135, 0.005), (0.1065, 0.005), (0.1065, 0)], "aluminium", (CENTRE, y + 0.0195, 0), sides=56)
    if level == 0:
        P.studs([polar(0.1445, a, y + 0.0195) for a in np.arange(0, 360, 15) + 7.5], (0, 1, 0), 0.0030, 0.0002, "screw", 8, wall=False)
    hub = disc(CENTRE, 0, 0.1005, 18).difference(disc(CENTRE, 0, 0.030, 8))
    if level < 2:
        windows = [soften(sector(a, 22, 0.048, 0.09), 0.008, 3) for a in range(30, 390, 60)]
        hub = hub.difference(shapely.union_all(windows))
    P.prism(hub, y + 0.0165, y + 0.0195, "cast", bevel=0.0004, on="hi")
    P.lathe([(0, 0), (0.036, 0), (0.036, 0.003), (0.0305, 0.0035), (0.0305, 0.0185), (0.029, 0.0195), (0.029, 0.0235), (0.022, 0.0235), (0, 0.0235)], "aluminium", (CENTRE, y + 0.0005, 0), sides=40)
    if level == 0:
        P.lathe([(0.0309, 0.0075), (0.0316, 0.008), (0.0316, 0.0095), (0.0309, 0.010)], "rubber", (CENTRE, y, 0), sides=40)
        P.studs([polar(0.0333, a, y + 0.0035) for a in range(0, 360, 60)], (0, 1, 0), 0.0021, 0.0012, "screw", 6)
    return P


def truss(length, width, count, margin=0.011, centre=0.16):
    """Triangular windows along a strip, symmetric about a long one in the middle. Plan: along, across."""
    import shapely

    out = []
    a, b = width / 2 - margin, 0.0055
    run = (length / 2 - 0.02 - centre / 2) / count
    for side in (-1, 1):
        for k in range(count):
            u0, u1 = centre / 2 + 0.012 + k * run, centre / 2 + 0.012 + (k + 1) * run - b
            up = 1 if k % 2 else -1
            tri = shapely.Polygon([(u0, -a * up), (u1 + run * 0.34, -a * up), (u0 + run * 0.42, a * up), (u0, a * up)]) if k == 0 else shapely.Polygon([(u0 - run * 0.28, a * -up), (u1 + (run * 0.3 if k < count - 1 else 0), a * -up), (u1 if k == count - 1 else u0 + run * 0.62, a * up), (u0 + run * 0.22, a * up)])
            t = soften(tri.buffer(-0.002), 0.005, 3)
            out.append(shapely.affinity.scale(t, side, 1, origin=(0, 0)))
    return out


def turning_frame(level):
    """What turns in azimuth: turntable, girder with end plates, motors, electronics and their cables."""
    import shapely
    from shapely import affinity

    P = Part("turning-frame", level, (CENTRE, PLATE_TOP, 0))
    (x0, x1), (y0, y1), z1 = GIRDER["x"], GIRDER["y"], GIRDER["z"]
    table = PLATE_TOP + 0.026
    n = P.pick(18, 12, 6)
    plate = shapely.union_all([disc(CENTRE, 0, 0.122, n), rect(-0.112, -0.118, CENTRE, 0.118, 0.012)])
    plate = soften(plate, 0.012, 4).difference(disc(CENTRE, 0, 0.0285, 10))
    if level < 2:
        windows = [disc(CENTRE + 0.073 * np.cos(a), 0.073 * np.sin(a), 0.0235, 6) for a in np.radians([0, 52, -52, 104, -104])]
        windows += [rect(-0.013, s * 0.052 - 0.026, 0.037, s * 0.052 + 0.026, 0.01) for s in (-1, 1)]
        plate = plate.difference(shapely.union_all(windows))
    P.prism(plate, table, table + 0.008, "black", bevel=0.0008, on="hi")
    if level == 0:
        P.studs([polar(0.1135, a, table + 0.008) for a in range(-135, 136, 30)], (0, 1, 0), 0.0040, 0.0030, "screw", 10)
    for s in (-1, 1):
        P.box((x0 + 0.004, table + 0.008, s * 0.095 - 0.018), (x1 - 0.004, y0, s * 0.095 + 0.018), "black")
    # Girder: four walls with windows.
    t = 0.0032
    long, deep, tall = 2 * z1, x1 - x0, y1 - y0
    wall = lambda w: shapely.box(-long / 2, -w / 2, long / 2, w / 2)  # noqa: E731
    cut = (lambda w, m=0.011, c=0.16: wall(w).difference(shapely.union_all(truss(long, w, 4, m, c)))) if level < 2 else (lambda w, m=0, c=0: wall(w))
    swap = lambda g, dx, dy: affinity.translate(affinity.affine_transform(g, [0, 1, 1, 0, 0, 0]), dx, dy)  # noqa: E731  along → second
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    middle = rect(cx - 0.02, -0.042, cx + 0.02, 0.042, 0.012)
    P.prism(swap(cut(deep), cx, 0).difference(middle), y1 - t, y1, "black", "y", 0.0007, on="hi")
    P.prism(swap(cut(deep), cx, 0), y0, y0 + t, "black", "y", 0.0007, on="lo")
    # Plan for the axis x is (z, y).
    upright = affinity.translate(cut(tall - 2 * t, 0.013, 0.15), 0, cy)
    P.prism(upright, x0, x0 + t, "black", "x", 0.0007, on="lo")
    short = shapely.box(-0.408, 0, 0.408, 1)
    P.prism(upright.intersection(short), x1 - t, x1, "black", "x", 0.0007, on="hi")
    # End plates with the bearings of the elevation axis.
    ax, ay = CENTRE, AXIS_Y
    nose = shapely.union_all([disc(ax, ay, 0.030, 12), shapely.Polygon([(x0, y0), (x0, y1 - 0.0005), (x1, y1 - 0.0005), (ax + 0.006, ay + 0.0294), (ax + 0.006, ay - 0.0294), (x1 + 0.008, y0)])])
    nose = soften(nose, 0.006, 4)
    for s in (-1, 1):
        lo, hi = sorted((s * END[0], s * END[1]))
        P.prism(nose.difference(disc(ax, ay, 0.0125, 8)), lo, hi, "black", "z", 0.001)
        way = (0, 0, s)
        P.lathe([(0.0125, 0), (0.0245, 0), (0.0245, 0.0035), (0.0225, 0.0045), (0.0125, 0.0045)], "cast", (ax, ay, s * END[1]), way, 32)
        P.lathe([(0, 0.0052), (0.0085, 0.0052), (0.0105, 0.0035), (0.0105, -0.012), (0.0105, -0.0175), (0.0250, -0.0175), (0.0250, -0.0215), (0.018, -0.0218), (0, -0.0218)], "steel", (ax, ay, s * END[1]), way, 32)
        if level == 0:
            P.studs([[ax + 0.0195 * np.cos(a), ay + 0.0195 * np.sin(a), s * (END[1] + 0.0045)] for a in np.radians(range(30, 390, 60))], way, 0.0026, 0.002, "screw", 8)
            P.studs([[x, q, s * END[1]] for x, q in ((x0 + 0.011, y0 + 0.012), (x0 + 0.011, y1 - 0.013), (x1 - 0.008, y1 - 0.013), (x1 - 0.004, y0 + 0.012), (x0 + 0.011, cy))], way, 0.0046, 0.0032, "screw", 10)
            P.studs([[0.088, ay - 0.004, s * END[1]], [0.072, ay + 0.012, s * END[1]]], way, 0.0062, 0.0005, "hole", 10)
    if level == 0:
        P.studs([[x, y1, s * q] for s in (-1, 1) for q in (0.405,) for x in (x0 + 0.01, cx, x1 - 0.01)], (0, 1, 0), 0.0030, 0.0022, "screw", 8)
    # Upper half of the rotary joint with its two outlets.
    P.lathe([(0, 0), (0.026, 0), (0.026, 0.0085), (0.0235, 0.0105), (0, 0.0105)], "aluminium", (CENTRE, PLATE_TOP + 0.0250, 0), sides=40)
    # Drive in azimuth: motor on a gearbox; its pinion below the turntable runs on the fixed ring.
    g = pinion_at()
    if level < 2:
        m = 11
        a = np.arange(m * 4) * TAU / (m * 4) + gear_angle() + np.pi - 1.5 * TAU / (m * 4) + np.tile([0.035, 0.012, -0.012, -0.035], m)
        rad = np.tile([0.0122, 0.0165, 0.0165, 0.0122], m)
        P.prism(shapely.Polygon(np.column_stack([g[0] + rad * np.cos(a), g[1] + rad * np.sin(a)])), PLATE_TOP + 0.0204, PLATE_TOP + 0.0242, "brass")
    motor = np.array([-0.062, 0.062])
    P.prism(rect(-0.090, 0.034, -0.0245, 0.092, 0.006), table + 0.008, table + 0.030, "cast", bevel=0.0015, on="hi")
    drum(P, (motor[0], table + 0.030, motor[1]), (0, 1, 0), 0.0215, 0.072)
    # Drive in elevation: motor in the girder, toothed belt at the port end.
    ez, ex, ey = -0.4195, 0.017, 0.152
    drum(P, (ex, ey, ez + 0.012), (0, 0, 1), 0.0195, 0.082)
    P.lathe([(0, -0.0035), (0.0105, -0.0035), (0.0105, 0.0035), (0, 0.0035)], "steel", (ex, ey, ez), "z", 16)
    P.lathe([(0.0125, -0.0032), (0.046, -0.0032), (0.046, 0.0032), (0.0125, 0.0032)], "aluminium", (ax, ay, ez + 0.0004), "z", 56)
    hull = lambda q: shapely.union_all([disc(ex, ey, 0.0105 + q, 8), disc(ax, ay, 0.046 + q, 16)]).convex_hull  # noqa: E731
    P.prism(hull(0.0017).difference(hull(0.0003)), ez - 0.0028, ez + 0.0030, "black-cable", "z")
    # Electronics: a box with fins behind the girder and the sensor box on top of it.
    P.box((-0.066, 0.104, -0.215), (x0 - 0.002, 0.206, -0.005), "aluminium", 0.0015)
    P.box((x0 - 0.002, 0.112, -0.2), (x0, 0.198, -0.02), "aluminium")
    if level < 2:
        for k in range(P.pick(22, 8)):
            q = -0.209 + k * 0.198 / P.pick(21, 7)
            P.rib((-0.0655, 0.108, q), (-0.0655, 0.202, q), (-0.0125, 0, 0), 0.0012)
        rows = [(-0.058 + 0.03 * i, 0.206, q) for i in (0, 1) for q in (-0.205, -0.11, -0.015)] if level == 0 else []
        P.studs(rows, (0, 1, 0), 0.0028, 0.002, "screw", 8)
    top = y1
    P.box((-0.016, top, -0.052), (0.048, top + 0.022, 0.052), "aluminium", 0.0016)
    if level < 2:
        P.box((-0.012, top + 0.022, -0.048), (0.044, top + 0.0245, 0.048), "cast", 0.0006)
        P.studs([(x, top + 0.0245, q) for x in (-0.006, 0.038) for q in (-0.042, 0.042)], (0, 1, 0), 0.0032, 0.0016, "screw", 8)
        for q, tile, r_ in ((-0.018, "pins-many", 0.0085), (0.012, "pins", 0.0065)):
            P.lathe([(r_, 0), (r_, 0.006), (r_ * 0.9, 0.007), (r_ * 0.9, 0.010), (0, 0.010)], "cast", (0.004, top + 0.0245, q), sides=20)
        harness(P, top)
    return P


def drum(P, at, way, radius, length):
    """A small servo motor: flange, housing with grooves, end cap with a socket."""
    P.lathe([(0, 0), (radius * 1.12, 0), (radius * 1.12, 0.004), (radius, 0.0045), (radius, length * 0.68), (radius * 0.96, length * 0.69), (radius * 0.96, length * 0.71), (radius, length * 0.72), (radius, length - 0.002), (radius - 0.002, length), (0, length)], "dark-steel", at, way, 24)
    if P.level == 0:
        for k in (0.2, 0.3, 0.4, 0.5):
            P.lathe([(radius, length * k - 0.0012), (radius + 0.0011, length * k - 0.0007), (radius + 0.0011, length * k + 0.0007), (radius, length * k + 0.0012)], "dark-steel", at, way, 24)
        z = np.array(way, float)
        x = np.array([1.0, 0, 0])
        y = np.cross(z, x)
        P.studs([np.array(at) + z * length + 0.7 * radius * (np.cos(a) * x + np.sin(a) * y) for a in np.radians((45, 135, 225, 315))], way, 0.0022, 0.0012, "screw", 6)


def harness(P, top):
    """Cables that stay on the turning frame. All have room to spare, so that nothing is pulled when it shakes."""
    x0, x1 = GIRDER["x"]
    y0 = GIRDER["y"][0]
    inner = x0 + 0.016
    white = "white-cable"
    # Two coaxial cables: rotary joint, up into the girder, along it to starboard and into the hollow axis.
    for r_, out in ((0.0030, 0.0), (0.0030, 0.011)):
        line = frame_coax(out)
        start = line[0]
        P.tube(
            line,
            r_, white, 8, 0.04, 5,
        )
        P.lathe([(0, -0.001), (0.0046, -0.001), (0.0046, 0.006), (0.0038, 0.0075), (0.0038, 0.012), (r_, 0.0135)], "brass", start, (-1, 0, 0.17), 12)
    # From the box on the girder: a loop to the electronics, one to each motor.
    s = top + 0.0345
    P.tube([(0.004, s - 0.002, -0.018), (0.004, s + 0.006, -0.018), (-0.028, s + 0.007, -0.030), (-0.047, s - 0.012, -0.045), (-0.046, 0.200, -0.05)], 0.0036, "black-cable", 8, 0.02, 4)
    P.lathe([(0, 0), (0.0062, 0), (0.0062, 0.007), (0.0042, 0.009), (0.0036, 0.011)], "cast", (-0.046, 0.206, -0.05), (0, 1, 0), 14)
    P.tube([(0.004, s - 0.002, 0.012), (0.004, s + 0.004, 0.012), (-0.028, s + 0.003, 0.028), (-0.058, 0.212, 0.052), (-0.062, 0.189, 0.061)], 0.0026, "black-cable", 8, 0.02, 4)
    P.tube([(-0.044, 0.196, -0.215), (-0.044, 0.196, -0.232), (-0.030, 0.206, -0.262), (x0 - 0.0045, 0.196, -0.31), (x0 + 0.012, 0.176, -0.322), (0.017, 0.165, -0.328)], 0.0026, "black-cable", 8, 0.02, 4)
    if P.level == 0:
        # A second, thin bundle with ties along the girder.
        P.tube([(inner, 0.19, -0.30), (inner + 0.004, 0.178, -0.2), (inner, 0.186, -0.1), (inner + 0.006, 0.176, 0.0), (inner, 0.188, 0.1), (inner + 0.004, 0.178, 0.2), (inner, 0.186, 0.3)], 0.0034, white, 8, 0.05, 5)
        for z in (-0.2, 0.0, 0.2):
            P.lathe([(0.0038, -0.0016), (0.0052, -0.0013), (0.0052, 0.0013), (0.0038, 0.0016)], "black-cable", (inner + (0.004 if z else 0.006), 0.178 if z else 0.176, z), (0, 0, 1), 10)


def panel_outline(grow=0.0):
    import shapely

    h, w = PANEL[1] / 2, 0.405
    p = [(w, 0.050), (w - 0.013, 0.050), (w - 0.013, 0.067), (w - 0.028, 0.067), (w - 0.028, h)]
    quarter = [*p]
    ring = quarter + [(-x, y) for x, y in quarter[::-1]] + [(-x, -y) for x, y in quarter] + [(x, -y) for x, y in quarter[::-1]]
    g = soften(shapely.Polygon(ring), 0.0028, 3)
    return g.buffer(grow, quad_segs=3) if grow else g


def antenna_panel(level):
    """The panel, which also tilts. Coordinates of the plan: z, y from the axis."""
    import shapely
    from shapely import affinity

    P = Part("antenna-panel", level, (CENTRE, AXIS_Y, 0))
    to = lambda g: affinity.translate(g, 0, AXIS_Y)  # noqa: E731
    x = lambda q: CENTRE + q  # noqa: E731
    front = PANEL[0] / 2
    body = panel_outline()
    # Cast frame: the front tray, a smaller step behind it.
    P.prism(to(body.difference(panel_outline(-0.0035))) if level == 0 else to(body), x(0.013), x(front) if level == 0 else x(front - 0.002), "cast", "x", 0.0007)
    if level == 0:
        P.prism(to(panel_outline(-0.0035)), x(0.013), x(0.016), "cast", "x")
    P.prism(to(panel_outline(-0.006)), x(-0.002), x(0.013), "cast", "x", 0.001)
    P.prism(to(shapely.box(-0.372, -0.066, 0.372, 0.066)), x(-0.012), x(-0.002), "cast", "x", 0.001)
    # The face: a white film over openings of 11.2 mm.
    pitch, (nu, nv) = 0.0112, (70, 14)
    field = panel_outline(-0.0075)
    u = (np.arange(nu) - (nu - 1) / 2) * pitch
    v = (np.arange(nv) - (nv - 1) / 2) * pitch
    U, V = np.meshgrid(u, v)
    U, V = U.ravel(), V.ravel()
    ok = np.array([field.contains(shapely.box(a - pitch / 2, b - pitch / 2, a + pitch / 2, b + pitch / 2)) for a, b in zip(U, V)])
    U, V = U[ok], V[ok]
    plane = x(front - 0.0008)
    if level < 2:
        cells = shapely.union_all([shapely.box(a - pitch / 2 - 1e-5, b - pitch / 2 - 1e-5, a + pitch / 2 + 1e-5, b + pitch / 2 + 1e-5) for a, b in zip(U, V)])
        P.prism(to(panel_outline(-0.0036).difference(cells.buffer(-2e-5))), x(front - 0.004), plane, "film", "x")
    grid_ = np.zeros((nv, nu), bool)
    grid_[np.round((V / pitch) + (nv - 1) / 2).astype(int), np.round((U / pitch) + (nu - 1) / 2).astype(int)] = True
    sheet_of(P, grid_[:, ::-1], "cell" if level == 0 else "cells-far", 2 if level == 0 else 4, lambda i, j: (plane if level < 2 else x(front + 0.0001), AXIS_Y + (j - nv / 2) * pitch, -(i - nu / 2) * pitch))
    if level == 2:
        P.prism(to(panel_outline(-0.004)), x(front - 0.001), x(front), "film", "x")
    # Back: amplifiers below a cover with fins, two smaller boxes, the waveguides that gather the signal.
    P.prism(to(rect(-0.185, -0.052, 0.185, 0.052, 0.004)), x(-0.020), x(-0.012), "aluminium", "x", 0.0012)
    if level < 2:
        for k in range(P.pick(40, 13)):
            q = -0.178 + k * 0.356 / P.pick(39, 12)
            P.rib((x(-0.0199), AXIS_Y - 0.047, q), (x(-0.0199), AXIS_Y + 0.047, q), (-0.0101, 0, 0), 0.0012)
        for s in (-1, 1):
            P.prism(to(rect(s * 0.275 - 0.06, -0.034, s * 0.275 + 0.06, 0.04, 0.003)), x(-0.026), x(-0.012), "cast", "x", 0.0012)
            if level == 0:
                P.studs([[x(-0.026), AXIS_Y + b, s * 0.275 + a] for a in (-0.054, 0, 0.054) for b in (-0.028, 0.034)], (-1, 0, 0), 0.0026, 0.0016, "screw", 8)
            P.tube([[x(-0.018), AXIS_Y - 0.026, s * 0.215], [x(-0.018), AXIS_Y - 0.026, s * 0.195]], 0.0022, "brass", 8)
        # Along the lower edge, as on the photograph: a thin line in clamps.
        low = AXIS_Y - 0.0795
        P.tube([[x(-0.008), low + 0.012, -0.36], [x(-0.008), low, -0.345], [x(-0.008), low, 0.345], [x(-0.008), low + 0.012, 0.36]], 0.0022, "white-cable", 8, 0.01)
        for q in np.linspace(-0.32, 0.32, 9):
            P.box((x(-0.0125), low - 0.0032, q - 0.0055), (x(-0.0025), low + 0.0032, q + 0.0055), "clamp", 0.0006)
            if level == 0:
                P.studs([[x(-0.0125), low, q]], (-1, 0, 0), 0.0024, 0.0016, "screw", 8)
        P.tube([[x(-0.016), AXIS_Y + 0.0, 0.335], [x(-0.022), AXIS_Y + 0.002, 0.352], [x(-0.018), AXIS_Y - 0.004, 0.378], [x(-0.008), AXIS_Y, 0.396], [x(-0.006), AXIS_Y, 0.4105]], 0.0030, "white-cable", 8, 0.015, 4)
        P.tube([[x(-0.016), AXIS_Y - 0.014, 0.335], [x(-0.024), AXIS_Y - 0.014, 0.354], [x(-0.018), AXIS_Y - 0.018, 0.380], [x(-0.002), AXIS_Y - 0.010, 0.398], [x(0.004), AXIS_Y - 0.007, 0.4105]], 0.0030, "white-cable", 8, 0.015, 4)
    # Brackets at both ends, which are bolted to the flanges of the axis.
    for s in (-1, 1):
        lo, hi = sorted((s * 0.3995, s * 0.4138))
        cross = shapely.union_all([disc(CENTRE, AXIS_Y, 0.027, 10), rect(x(-0.018), AXIS_Y - 0.046, x(0.013), AXIS_Y + 0.046, 0.004)])
        P.prism(soften(cross, 0.004, 3), lo, hi, "black", "z", 0.001)
        for k in (-1, 1):
            a, b = sorted((s * 0.376, s * 0.4005))
            P.box((x(-0.014), AXIS_Y + k * 0.038 - 0.007, a), (x(0.0125), AXIS_Y + k * 0.038 + 0.007, b), "black", 0.001)
        if level == 0:
            P.studs([[x(q), AXIS_Y + k, s * 0.4138] for q in (-0.011, 0.006) for k in (-0.039, 0.039)], (0, 0, s), 0.0032, 0.0012, "screw", 8)
    if level == 0:
        edge = along(panel_outline(-0.003).exterior, 0.058, 0.5)
        P.studs([[x(-0.002), AXIS_Y + b, a] for a, b in edge if abs(b) > 0.06 or abs(a) > 0.38], (-1, 0, 0), 0.0022, 0.0016, "screw", 6)
    return P


# ── The radome ─────────────────────────────────────────────────────────────────
STRIPS = [0.0, np.pi, np.radians(96), -np.radians(96), np.radians(150), -np.radians(150)]


def disc_place(u, v, depth):
    """Plan of the shell as a round disc: the distance from its middle is k, the angle w. Depth below the outside."""
    k, w = np.hypot(u, v), np.arctan2(v, u)
    p = radome_point(k, w)
    edge = np.clip((k - 0.965) / 0.03, 0, 1)
    thick = 1 - 0.5 * edge * edge * (3 - 2 * edge)  # solid laminate at the lower edge
    p = p - radome_normal(k, w) * (np.asarray(depth) * thick)[..., None]
    p[..., 1] = np.maximum(p[..., 1], ground_y(p[..., 0], p[..., 2]) + 0.0007)
    return p


def window(grow=0.0):
    """Cut in the shell on the side of the camera, in the plan of the disc; `grow` in metres on the surface."""
    import shapely

    # All sides are bowed a little: points on a straight line would leave slivers in the triangulation.
    t = np.linspace(0, 1, 40)
    bow = np.sin(np.pi * t)
    side = [(0.45 - 0.02 * bow, 22 + 60 * t), (0.45 + 0.49 * t, 82 + 3 * bow), (0.94 + 0.012 * bow, 82 - 60 * t), (0.94 - 0.49 * t, 22 - 4 * bow)]
    k, a = np.concatenate([q[0] for q in side]), np.radians(np.concatenate([q[1] for q in side]))
    g = shapely.Polygon(np.column_stack([k * np.cos(a), k * np.sin(a)])).buffer(0)
    g = soften(g, 0.085, 12)
    line = shapely.segmentize(shapely.geometry.polygon.orient(g).exterior, 0.018)
    p = np.asarray(line.coords)[:-1]
    if grow:
        # A real distance on the surface, not one in the plan.
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        n = np.column_stack([t[:, 1], -t[:, 0]]) / np.linalg.norm(t, axis=1, keepdims=True)
        e = 1e-4
        stretch = np.linalg.norm(disc_place(*(p + n * e).T, 0.0) - disc_place(*p.T, 0.0), axis=1) / e
        p = p + n * (grow / stretch)[:, None]
    return p


def radome_grid(level):
    """Points of the disc, denser where the shell bends."""
    k = {0: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.68, 0.75, 0.81, 0.86, 0.9, 0.93, 0.955, 0.974, 0.987, 0.995], 1: [0.15, 0.3, 0.45, 0.6, 0.7, 0.78, 0.85, 0.9, 0.94, 0.97, 0.988], 2: [0.35, 0.65, 0.86, 0.96]}[level]
    n = {0: 112, 1: 80, 2: 36}[level]
    out = [(0.0, 0.0)]
    for q in k:
        m = n if q > 0.55 else n // 2 if q > 0.25 else n // 4
        a = np.arange(m) * TAU / m
        out += list(zip(q * np.cos(a), q * np.sin(a)))
    a = np.arange(n) * TAU / n
    return np.array(out), np.column_stack([np.cos(a), np.sin(a)])


def mesh_disc(level, rings, inside, under=()):
    """Triangles of the disc, outside (or inside) of the last of `rings`, following all of them."""
    import shapely
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt

    grid, rim = radome_grid(level)
    region = shapely.Polygon(rim)
    verts = [Vector(q) for q in rim]
    edges = [(i, (i + 1) % len(rim)) for i in range(len(rim))]
    near = []
    for p in rings:
        first = len(verts)
        verts += [Vector(q) for q in p]
        edges += [(first + i, first + (i + 1) % len(p)) for i in range(len(p))]
        near.append(p)
    for p in under:  # lines of the core below: with them the face stays parallel to it
        first = len(verts)
        verts += [Vector(q) for q in p]
        edges += [(first + i, first + (i + 1) % len(p)) for i in range(len(p))]
        near.append(p)
    if near:
        from scipy.spatial import cKDTree

        # Beside the cut the lines are dense. Points in between keep long flat triangles off the bent surface.
        pitch = (0.045, 0.06, 0.15)[level]
        q = np.arange(-1, 1 + pitch, pitch)
        more = np.stack(np.meshgrid(q, q), -1).reshape(-1, 2)
        more = np.concatenate([more, more + pitch / 2])
        line = cKDTree(np.concatenate(near))
        more = more[(line.query(more)[0] < 0.13) & (np.hypot(*more.T) < 0.965)]
        more = more[cKDTree(np.concatenate([grid, rim])).query(more)[0] > pitch * 0.45]
        grid = np.concatenate([grid, more])
        grid = grid[line.query(grid)[0] > 0.014]
        hole = shapely.Polygon(rings[-1])
        region = hole if inside else region.difference(hole)
    verts += [Vector(q) for q in grid]
    co, _, faces, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-9)
    p = np.array([c[:] for c in co])
    t = np.array([q[:] for q in faces if len(q) == 3])
    c = p[t].mean(1)
    t = t[shapely.contains_xy(region, c[:, 0], c[:, 1])]
    a = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    t[a < 0] = t[a < 0][:, ::-1]
    used = np.unique(t)
    index = np.full(len(p), -1)
    index[used] = np.arange(len(used))
    return p[used], index[t]


SKINS = (0.0, 0.0009, 0.0091, 0.0100)  # depths: outer skin, core, inner skin
STEP = (0.0, -0.024, -0.036)  # the core is cut back further than the outer skin, the inner skin furthest


def shell(P, piece):
    """The sandwich around the window, or the piece that was cut out of it (`piece`)."""
    level = P.level
    place = disc_place
    rings = [window(g)[:: (1, 2, 5)[level]] for g in STEP]
    m = len(rings[0])

    def face(depth, ring, finish, up, under=()):
        p, t = mesh_disc(level, ring, piece, under)
        q = place(p[:, 0], p[:, 1], np.full(len(p), depth))
        n = radome_normal(np.hypot(*p.T), np.arctan2(p[:, 1], p[:, 0]))
        # Seen from above the plan (x, z) is left-handed, so the order of the corners turns.
        P.mesh(q, t[:, ::-1] if up else t, finish, None, n if up else -n)

    face(SKINS[0], rings[:1], "radome", True, rings[1:] if piece and level == 0 else ())
    if level:
        face(SKINS[3], rings[:1], "laminate", False)
    if level == 1:
        near = lambda i, d: place(*rings[i].T, np.full(m, d))  # noqa: E731
        length = np.linalg.norm(np.roll(near(0, 0), -1, 0) - near(0, 0), axis=1)
        s = np.concatenate([[0], np.cumsum(length)])
        s *= round(s[-1] / 0.032) * 0.032 / s[-1]
        comb(P, near(0, SKINS[0]), near(0, SKINS[3]), s, "hex-edge", piece, 0)
    if level == 0:
        face(SKINS[3], rings[2:], "laminate", False)
        near = lambda i, d: place(*rings[i].T, np.full(m, d))  # noqa: E731
        length = np.linalg.norm(np.roll(near(0, 0), -1, 0) - near(0, 0), axis=1)
        s = np.concatenate([[0], np.cumsum(length)])
        s *= round(s[-1] / 0.032) * 0.032 / s[-1]
        wall(P, near(0, SKINS[0]), near(0, SKINS[1]), "laminate-edge", piece)
        comb(P, near(0, SKINS[1]), near(1, SKINS[1]), s, "hex", piece, 1)
        comb(P, near(1, SKINS[1]), near(1, SKINS[2]), s, "hex-edge", piece, 0)
        if piece:
            comb(P, near(1, SKINS[2]), near(2, SKINS[2]), s, "hex", piece, 1)
        else:
            wall(P, near(1, SKINS[2]), near(2, SKINS[2]), "laminate", piece)
        wall(P, near(2, SKINS[2]), near(2, SKINS[3]), "laminate-edge", piece)
    return rings


def wall(P, a, b, finish, piece):
    """A band between two closed lines. It looks into the window, for the piece the other way."""
    n = len(a)
    f_ = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    P.mesh(np.concatenate([a, b]), f_ if piece else [q[::-1] for q in f_], finish)


def comb(P, a, b, s, tile, piece, start):
    """The same with the honeycomb on it. The band is split where the picture repeats, every 32 mm."""
    n = len(a)
    marks = np.unique(np.concatenate([s, np.arange(0, s[-1] + 1e-9, 0.032)]).round(7))
    marks = marks[np.concatenate([[True], np.diff(marks) > 1e-5])]
    a, b = np.vstack([a, a[:1]]), np.vstack([b, b[:1]])
    at = lambda q, t: np.column_stack([np.interp(t, s, q[:, k]) for k in range(3)])  # noqa: E731
    lo, hi = marks[:-1], marks[1:]
    pa, pb, pc, pd = at(a, lo), at(a, hi), at(b, hi), at(b, lo)
    u = np.stack([lo, hi, hi, lo], 1)
    cell = np.floor((lo + 1e-6) / 0.032)[:, None] * 0.032
    u = (u - cell) / 0.032
    u0, v0, w, h = TILES[tile]
    across = np.linalg.norm(at(a, lo) - at(b, lo), axis=1)
    part = np.clip(across / (h / 16000), 0, 1) if start else np.ones(len(lo))
    v = np.stack([np.zeros(len(lo)), np.zeros(len(lo)), np.ones(len(lo)), np.ones(len(lo))], 1) * np.stack([part] * 4, 1)
    uv = np.stack([u0 + u * w, 2048 - v0 - v * h], -1) / 2048
    verts = np.stack([pa, pb, pc, pd], 1)
    if not piece:
        verts, uv = verts[:, ::-1], uv[:, ::-1]
    P.mesh(verts.reshape(-1, 3), np.arange(len(lo) * 4).reshape(-1, 4), "detail", uv.reshape(-1, 2))


def strip_band(P, line, side, up, finish, width, height, taper=True):
    """A flat strip along a line on a surface, with bevelled edges."""
    n = len(line)
    e = np.ones(n)
    if taper:
        e[0] = e[-1] = 0.0
    rows = [line - side * width / 2, line - side * width * 0.38 + up * (height * e)[:, None], line + side * width * 0.38 + up * (height * e)[:, None], line + side * width / 2]
    v = np.stack(rows, 1).reshape(-1, 3)
    f_ = [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for i in range(n - 1) for k in range(3)]
    test = np.cross(v[1] - v[0], v[4] - v[0])
    j = 4 * (n // 2)
    test = np.cross(v[j + 2] - v[j + 1], v[j + 5] - v[j + 1])
    P.mesh(v, f_ if np.dot(test, up[n // 2]) > 0 else [q[::-1] for q in f_], finish, sharp=80)


def radome(level):
    P = Part("radome", level)
    rings = shell(P, False)
    n = P.pick(168, 84, 42)
    a = np.arange(n) * TAU / n
    edge = np.column_stack([np.cos(a), np.sin(a)])
    out = disc_place(*edge.T, np.zeros(n))
    inn = disc_place(*edge.T, np.full(n, SHELL))
    # Seal: a soft grey bead that fills the joint with the skin, on the outside and below the edge.
    away = radome_normal(np.full(n, 0.9995), a)
    flat = away * [1, 0, 1]
    flat /= np.linalg.norm(flat, axis=1, keepdims=True)
    skin = lambda p, h: np.column_stack([p[:, 0], ground_y(p[:, 0], p[:, 2]) + h, p[:, 2]])  # noqa: E731
    k = np.full(n, 0.9999)
    profile = [inn * 1.0, skin(inn - flat * 0.004, 0.0006), skin(out + flat * 0.009, 0.0006), skin(out + flat * 0.0082, 0.0035), skin(out + flat * 0.0045, 0.0085)]
    up = disc_place(*(edge * k[:, None]).T, np.zeros(n))
    w_, inside = rim_lines()
    lip = lip_line(a, 0.020)
    profile += [lip + away * 0.0022, lip]
    del up, w_, inside
    f_ = [(j * n + n + i, j * n + n + (i + 1) % n, j * n + (i + 1) % n, j * n + i) for j in range(len(profile) - 1) for i in range(n)]
    P.mesh(np.concatenate(profile), f_, "seal", sharp=60)
    # Strips that lead lightning to the metal of the plate.
    if level < 2:
        for w in STRIPS:
            fine = np.concatenate([np.linspace(0.3, 0.93, 300), 1 - np.geomspace(0.07, 1e-5, 300)])
            p = radome_point(fine, np.full(len(fine), w))
            fine, p = (q[p[:, 1] > skin_y(p[:, 2]) + 0.024] for q in (fine, p))
            u = radome_normal(fine, np.full(len(fine), w))
            bend = np.linalg.norm(np.diff(u, axis=0), axis=1)  # closer points where the shell bends
            length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) + 0.5 * bend)])
            k = np.interp(np.linspace(0, length[-1], P.pick(30, 11)), length, fine)
            p = radome_point(k, np.full(len(k), w))
            u = radome_normal(k, np.full(len(k), w))
            t = np.gradient(p, axis=0)
            side = np.cross(u, t)
            side /= np.linalg.norm(side, axis=1, keepdims=True)
            strip_band(P, p - u * 0.0002, side, u, "aluminium", 0.009, 0.0016)
            if level == 0:
                P.studs(p[1:-1:3] + u[1:-1:3] * 0.0016, u[1:-1:3], 0.0022, 0.0003, "screw", 6, wall=False)
    if level < 2:
        at, n_ = screw_line()
        P.studs(at, n_, 0.0054, 0.0005, "screw-dark", 10, wall=False)
        # Openings that let the air out, closed by membranes.
        for s in (-1, 1):
            w = s * np.radians(np.linspace(101, 121, 8))
            p, k = lip_line(w, 0.044, True)
            P.studs(p, radome_normal(k, w), 0.0125, 0.0009, "hole", 16, 0.97)
    return P


def lip_line(w, height, share=False):
    """Points of the outside at a height above the skin."""
    k = np.concatenate([np.linspace(0.2, 0.93, 240), 1 - np.geomspace(0.07, 1e-6, 300)])
    K, W = np.meshgrid(k, w, indexing="ij")
    p = radome_point(K, W)
    lift = p[..., 1] - skin_y(p[..., 2]) - height
    i = len(k) - 1 - np.argmax(lift[::-1] > 0, axis=0)
    j = np.arange(len(w))
    t = lift[i, j] / np.maximum(lift[i, j] - lift[np.minimum(i + 1, len(k) - 1), j], 1e-12)
    q = p[i, j] + t[:, None] * (p[np.minimum(i + 1, len(k) - 1), j] - p[i, j])
    return (q, k[i]) if share else q


def radome_section(level):
    P = Part("radome-section", level)
    shell(P, True)
    return P


# ── The flat antenna ───────────────────────────────────────────────────────────
UNIT = (0.762, 0.625)  # length and width of one housing
UNITS = {"receive": 0.411, "transmit": -0.411}
FLAT = {  # heights of the layers above the crown
    "plate": (0.0235, 0.0285),
    "housing": (0.0300, 0.0800),
    "cooling": (0.0410, 0.0490),
    "board": (0.0505, 0.0523),
    "elements": (0.0580, 0.0750),
    "cover": (0.0775, 0.0830),
}
FLAT_SHELL = {"length": 2.40, "width": 1.08, "top": 0.098, "thick": 0.006}


SOCKETS = {  # on the sides that face each other: z, radius, coaxial or not
    "transmit": ((0.262, 0.0070, True), (-0.262, 0.0095, False)),
    "receive": ((0.222, 0.0070, True), (-0.212, 0.0110, False)),
}


def flat_radome_point(k, w, depth=0.0):
    k, w = np.broadcast_arrays(np.asarray(k, float), np.asarray(w, float))
    e = 2 / 3.0
    c, n = np.cos(w), np.sin(w)
    x0, z0 = np.sign(c) * np.abs(c) ** e, np.sign(n) * np.abs(n) ** e
    x, z = x0 * FLAT_SHELL["length"] / 2 * k, z0 * FLAT_SHELL["width"] / 2 * k
    foot = skin_y(z0 * FLAT_SHELL["width"] / 2)
    s = (1 - np.clip(k, 0, 1) ** 11) ** 0.62
    # A faint crown, so that water runs off and the light does too.
    top = FLAT_SHELL["top"] - 0.004 * k * k
    return np.stack([x, foot + (top - foot) * s, z], -1)


def flat_normal(k, w):
    k = np.asarray(k, float)
    lo, hi = np.clip(k - 1e-5, 1e-6, 1 - 1e-9), np.clip(k + 1e-5, 1e-6, 1 - 1e-9)
    n = np.cross(flat_radome_point(k, np.asarray(w) + 1e-4) - flat_radome_point(k, np.asarray(w) - 1e-4), flat_radome_point(hi, w) - flat_radome_point(lo, w))
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-15)
    return np.where(k[..., None] < 1e-4, np.array([0, 1.0, 0]), n)


def flat_radome(level):
    P = Part("flat-radome", level)
    k = np.array(P.pick([0.0, 0.4, 0.68, 0.8, 0.86, 0.9, 0.93, 0.955, 0.975, 0.99, 0.998, 1.0], [0.0, 0.5, 0.78, 0.88, 0.94, 0.975, 0.995, 1.0], [0.0, 0.8, 0.93, 1.0]))
    n = P.pick(112, 56, 32)
    a = np.arange(n) * TAU / n
    K, W = np.meshgrid(k, a, indexing="ij")
    out, up = flat_radome_point(K, W), flat_normal(K, W)
    out[..., 1] = np.maximum(out[..., 1], ground_y(out[..., 0], out[..., 2]) + 0.0007)
    inn = out - up * (FLAT_SHELL["thick"] * (1 - 0.35 * np.clip((K - 0.97) / 0.03, 0, 1)))[..., None]
    inn[..., 1] = np.maximum(inn[..., 1], ground_y(inn[..., 0], inn[..., 2]) + 0.0007)
    m = len(k)
    f_ = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]
    P.mesh(out.reshape(-1, 3), f_, "radome", None, up.reshape(-1, 3))
    P.mesh(inn.reshape(-1, 3), [q[::-1] for q in f_], "laminate", None, -up.reshape(-1, 3))
    flat = up[-2] * [1, 0, 1]
    flat /= np.linalg.norm(flat, axis=1, keepdims=True)
    skin = lambda p, h: np.column_stack([p[:, 0], ground_y(p[:, 0], p[:, 2]) + h, p[:, 2]])  # noqa: E731
    lip = flat_lip(a, 0.016)
    rows = [inn[-1], skin(inn[-1] - flat * 0.004, 0.0006), skin(out[-1] + flat * 0.009, 0.0006), skin(out[-1] + flat * 0.008, 0.0035), skin(out[-1] + flat * 0.0045, 0.008), lip + up[-3] * 0.002, lip]
    P.mesh(np.concatenate(rows), [(j * n + i, j * n + n + i, j * n + n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(rows) - 1) for i in range(n)], "seal", sharp=60)
    if level < 2:
        dense = np.linspace(0, TAU, 1441)[:-1]
        line = flat_lip(dense, 0.034)
        length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
        at = np.searchsorted(length, (np.arange(48) + 0.5) / 48 * length[-1])
        P.studs(line[at], flat_normal(np.full(48, 0.985), dense[at]), 0.0052, 0.0007, "screw-dark", 10)
        for w in (np.radians([90, -90, 0, 180, 52, -52, 128, -128])):
            q = np.linspace(0.62, 0.988, P.pick(24, 8))
            p, u = flat_radome_point(q, np.full(len(q), w)), flat_normal(q, np.full(len(q), w))
            t = np.gradient(p, axis=0)
            side = np.cross(u, t)
            side /= np.linalg.norm(side, axis=1, keepdims=True)
            keep = p[:, 1] > skin_y(p[:, 2]) + 0.018
            strip_band(P, p[keep] - u[keep] * 0.0002, side[keep], u[keep], "aluminium", 0.009, 0.0016)
    return P


def flat_lip(w, height):
    k = np.linspace(0.5, 1, 1200)
    K, W = np.meshgrid(k, w, indexing="ij")
    p = flat_radome_point(K, W)
    i = len(k) - 1 - np.argmax((p[..., 1] - skin_y(p[..., 2]) > height)[::-1], axis=0)
    return p[i, np.arange(len(w))]


def flat_plate(level):
    """Low frame for both housings, with its own tongues for the lugs."""
    import shapely
    from shapely import affinity

    P = Part("flat-plate", level)
    lo, hi = FLAT["plate"]
    outline = soften(shapely.Polygon([(0.865, -0.33), (0.865, 0.33), (0.10, 0.452), (-0.10, 0.452), (-0.70, 0.40), (-0.86, 0.33), (-1.105, 0.075), (-1.105, -0.075), (-0.86, -0.33), (-0.70, -0.40), (-0.10, -0.452), (0.10, -0.452)]), 0.03, 6)
    keep = [shapely.box(x - 0.028, -1, x + 0.028, 1) for x in (0.80, 0.411, 0.0, -0.411, -0.80)]
    keep += [shapely.box(-2, z - 0.026, 2, z + 0.026) for z in (-0.30, 0, 0.30)]
    keep += [rect(x - 0.06, z - 0.05, x + 0.06, z + 0.05, 0.01) for x, z in LUGS]
    windows = [rect(o["at"][0] - o["length"] / 2, o["at"][2] - o["width"] / 2, o["at"][0] + o["length"] / 2, o["at"][2] + o["width"] / 2, 0.02) for o in OPENINGS]
    holes = outline.buffer(-0.03).difference(shapely.union_all([*keep, *[q.buffer(0.024) for q in windows]]))
    holes = [soften(g, 0.014, 2) for g in getattr(holes, "geoms", [holes])]
    holes = [h for g in holes for h in getattr(g, "geoms", [g]) if h.area > 0.002]
    solid = outline.difference(shapely.union_all([*holes, *windows]))
    slots = []
    for x, z in LUGS:
        a, b = (0.0185, 0.018) if abs(x) < 0.01 else (0.018, 0.0185)
        slots.append(rect(x - a, z - b, x + a, z + b, 0.004))
    if level < 2:
        solid = solid.difference(shapely.union_all(slots))
    P.prism(solid, lo, hi, "primer", bevel=0.0008, on="hi")
    if level < 2:
        for h in [*holes, outline] if level == 0 else [outline]:
            if h is not outline:
                z = float(np.abs(np.asarray(h.exterior.coords)[:, 1]).max())
                P.curtain(h, shapely.union_all([s.buffer(0.004) for s in slots]), max(lo - 0.012, float(skin_y(z)) + 0.008), lo, "primer")
                continue
            ring = outline.difference(outline.buffer(-0.004)).difference(shapely.union_all([s.buffer(0.004) for s in slots]))
            P.prism(ring, lo - 0.006, lo, "primer")
    for x, z in LUGS:
        foot, bolt = lug_frame(x, z)
        across = abs(x) < 0.01
        axis, centre, mid = ("x", z, x) if across else ("z", x, z)
        tongue = shapely.union_all([disc(0, bolt, 0.0115, 6), shapely.Polygon([(-0.0115, bolt), (0.0115, bolt), (0.0185, hi - 0.0002), (-0.0185, hi - 0.0002)])]).intersection(shapely.box(-1, -1, 1, hi - 0.0002))
        P.prism(affinity.translate(tongue, centre, 0), mid - 0.0065, mid + 0.0065, "cast", axis, 0.0006)
        at, way = np.array([x, bolt, z]), (1, 0, 0) if across else (0, 0, 1)
        if level < 2:
            P.lathe([(0, -0.0225), (0.0085, -0.0225), (0.0085, -0.0156), (0.0046, -0.0156), (0.0046, 0.0156), (0.0085, 0.0156), (0.0085, 0.0216), (0, 0.0216)], "dark-steel", at, way, 12)
    if level == 0:
        rows = [(x + sx * (UNIT[0] / 2 - 0.010), hi, sz * 0.324) for x in UNITS.values() for sx in (-0.9, 0.0, 0.9) for sz in (-1, 1)]
        P.studs([q for q in rows if solid.contains(shapely.Point(q[0], q[2]).buffer(0.004))], (0, 1, 0), 0.0042, 0.003, "screw-dark", 10)
        pts = along(outline.buffer(-0.013).exterior, 0.11)
        P.studs([(x, hi, z) for x, z in pts if solid.contains(shapely.Point(x, z).buffer(0.005))], (0, 1, 0), 0.0032, 0.0004, "screw", 8, wall=False)
    return P


def housing(P, x):
    """Aluminium tray: walls, floor, ribs below for the air, sockets at the side."""
    import shapely

    lo, hi = FLAT["housing"]
    a, b = UNIT[0] / 2, UNIT[1] / 2
    rib = 0.0045  # the ribs on the long sides end at the published width
    outer = rect(x - a, -b + rib, x + a, b - rib, 0.018)
    inner = rect(x - a + 0.010, -b + 0.010, x + a - 0.010, b - 0.010, 0.010)
    P.prism(outer.difference(inner), lo, hi - 0.0045, "aluminium", bevel=0.0012)
    if P.level == 0:  # a strip between the housing and the plate
        P.prism(outer.buffer(-0.002).difference(outer.buffer(-0.0055)), FLAT["plate"][1], lo, "rubber")
    P.prism(inner.buffer(0.001), lo + 0.0060, lo + 0.0095, "aluminium")
    # A groove with a seal runs around the top of the wall.
    if P.level == 0:
        groove = rect(x - a + 0.0042, -b + 0.0062, x + a - 0.0042, b - 0.0062, 0.014)
        P.prism(groove.difference(groove.buffer(-0.0026)), hi - 0.0047, hi - 0.0040, "rubber")
    if P.level < 2:
        # Vertical ribs on the long sides.
        m = P.pick(36, 12)
        for s in (-1, 1):
            for k in range(m):
                q = x - a + 0.03 + k * (2 * a - 0.06) / (m - 1)
                P.rib((q, lo + 0.010, s * (b - rib)), (q, hi - 0.014, s * (b - rib)), (0, 0, s * rib), 0.0015)
        s = -1 if x > 0 else 1
        for q, r_, coax in SOCKETS["receive" if x > 0 else "transmit"]:
            at = (x + s * a, 0.056, q)
            P.lathe([(r_ * 1.25, 0), (r_ * 1.25, 0.002), (r_, 0.002), (r_, 0.006), (0, 0.006)], "brass" if coax else "cast", at, (s, 0, 0), 16)


def cover_sheet(P, x, finish="radome"):
    lo, hi = FLAT["cover"]
    a, b = UNIT[0] / 2, UNIT[1] / 2
    P.prism(rect(x - a, -b, x + a, b, 0.018), lo, lo + 0.0035, "aluminium", bevel=0.0007, on="hi")
    P.prism(rect(x - a + 0.014, -b + 0.014, x + a - 0.014, b - 0.014, 0.010), lo + 0.0035, hi, "film", bevel=0.0007, on="hi")
    if P.level == 0:
        ring = rect(x - a + 0.0072, -b + 0.0072, x + a - 0.0072, b - 0.0072, 0.012).exterior
        pts = along(ring, 0.062, 0.5)
        P.studs([(u, lo + 0.0035, v) for u, v in pts], (0, 1, 0), 0.0030, 0.0009, "screw", 8)
    del finish


def flat_housing(level):
    P = Part("flat-housing", level)
    housing(P, UNITS["receive"])
    return P


def flat_unit(level):
    """The second antenna stays closed."""
    P = Part("flat-unit", level)
    housing(P, UNITS["transmit"])
    cover_sheet(P, UNITS["transmit"])
    return P


def flat_cover(level):
    P = Part("flat-cover", level)
    cover_sheet(P, UNITS["receive"])
    return P


PITCH = 0.0125
COUNT = (56, 46)  # elements along and across; a chip serves four


def raster(step, count, x):
    u = x + (np.arange(count[0]) - (count[0] - 1) / 2) * step
    v = (np.arange(count[1]) - (count[1] - 1) / 2) * step
    U, V = np.meshgrid(u, v)
    return U.ravel(), V.ravel()


def sheet_of(P, ok, tile, group, place):
    """Covers the fields `ok` (across × along) with a picture that shows `group` × `group` of them."""
    u0, v0, w, h = TILES[tile]
    corners, uv = [], []
    top, left = int(np.argmax(ok.mean(1) > 0.5)), int(np.argmax(ok.mean(0) > 0.5))  # start where the field is whole
    for j in range(top - group if top else 0, ok.shape[0], group):
        for i in range(left - group if left else 0, ok.shape[1], group):
            i0, j0 = max(i, 0), max(j, 0)
            part = ok[j0 : j + group, i0 : i + group]
            if not part.any():
                continue
            whole = [(i0, j0, part.shape[1], part.shape[0])] if part.all() else [(i0 + b, j0 + a, 1, 1) for a, b in np.argwhere(part)]
            for a, b, n, m in whole:
                corners.append([place(q, t) for q, t in ((a, b), (a + n, b), (a + n, b + m), (a, b + m))])
                s0, t0 = ((a - i) % group) / group, ((b - j) % group) / group
                s1, t1 = s0 + n / group, t0 + m / group
                uv += [(u0 + w * q, 2048 - v0 - h * (1 - t)) for q, t in ((s0, t0), (s1, t0), (s1, t1), (s0, t1))]
    P.mesh(np.array(corners, float).reshape(-1, 3), np.arange(len(uv)).reshape(-1, 4), "detail", np.array(uv) / 2048)


def tiles_on(P, y, step, count, x, tile, group):
    sheet_of(P, np.ones(count[::-1], bool), tile, group, lambda i, j: (x + (i - count[0] / 2) * step, y, -(j - count[1] / 2) * step))


def flat_elements(level):
    """Board with thousands of small metal squares, on a spacer."""
    import shapely

    P = Part("flat-elements", level)
    x, (lo, hi) = UNITS["receive"], FLAT["elements"]
    a, b = UNIT[0] / 2 - 0.012, UNIT[1] / 2 - 0.012
    outer = rect(x - a, -b, x + a, b, 0.006)
    P.prism(outer, hi - 0.0024, hi - 0.0016, "laminate-edge")
    P.prism(rect(x - a + 0.001, -b + 0.001, x + a - 0.001, b - 0.001, 0.006), lo + 0.0012, hi - 0.0024, "core")
    P.prism(outer, lo, lo + 0.0012, "laminate-edge")
    w, d = COUNT[0] * PITCH / 2, COUNT[1] * PITCH / 2
    P.prism(outer.difference(shapely.box(x - w, -d, x + w, d)), hi - 0.0016, hi, "laminate")
    P.prism(shapely.box(x - w, -d, x + w, d), hi - 0.0016, hi - 0.0001, "laminate")
    tiles_on(P, hi, PITCH, COUNT, x, "patch", 4)
    if level == 0:
        P.studs([(x + i * (a - 0.008), hi, j * (b - 0.008)) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j], (0, 1, 0), 0.0030, 0.0012, "screw", 8)
    return P


def flat_board(level):
    """Board with one chip for every four elements."""
    import shapely

    P = Part("flat-board", level)
    x, (lo, hi) = UNITS["receive"], FLAT["board"]
    a, b = UNIT[0] / 2 - 0.012, UNIT[1] / 2 - 0.012
    outer = rect(x - a, -b, x + a, b, 0.006)
    count, step = (COUNT[0] // 2, COUNT[1] // 2), 2 * PITCH
    w, d = count[0] * PITCH, count[1] * PITCH
    P.prism(outer, lo, hi - 0.0001, "structure")
    board = outer.difference(shapely.box(x - w, -d, x + w, d))
    edge(P, board, hi)
    tiles_on(P, hi, step, count, x, "chips", 2)
    if level == 0:
        U, V = raster(step, count, x)
        h = 0.0026
        way = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)])
        ring = lambda y, r_: np.stack([np.stack([U + i * r_, np.full(len(U), y), V - j * r_], -1) for i, j in way], 1)  # noqa: E731
        body = np.concatenate([ring(hi + 0.0012, h - 0.0001), ring(hi, h)], 1)
        up = np.array([(i * 0.3, 0.9, -j * 0.3) for i, j in way] + [(i * 0.7, 0.2, -j * 0.7) for i, j in way])
        at = 8 * np.arange(len(U))[:, None, None]
        faces = at + np.array([(0, 1, 2, 3), *[(4 + k, 4 + (k + 1) % 4, (k + 1) % 4, k) for k in range(4)]])
        P.mesh(body.reshape(-1, 3), faces.reshape(-1, 4), "plastic", None, np.tile(up / np.linalg.norm(up, axis=1, keepdims=True), (len(U), 1)))
    if level == 0:
        # Sockets at the rear edge, and the larger parts of the power supply beside them.
        for q, size in ((-0.2, 0.05), (-0.1, 0.03), (0.2, 0.04)):
            P.box((x - a + 0.002, hi, q - size / 2), (x - a + 0.009, hi + 0.0035, q + size / 2), "film", 0.0004)
        P.studs([(x + i * (a - 0.006), hi, j * (b - 0.006)) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j], (0, 1, 0), 0.0030, 0.0012, "screw", 8)
    return P


def edge(P, poly, y):
    """Rim of the board: green, without parts."""
    pts, tris, _ = plan(poly, 0.2)
    u0, v0, w, h = TILES["chips"]
    spot = (np.array([u0 + 40, 2048 - v0 - 100]) / 2048).astype(float)
    P.mesh(np.column_stack([pts[:, 0], np.full(len(pts), y - 0.00005), pts[:, 1]]), tris[:, ::-1], "detail", np.tile(spot, (len(tris) * 3, 1)))


def flat_cooling(level):
    """Plate that takes the heat of the chips to the housing, with a pad below each group of them."""
    P = Part("flat-cooling", level)
    x, (lo, hi) = UNITS["receive"], FLAT["cooling"]
    a, b = UNIT[0] / 2 - 0.012, UNIT[1] / 2 - 0.012
    outer = rect(x - a, -b, x + a, b, 0.006)
    P.prism(outer, lo, hi - 0.0006, "aluminium", bevel=0.0005, on="hi")
    tiles_on(P, hi - 0.0002, 2 * PITCH, (COUNT[0] // 2, COUNT[1] // 2), x, "pads", 2)
    if level == 0:
        P.studs([(x + i * (a - 0.006), hi - 0.0006, j * (b - 0.006)) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j], (0, 1, 0), 0.0030, 0.0010, "screw", 8)
    return P


def flat_cables(level):
    """From the sockets of the housings between them to the plugs in the skin."""
    P = Part("flat-cables", level)
    half = UNIT[0] / 2
    for key, unit, r_, lane, line, up in (
        ("transmit", "transmit", 0.0045, -0.001, 0.345, 0.062),
        ("receive", "receive", 0.0045, 0.0055, 0.3225, 0.060),
        ("power", "transmit", 0.0050, -0.002, -0.350, 0.064),
        ("control", "receive", 0.0055, 0.0035, -0.3245, 0.062),
    ):
        coax = key in ("transmit", "receive")
        finish = "white-cable" if coax else "black-cable"
        side = 1 if unit == "transmit" else -1
        z, width, _ = next(q for q in SOCKETS[unit] if q[2] == coax)
        x0 = UNITS[unit] + side * half
        px, pz = PLUGS[key]
        low = FLAT["plate"][1] + 0.0035 + r_
        tip = float(skin_y(pz)) + DOUBLER + 0.0046 + 0.0175 + 0.022
        s = np.sign(z)
        points = [(x0 + side * 0.016, 0.056, z), (lane, 0.056, z + s * 0.004), (lane, 0.050, z + s * 0.05), (lane - 0.01, low, line)]
        points += [(px + 0.10, low, line), (px + 0.045, up, pz), (px, up, pz), (px, tip, pz)]
        P.tube(points, r_, finish, 8, 0.026, 5)
        if level == 2:
            continue
        P.lathe([(0, 0.0065), (width * 1.12, 0.0065), (width * 1.12, 0.0145), (r_ * 1.3, 0.0165), (r_, 0.021)], "brass" if coax else "cast", (x0, 0.056, z), (side, 0, 0), 16)
        round_ = {"transmit": 0.0095, "receive": 0.0095, "power": 0.0150, "control": 0.0165}[key]
        foot = np.array([px, float(skin_y(pz)) + DOUBLER + 0.0046 + 0.0175, pz])
        g = round_ * 1.12
        P.lathe([(0, 0), (g, 0), (g, 0.002), (g * 0.96, 0.0025), (g, 0.003), (g, 0.010), (round_ * 0.9, 0.0115), (r_ * 1.5, 0.014), (r_ * 1.45, 0.020), (r_, 0.023)], "brass" if coax else "cast", foot, sides=16)
    return P


# ── The antenna of the belly ───────────────────────────────────────────────────
def belly_antenna(level):
    """Blade for networks on the ground. Its foot lies on y = 0, it hangs down."""
    P = Part("belly-antenna", level)
    length, width, height = 0.383, 0.115, 0.198
    drop = lambda z: HALF - np.sqrt(HALF**2 - np.asarray(z) ** 2)  # noqa: E731  the belly curves away upwards

    def oval(half, wide, n, power=2.0, ahead=0.0):
        a = np.arange(n) * TAU / n
        e = 2 / power
        c, s = np.cos(a), np.sin(a)
        return np.column_stack([np.sign(c) * np.abs(c) ** e * half + ahead, np.sign(s) * np.abs(s) ** e * wide])

    n = P.pick(96, 48, 24)
    rings = []
    foot = 0.011
    # Foot: a long oval with pointed ends and a soft edge.
    for y, g in ((0.001, 0.0), (-foot * 0.45, 0.0), (-foot * 0.8, 0.0012), (-foot, 0.0042)):
        q = oval(length / 2 - g, width / 2 - g, n, 1.75)
        rings.append(np.column_stack([q[:, 0], y + drop(q[:, 1]), q[:, 1]]))
    # Blade: round in front and behind, 46 mm thick, a little swept, with a round tip.
    half, thick = 0.134, 0.0235
    sweep = lambda h: -0.022 * (h / height) ** 1.15  # noqa: E731
    base = foot
    for h, g in ((base, 0.011), (base + 0.0022, 0.006), (base + 0.006, 0.0022), (base + 0.012, 0.0)):
        q = oval(half + g, thick + g, n, 2.45, 0.004 + sweep(h))
        rings.append(np.column_stack([q[:, 0], np.full(n, -h), q[:, 1]]))
    tip = 0.024
    for h in P.pick(np.linspace(0.05, height - tip, 5), [height - tip], [height - tip]):
        q = oval(half - 0.02 * h / height, thick - 0.002 * h / height, n, 2.45, 0.004 + sweep(h))
        rings.append(np.column_stack([q[:, 0], np.full(n, -h), q[:, 1]]))
    for t in np.radians(P.pick([12, 25, 38, 51, 63, 74, 83], [25, 50, 72], [45])):
        h = height - tip + tip * np.sin(t)
        g = tip * (1 - np.cos(t))
        q = oval(half - 0.02 * h / height - g * 1.15, max(thick - 0.002 * h / height - g * 0.97, 0.0004), n, 2.45, 0.004 + sweep(h))
        rings.append(np.column_stack([q[:, 0], np.full(n, -h), q[:, 1]]))
    v = np.concatenate(rings)
    m = len(rings)
    f_ = [(i * n + (j + 1) % n, i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n) for i in range(m - 1) for j in range(n)]
    f_.append(tuple((m - 1) * n + j for j in range(n))[::-1])
    P.mesh(v, [q[::-1] for q in f_], "radome", sharp=70)
    # Seal between foot and skin, and the screws.
    if level < 2:
        q = oval(length / 2 + 0.0015, width / 2 + 0.0015, n, 1.75)
        r_ = oval(length / 2 - 0.001, width / 2 - 0.001, n, 1.75)
        a = np.column_stack([q[:, 0], 0.0008 + drop(q[:, 1]), q[:, 1]])
        b = np.column_stack([r_[:, 0], -0.0022 + drop(r_[:, 1]), r_[:, 1]])
        P.mesh(np.concatenate([a, b]), [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], "seal")
        spots = [(sx * x, sz * z) for x, z in ((0.164, 0.0), (0.121, 0.0295), (0.045, 0.0430)) for sx in (-1, 1) for sz in ((-1, 1) if z else (1,))]
        P.studs([(x, -foot + drop(z), z) for x, z in spots], (0, -1, 0), 0.0060, 0.0005, "screw-dark", 12)
    return P


# ── Assembly ───────────────────────────────────────────────────────────────────
STEERED = [fuselage_skin, fuselage_frames, mounting_fittings, adapter_plate, antenna_cables, antenna_base, turning_frame, antenna_panel, radome, radome_section]
FLATS = [flat_plate, flat_cables, flat_housing, flat_unit, flat_cooling, flat_board, flat_elements, flat_cover, flat_radome]
MATERIALS = {}


# Parts without corners where light would get lost: baked shade would add size and nothing to see.
EVEN = {"radome", "radome-section", "flat-radome", "flat-board", "flat-elements", "flat-cover", "flat-cooling", "belly-antenna", "antenna-cables", "flat-cables"}


def colour(ob, samples):
    """Finish times the shade that a part throws on itself, as vertex colours."""
    import travel as t

    me = ob.data
    n = len(me.loops)
    light = np.ones(n, np.float32)
    if samples:
        t.shade([ob], 0.14, 0.82, samples)
        c = np.empty(n * 4, np.float32)
        me.color_attributes["shade"].data.foreach_get("color", c)
        light = c.reshape(-1, 4)[:, 0]
        me.color_attributes.remove(me.color_attributes["shade"])
    index = np.empty(n, np.int32)
    me.loops.foreach_get("vertex_index", index)
    paint = np.empty(len(me.vertices) * 3, np.float32)
    me.attributes["paint"].data.foreach_get("vector", paint)
    paint = paint.reshape(-1, 3)[index]
    me.attributes.remove(me.attributes["paint"])
    layer = me.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
    # One shade per vertex and few steps, so that corners of one point stay one point in the file.
    total = np.bincount(index, light, len(me.vertices)) / np.maximum(np.bincount(index, minlength=len(me.vertices)), 1)
    # A large face has vertices only at its border. Their shade would darken all of it, so it counts for less there.
    area = np.empty(len(me.polygons), np.float32)
    me.polygons.foreach_get("area", area)
    sizes = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get("loop_total", sizes)
    wide = np.zeros(len(me.vertices))
    np.maximum.at(wide, index, np.repeat(np.sqrt(area), sizes))
    total = 1 - (1 - total) * np.clip(0.06 / np.maximum(wide, 1e-6), 0, 1)
    light = (np.round(total * 10) / 10)[index].astype(np.float32)
    # Painted shells have few vertices: shade would lie on them as stains. They get their shadows in the viewer.
    slot = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get("material_index", slot)
    light[np.repeat(np.array([m.name.endswith("gloss") for m in me.materials])[slot], sizes)] = 1
    layer.data.foreach_set("color", np.column_stack([paint * light[:, None], np.ones(n)]).astype(np.float32).ravel())
    me.color_attributes.active_color = layer
    me.color_attributes.render_color_index = me.color_attributes.find(layer.name)  # this one is exported


def settle(path):
    """Sets what Blender does not write: factors of the finishes and the repeat of their grain."""
    import struct

    raw = path.read_bytes()
    size = struct.unpack("<I", raw[12:16])[0]
    doc = json.loads(raw[20 : 20 + size])
    for m in doc["materials"]:
        kind = m["name"].removeprefix("antennas-")
        pbr = m["pbrMetallicRoughness"]
        pbr["roughnessFactor"], pbr["metallicFactor"] = ROUGH[kind]
        if kind != "detail":
            for t in (pbr["baseColorTexture"], pbr["metallicRoughnessTexture"], m["normalTexture"]):
                t["extensions"] = {"KHR_texture_transform": {"scale": [REPEAT, REPEAT]}}
            m["normalTexture"]["scale"] = {"gloss": 0.35, "matte": 0.9, "metal": 0.8}[kind]
    doc["extensionsUsed"] = sorted({*doc.get("extensionsUsed", []), "KHR_texture_transform"})
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    rest = bytearray(raw[20 + size :])
    # The lighter versions show no grain, so their plain parts need no texture coordinates.
    for node in doc["nodes"]:
        if "mesh" in node and node["name"].endswith(("-mid", "-low")):
            for p in doc["meshes"][node["mesh"]]["primitives"]:
                if not doc["materials"][p["material"]]["name"].endswith("detail"):
                    p["attributes"].pop("TEXCOORD_0", None)
    # Normals in steps of two degrees, except on the glossy shells. They pack better and nobody sees the difference.
    for mesh in doc["meshes"]:
        for p in mesh["primitives"]:
            kind = doc["materials"][p["material"]]["name"].removeprefix("antennas-")
            if kind == "gloss":
                continue
            a = doc["accessors"][p["attributes"]["NORMAL"]]
            at = 8 + doc["bufferViews"][a["bufferView"]].get("byteOffset", 0) + a.get("byteOffset", 0)
            n = np.frombuffer(rest, np.float32, a["count"] * 3, at).reshape(-1, 3)
            n = np.round(n * 32) / 32
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
            rest[at : at + n.nbytes] = n.astype(np.float32).tobytes()
    path.write_bytes(raw[:8] + struct.pack("<I", 12 + 8 + len(text) + len(rest)) + struct.pack("<I", len(text)) + raw[16:20] + text + rest)


def main():
    import bpy

    import forge as f
    import travel as t

    layout()
    f.reset()
    MATERIALS.update(materials())
    only = next((a.split("=")[1].split(",") for a in sys.argv if a.startswith("--only=")), None)
    levels = [0] if "--full-only" in sys.argv else [int(q) for q in next((a.split("=")[1] for a in sys.argv if a.startswith("--levels=")), "0,1,2").split(",")]
    samples = 0 if "--draft" in sys.argv else 64
    out, table = [], {}
    for level in levels:
        for make in [*STEERED, *FLATS, belly_antenna]:
            name = make.__name__.replace("_", "-")
            if only and name not in only:
                continue
            part = make(level)
            if not part.pieces:
                continue
            ob = part.finish()
            for other in bpy.context.scene.objects:
                other.hide_render = other is not ob
            colour(ob, 0 if name in EVEN else (samples, samples // 2, 0)[level])
            table[ob.name] = sum(len(p.vertices) - 2 for p in ob.data.polygons)
            out.append(ob)
            print(f"{ob.name:28}{table[ob.name]:8d}", flush=True)
    for o in bpy.context.scene.objects:
        o.hide_render = False
    if "--weigh" in sys.argv:
        return
    path = f.WORK / ("antennas.glb" if not only else "antennas-part.glb")
    t.export(path.stem, out)
    settle(path)
    for suffix in ("", "-mid", "-low"):
        own = {k: v for k, v in table.items() if (k.endswith(suffix) if suffix else not k.endswith(("-mid", "-low")))}
        flats = sum(v for k, v in own.items() if k.startswith("flat"))
        print(f"{suffix or 'full':6} all {sum(own.values())}, flat antenna {flats}")


if __name__ == "__main__":
    layout() if "--layout" in sys.argv else main()
