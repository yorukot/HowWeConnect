"""Models the container ship of "Beyond the reach of cables": invented, 334 × 42.8 m.

Sizes: data/raw/remote/ships.json. Method, sources and simplifications:
research/part-06/modelling-ship.md. Coordinates in this file are those of the layout
(x to the bow, y up, z to starboard, metres, origin amidships at the waterline).

Parts, each with up to three levels (`name`, `name-mid`, `name-low`):
  hull, foredeck, aftdeck, deckhouse, funnel, compass-deck, cargo-core    stay where they are
  terminal-post, dome, dish-azimuth, dish-level, dish-elevation, terminal-flat, radar-x, radar-s
                                        modelled around their pivots, see `parts` of the layout
  everything in `places`                modelled once, drawn at the places of the layout

Run:  .work/with-blender.sh .venv/bin/python scripts/assets/build_ship.py && node scripts/assets/optimize.mjs ship
      .venv/bin/python scripts/assets/build_ship.py --layout    writes only src/lib/remote/layout/ship.json
"""

import json
import pathlib
import subprocess
import sys
from collections import defaultdict
from contextlib import contextmanager

import numpy as np
from scipy.interpolate import PchipInterpolator

sys.path.insert(0, str(pathlib.Path(__file__).parent))
ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/remote/layout/ship.json"


def r(v, n=3):
    return (np.round(np.asarray(v, float), n) + 0.0).tolist()


# ── Plan of the ship ───────────────────────────────────────────────────────────
STERN, BOW = -167.0, 167.0
HALF = 21.4
KEEL, DECK, FORE, RAIL = -13.0, 11.6, 15.0, 16.3  # keel, main deck, forecastle, top of its bulwark
BREAK = 142.0  # where the forecastle begins
BASE = 13.6  # underside of the lowest containers
BAY = 14.2
AFT_BAYS = [-158.0 + BAY * (k + 0.5) for k in range(4)]
FORE_BAYS = [-71.0 + BAY * (k + 0.5) for k in range(15)]
COAMING = 18.9  # inner side of the passage along the deck
HOUSE = {"x": (-86.0, -71.6), "z": 15.0}
STOREY = 2.88
FLOORS = [DECK + STOREY * k for k in range(11)]  # the last one is the floor of the bridge
BRIDGE = FLOORS[-1]
ROOF = 43.4
WHEEL = {"x": (-83.0, -71.5), "z": 13.6}  # wheelhouse and its roof
CASING = {"x": (-100.4, -88.0), "z": 7.5, "top": 37.0}
FUNNEL_TOP = 46.0

# Our own lines, drawn for this model from the main dimensions (length, beam, depth, draught) and
# common practice: flat sides amidships, long fine entrance with flare above it, run that rises to a
# transom. No hull of anybody was measured or copied. .work/part-06/ship/lines.py checks the
# block coefficient; how they were made: research/part-06/modelling-ship.md.
# Half breadths behind the stem: at the waterline (fine) and at the deck (full). Distance in metres.
_fine = PchipInterpolator([0, 2, 6, 14, 28, 46, 66, 88, 112, 138, 162, 330], [0.3, 0.9, 2.1, 4.4, 8.0, 12.1, 15.8, 18.7, 20.5, 21.25, 21.4, 21.4])
_full = PchipInterpolator([0, 0.5, 1.6, 3.6, 7, 12, 18, 25, 33, 41, 51, 61, 71, 83, 330], [0.0, 1.5, 3.0, 4.9, 7.3, 9.9, 12.3, 14.6, 16.8, 18.5, 20.0, 20.9, 21.3, 21.4, 21.4])
_aft = PchipInterpolator([-167, -162, -150, -125, -100], [20.1, 20.7, 21.2, 21.4, 21.4])  # at the deck
_bottom = PchipInterpolator([-167, -163.6, -158, -152, -146, -138, -128, -117, -100], [1.0, 0.0, -1.9, -4.2, -6.7, -9.7, -12.1, -13, -13])
_flat = PchipInterpolator([-167, -158, -146, -130, -110, -85, -60, -30, 0, 30, 60, 90, 120, 145, 170], [5.5, 5.0, 3.5, 2.5, 4.5, 10, 15, 18, 18.8, 16.5, 11.5, 6.2, 2.4, 0.5, 0.3])  # half width of the flat bottom
_turn = PchipInterpolator([-167, -158, -146, -130, -110, -85, -60, -30, 0, 30, 60, 90, 120, 170], [7.2, 9.2, 13.5, 17, 16.4, 13.4, 9, 4.4, 2.6, 4.2, 7.5, 10.5, 12.5, 13])  # height in which it turns upright
_round = PchipInterpolator([-167, -158, -140, -110, -60, -10, 20, 70, 125, 170], [2, 1.75, 1.2, 1.15, 1.6, 2, 1.9, 1.25, 1.1, 1.1])  # 2: round bilge, 1: hollow V
FOOT = ([-13, -11.5, -9, -5, -2, 0], [138, 146, 152, 157, 159.6, 160.4])


def stem(y):
    """x of the stem, without the bulb."""
    y = np.asarray(y, float)
    return np.where(y >= 0, 160.4 + 6.6 * np.clip(y / RAIL, 0, 1) ** 0.85, np.interp(y, *FOOT))


def half(x, y):
    """Half breadth of the hull. Aft the sections are round and rise out of the water, forward
    a fine waterline opens into a wide deck: the flare that throws the sea aside."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    behind = np.clip(stem(y) - x, 0, 330)
    flare = np.clip(y / 13.0, 0, 1) ** 1.75
    widest = np.where(x < -60, _aft(np.clip(x, -167, -100)), _fine(behind) * (1 - flare) + _full(behind) * flare)
    low = np.where(x < -60, _bottom(np.clip(x, -167, -100)), KEEL)
    s = np.clip((y - low) / _turn(x), 0, 1)
    flat = np.minimum(_flat(x), widest)
    e = _round(x)
    return flat + (widest - flat) * (1 - (1 - s) ** e) ** (0.5 + 0.36 * (2 - e))


def waterline():
    """Starboard half of the outline at the waterline, from the stern to the bow."""
    x = [-163.6, -163, -161, -158, -154, -148, -140, -130, -118, -105, -88, -60, 30, 48, 68, 88, 106, 122, 136, 147, 154, 158.4, 160.4]
    return [[a, float(half(a, 0.0))] for a in x]


# ── Cargo ──────────────────────────────────────────────────────────────────────
LONG, SHORT, WIDE, LOWER, HIGHER = 12.192, 6.058, 2.438, 2.591, 2.896
SEAT = 0.02  # twist locks between two containers
# Painted steel after some years at sea, as sRGB. No blue: that is the colour of the signal.
COLOURS = {
    "oxide": "#7d4a3d",
    "brown": "#6d5044",
    "maroon": "#643b3c",
    "grey": "#8b8e8c",
    "pale": "#b3b3ac",
    "white": "#d8d7cf",
    "green": "#48604f",
    "sage": "#77867b",
    "ochre": "#a2834f",
    "slate": "#555f66",
    "steel": "#7c878c",
    "orange": "#a5654a",
}
KINDS = {
    # name: (length, height)
    "container-40": (LONG, LOWER),
    "container-40-high": (LONG, HIGHER),
    "container-40-cooled": (LONG, HIGHER),
    "container-20": (SHORT, LOWER),
}


def rows_of(x):
    """Rows of containers across the deck at a bay."""
    return {0: 11, 1: 13, 2: 15}.get(len(FORE_BAYS) - 1 - FORE_BAYS.index(x), 17) if x in FORE_BAYS else 17


def across(n, q):
    """z of a row. The rows over one panel of the hatch stand close, with a gap between the panels."""
    z = (q - (n - 1) / 2) * 2.465
    return z + (0.4 * np.sign(z) if abs(z) > 2.465 * 2.6 else 0)


def cargo():
    """Every container on deck: kind, place, turn, colour, and how much of it can be seen.

    What lies together was loaded together: colours and kinds come in blocks, with some
    strays. Heights follow the line of sight from the bridge (ships.json) and are uneven.
    """
    rng = np.random.default_rng(38)
    names = list(COLOURS)
    # Three owners share the ship; each has its usual colours.
    owners = [
        {"oxide": 5, "brown": 3, "maroon": 2, "pale": 0.6, "grey": 0.6},
        {"grey": 4, "pale": 2.5, "steel": 2.5, "white": 0.7, "oxide": 0.8},
        {"green": 3, "sage": 2.5, "ochre": 1.1, "orange": 1.1, "brown": 1.2, "slate": 1.4},
    ]
    strays = {"oxide": 3, "brown": 2, "grey": 2, "pale": 1.5, "slate": 1.6, "steel": 1, "green": 1, "ochre": 0.6, "maroon": 1.2, "orange": 0.8, "white": 0.8, "sage": 0.6}

    def pick(weights):
        keys = list(weights)
        w = np.array([weights[k] for k in keys], float)
        return keys[rng.choice(len(keys), p=w / w.sum())]

    bays = AFT_BAYS + FORE_BAYS
    most = {}
    for i, x in enumerate(AFT_BAYS):
        most[x] = (5, 6, 7, 6)[i]
    for i, x in enumerate(FORE_BAYS[::-1]):
        most[x] = 5 if i < 2 else 6 if i < 5 else 7
    sparse = {FORE_BAYS[8]: (9, 17, 3), FORE_BAYS[4]: (0, 6, 4), AFT_BAYS[0]: (11, 17, 3), FORE_BAYS[12]: (0, 4, 3)}
    out = []
    for b, x in enumerate(bays):
        n = rows_of(x)
        tiers = np.full(n, most[x])
        # Blocks of rows that are one or two lower; the outermost row is lower more often.
        k = 0
        while k < n:
            width = int(rng.integers(3, 8))
            tiers[k : k + width] -= int(rng.choice([0, 0, 0, 1, 1, 2], p=[0.25, 0.25, 0.2, 0.15, 0.09, 0.06]))
            k += width
        for edge in (0, n - 1):
            if rng.random() < 0.34:
                tiers[edge] -= int(rng.integers(1, 3))
        if x in sparse:
            a, c, top = sparse[x]
            tiers[a:c] = np.minimum(tiers[a:c], top)
        tiers = np.clip(tiers, 1, most[x])
        owner = owners[int(rng.choice(3, p=[0.42, 0.33, 0.25]))]
        second = owners[int(rng.choice(3))]
        split = int(rng.integers(3, 14))
        cooled = x in (FORE_BAYS[0], FORE_BAYS[1], AFT_BAYS[3], FORE_BAYS[6])
        turn = int(rng.random() < 0.8) * 180
        for q in range(n):
            z = across(n, q)
            y = BASE
            mine = owner if q < split else second
            short = rng.random() < (0.2 if n == 17 else 0.1)
            for tier in range(int(tiers[q])):
                if cooled and tier < 2 and rng.random() < 0.55:
                    kind = "container-40-cooled"
                elif short and tier < 2:
                    kind = "container-20"
                else:
                    kind = "container-40-high" if rng.random() < 0.68 else "container-40"
                length, height = KINDS[kind]
                for shift in (-(SHORT + 0.038) / 2 - 0.019, (SHORT + 0.038) / 2 + 0.019) if kind == "container-20" else (0.0,):
                    colour = "white" if kind.endswith("cooled") else pick(mine if rng.random() < 0.6 else strays)
                    away = turn if rng.random() < 0.9 else 180 - turn
                    out.append({"kind": kind, "bay": b, "row": q, "tier": tier, "x": x + shift, "y": y, "z": z, "turn": away, "colour": names.index(colour), "top": y + height, "length": length})
                y += height + SEAT
    # What can be seen: a lid where nothing stands on it, a side where the neighbour is lower.
    tops = defaultdict(lambda: -1.0)
    for c in out:
        tops[c["bay"], c["row"]] = max(tops[c["bay"], c["row"]], c["top"])
    ends = {0, len(bays) - 1}  # the first and the last bay, whose end faces stand in the open
    for c in out:
        b, q = c["bay"], c["row"]
        beside = min(tops[b, q - 1] if q > 0 else -1, tops[b, q + 1] if q < rows_of(bays[b]) - 1 else -1)
        lid = c["top"] >= tops[b, q] - 0.01
        side = beside < c["top"] - 0.35
        c["seen"] = "side" if side or b in ends else "lid" if lid else "end"
    return out


CARGO = cargo()


def daylight():
    """Light on the visible containers, 0 to 1: how much sky the stacks around them leave free."""
    bays = AFT_BAYS + FORE_BAYS
    cell = 0.5
    high = np.zeros((int(334 / cell), int(46 / cell)))
    at = lambda x, z: (np.clip(((np.asarray(x) - STERN) / cell).astype(int), 0, high.shape[0] - 1), np.clip(((np.asarray(z) + 23) / cell).astype(int), 0, high.shape[1] - 1))  # noqa: E731
    for c in CARGO:
        (i0, i1), (j0, j1) = at(np.array([-c["length"] / 2, c["length"] / 2]) + c["x"], np.array([-1.2, 1.2]) + c["z"])
        high[i0 : i1 + 1, j0 : j1 + 1] = np.maximum(high[i0 : i1 + 1, j0 : j1 + 1], c["top"])
    a = np.radians(np.arange(0, 360, 15))[:, None]
    d = np.arange(1.0, 40, 0.75)[None]

    def sky(x, y, z):
        h = high[at(x + d * np.cos(a), z + d * np.sin(a))]
        return float(np.mean(1 - np.sin(np.arctan2(np.maximum(0, h - y), d)).max(1)))

    for c in CARGO:
        n = rows_of(bays[c["bay"]])
        lid = sky(c["x"], c["top"] + 0.05, c["z"])
        outside = c["row"] in (0, n - 1)
        side = 1.0 if outside else max(sky(c["x"], c["top"] - 1.3, c["z"] + s * 1.9) for s in (-1, 1)) * 1.6
        c["light"] = round(0.4 + 0.6 * min(1.0, lid if c["seen"] == "lid" else max(side, 0.6 * lid)), 2)


def places():
    """x, y, z, turn and colour of what is modelled once. Containers stand on their origin."""
    out = defaultdict(list)
    daylight()
    for c in CARGO:
        if c["seen"] == "end":
            continue
        name = c["kind"] + ("-inner" if c["seen"] == "lid" and not c["kind"].endswith("cooled") else "")
        out[name].append([*r([c["x"], c["y"], c["z"]]), c["turn"], c["colour"], c["light"]])
    gaps = [a + BAY / 2 for a in AFT_BAYS[:-1]] + [a + BAY / 2 for a in FORE_BAYS[:-1]]
    for x in gaps:
        n = min(rows_of(min(AFT_BAYS + FORE_BAYS, key=lambda b: abs(b - s * 7.1 - x))) for s in (-1, 1))
        out[f"lashing-bridge{'' if n == 17 else f'-{n}'}"].append([*r([x, DECK, 0]), 0])
    for x in AFT_BAYS + FORE_BAYS:
        n = rows_of(x)
        for s in (-1, 0, 1):
            if n == 17:
                out["hatch-cover"].append([*r([x, BASE, s * 12.72]), 0])
        for side in (-1, 1):
            if x < 110:
                out["deck-side"].append([*r([x, DECK, side * HALF]), 0 if side > 0 else 180])
    for side in (-1, 1):
        out["lifeboat"].append([*r([-79.4, FLOORS[2], side * 17.9]), 0 if side > 0 else 180])
    return {k: out[k] for k in sorted(out)}


# ── What stands on the wheelhouse ──────────────────────────────────────────────
MAST_AT = (-79.6, ROOF, 0.0)
MAST_TOP = 54.0
POST = 2.5  # height of the post below the antenna
TERMINAL = np.array([-80.0, ROOF + POST, 9.0])  # middle of the flange on which the dome stands
DOME = {"height": 1.458, "diameter": 1.379, "flange": 0.11}
AXIS = 0.80  # height of the crossing of the three axes above the flange
FLAT = np.array([-76.4, ROOF + 1.62, 12.95])  # middle of the mounting of the flat panel
RADAR_X = np.array([MAST_AT[0] + 1.75, 50.35, 0.0])
RADAR_S = np.array([MAST_AT[0] + 2.55, 47.55, 0.0])

BRIDGE_RACK = np.array([-82.2, BRIDGE + 1.5, 5.6])
ROOM = {"x": (-82.4, -74.0), "y": (FLOORS[8], FLOORS[8] + 2.45), "z": (7.6, 14.75)}
POINT = np.array([-78.4, FLOORS[8] + 2.4, 11.6])  # access point below the ceiling


def layout():
    foot = TERMINAL + [0, 0.02, 0]
    roof = ROOF + 0.07
    cable = {
        "terminalToBridge": [
            foot + [0, AXIS - 0.25, 0],
            foot,
            [TERMINAL[0], roof, 9.0],
            [-81.6, roof, 9.0],
            [-81.6, roof, 5.6],
            [-81.6, BRIDGE + 2.62, 5.6],
            [BRIDGE_RACK[0], BRIDGE + 2.62, 5.6],
            BRIDGE_RACK,
        ],
        "bridgeToRoom": [
            BRIDGE_RACK,
            [BRIDGE_RACK[0], BRIDGE + 0.1, 5.6],
            [BRIDGE_RACK[0], FLOORS[8] + 2.62, 5.6],
            [BRIDGE_RACK[0], FLOORS[8] + 2.62, POINT[2]],
            [POINT[0], FLOORS[8] + 2.62, POINT[2]],
            POINT,
        ],
        "flatToBridge": [
            FLAT,
            [FLAT[0], roof, FLAT[2]],
            [FLAT[0], roof, 12.4],
            [-81.6, roof, 12.4],
            [-81.6, roof, 5.6],
            [-81.6, BRIDGE + 2.62, 5.6],
            [BRIDGE_RACK[0], BRIDGE + 2.62, 5.6],
            BRIDGE_RACK,
        ],
        "diameter": 0.012,
        "bend": 0.12,
        "rule": "Lines of points as in the layouts of src/lib/travel, corners rounded by `bend`. Inside the house nothing is modelled: there the line is only a course. On the roof it lies in a tray that is modelled.",
    }
    data = {
        "about": "Invented container ship. Written by scripts/assets/build_ship.py --layout; do not edit by hand. Sizes: data/raw/remote/ships.json.",
        "frame": {
            "axes": "x to the bow, y up, z to starboard, metres",
            "origin": "amidships at the waterline",
            "turn": "Degrees about y as in Matrix4.makeRotationY: 90 turns the bow to port (−z).",
        },
        "length": BOW - STERN,
        "beam": 2 * HALF,
        "draught": -KEEL,
        "heights": {"deck": DECK, "forecastle": FORE, "cargo": BASE, "bridge": BRIDGE, "roof": ROOF, "funnel": FUNNEL_TOP, "mast": MAST_TOP},
        "water": {
            "rule": "Outline at the waterline, starboard half as [x, z] from the stern to the bow; port is its mirror image. The stern leaves the water at the first point, the bow enters at the last. The bulb reaches to x = 166 at y = −6.5 and to 1.4 m below the surface.",
            "outline": [r(p, 2) for p in waterline()],
            "length": 324.0,
            "middle": -1.6,
            "wake": {"from": [-163.6, 0, 0], "width": 31.2, "propeller": [-152.4, -8.0, 0]},
            "speed": 9,
        },
        "parts": {
            "fixed": ["hull", "foredeck", "aftdeck", "deckhouse", "funnel", "compass-deck", "cargo-core"],
            "cargoCore": "All containers of which only the ends can be seen, in the gaps between the bays. Drawn where it was modelled.",
            "pivots": {
                "terminal-post": {"at": r(TERMINAL), "rule": "fixed: post, flange and floor of the dome; origin in the middle of the flange"},
                "dome": {"at": r(TERMINAL), "lift": [0, 2.1, 0], "rule": "comes off upwards"},
                "dish-azimuth": {"at": r(TERMINAL), "rule": "turns about y; child of terminal-post"},
                "dish-level": {"at": r([0, AXIS, 0]), "in": "dish-azimuth", "rule": "turns about x, at most ±30°: takes up the roll"},
                "dish-elevation": {"at": [0, 0, 0], "in": "dish-level", "rule": "turns about z: 0 looks to the horizon along +x, positive looks up; −15° to 100°"},
                "terminal-flat": {"at": r(FLAT), "rule": "fixed; origin in the middle of its mounting, face up, tilted by 8° to starboard"},
                "radar-x": {"at": r(RADAR_X), "rule": "turns about y, 0.6 turns a second; scanner of 2.4 m"},
                "radar-s": {"at": r(RADAR_S), "rule": "turns about y, 0.4 turns a second; scanner of 3.9 m"},
            },
            "example": "Dish towards a satellite: azimuth = turn about y by −(bearing of the satellite − course of the ship), then elevation. With elevation 45° and level 0 all parts keep 0.05 m from the dome.",
        },
        "antennas": {
            "dish": {"at": r(TERMINAL + [0, AXIS, 0]), "diameter": 1.05, "dome": DOME, "rule": "crossing of the three axes; the signal leaves here"},
            "dishPort": {"at": r(TERMINAL * [1, 1, -1] + [0, AXIS, 0]), "rule": "second one of the same kind, always closed"},
            "flat": {"at": r(FLAT + [0, 0.24, 0]), "size": [0.575, 0.511, 0.041], "tilt": 8},
            "safety": [{"at": r([-82.35, ROOF + 1.62, s * 12.9])} for s in (-1, 1)],
        },
        "cable": {k: [r(p) for p in v] if isinstance(v, list) else v for k, v in cable.items()},
        "rooms": {
            "bridge": {"x": list(WHEEL["x"]), "y": r([BRIDGE, ROOF - 0.35]), "z": [-WHEEL["z"], WHEEL["z"]], "rack": r(BRIDGE_RACK)},
            "common": {**{k: r(v) for k, v in ROOM.items()}, "accessPoint": r(POINT), "windows": "starboard side of the house, z = 15", "person": r([-77.6, FLOORS[8], 12.9])},
        },
        "containerColours": list(COLOURS.values()),
        "containerColoursRule": "sRGB. The fifth number of a place is the index, the sixth the share of light that reaches it. Tint of the instance = linear colour × light; it multiplies the material.",
        "places": places(),
        "placesRule": "x, y, z, turn in degrees, and for containers the index of the colour and the light. `-inner` is the same container where only its lid and ends can be seen. Names end in -mid and -low for versions with less detail.",
        "views": {
            "rule": "Camera and target in the frame of the ship, vertical field of view 28°.",
            "far": {"from": [-420, 700, 560], "at": [0, 8, 0]},
            "quarter": {"from": [318, 104, 252], "at": [22, 10, 0]},
            "near": {"from": [-150, 78, 88], "at": [-80, 34, 2]},
            "side": {"from": [-128, 62, 92], "at": [-74, 30, 0]},
            "house": {"from": [-112, 53, 52], "at": [-80, 40, 2]},
            "terminal": {"from": [-83.4, 47.9, 14.2], "at": [-79.9, 46.4, 9]},
        },
    }
    LAYOUT.parent.mkdir(parents=True, exist_ok=True)
    LAYOUT.write_text(json.dumps(data, indent="\t", ensure_ascii=False) + "\n")
    subprocess.run([ROOT / "node_modules/.bin/prettier", "--write", LAYOUT], check=True, stdout=subprocess.DEVNULL)
    return data


# ── Finishes ───────────────────────────────────────────────────────────────────
# Colour as sRGB, roughness, metalness. Ship's paint: white house, buff steelwork, dull green decks.
WHITE, STEEL, GREEN, HULL, FOUL = (235, 235, 230), (163, 161, 148), (92, 106, 96), (60, 66, 68), (108, 62, 51)
FINISHES = {
    "white": (WHITE, 0.42, 0),
    "steelwork": (STEEL, 0.6, 0),
    "green": (GREEN, 0.8, 0),
    "hull": (HULL, 0.5, 0),
    "foul": (FOUL, 0.8, 0),
    "grey": ((150, 153, 152), 0.5, 0),
    "light-grey": ((190, 192, 190), 0.45, 0),
    "dark": ((34, 36, 37), 0.8, 0),
    "hole": ((14, 15, 16), 0.95, 0),
    "black": ((42, 43, 44), 0.55, 0),
    "soot": ((32, 31, 30), 0.85, 0),
    "glass": ((24, 31, 35), 0.07, 0),
    "glass-light": ((52, 64, 68), 0.07, 0),
    "oxide": ((122, 74, 60), 0.7, 0),
    "orange": ((184, 88, 55), 0.45, 0),
    "red": ((158, 44, 34), 0.4, 0),
    "lamp-red": ((150, 34, 28), 0.15, 0),
    "lamp-green": ((30, 122, 78), 0.15, 0),
    "lamp": ((214, 216, 208), 0.15, 0),
    "yellow": ((194, 160, 74), 0.55, 0),
    "mark": ((206, 206, 198), 0.6, 0),
    "galvanised": ((158, 163, 164), 0.5, 0.7),
    "aluminium": ((186, 190, 192), 0.36, 0.85),
    "stainless": ((204, 207, 208), 0.26, 0.9),
    "bronze": ((150, 118, 70), 0.35, 0.9),
    "rope": ((178, 168, 140), 0.95, 0),
    "rubber": ((40, 41, 43), 0.8, 0),
    "cable": ((52, 54, 57), 0.6, 0),
    "gelcoat": ((236, 236, 231), 0.22, 0),
    "gelcoat-inside": ((206, 203, 190), 0.6, 0),
    "dish": ((228, 229, 226), 0.5, 0),
    "dish-back": ((176, 179, 180), 0.45, 0),
    "cast": ((176, 181, 183), 0.42, 0.6),
    "funnel": ((104, 112, 104), 0.5, 0),
    "panel-face": ((232, 233, 230), 0.3, 0),
    "brown": ((98, 78, 64), 0.75, 0),
}
# Parts of the map for everything but the hull, in a picture of 1024 × 1024: x, y from the top, width, height.
REGIONS = {
    "side-a": (0, 0, 1024, 192),
    "side-b": (0, 192, 1024, 192),
    "lid": (0, 384, 1024, 192),
    "door": (0, 576, 192, 192),
    "front": (192, 576, 192, 192),
    "cooler": (384, 576, 192, 192),
    "louvre": (576, 576, 192, 192),
    "smooth": (768, 576, 256, 192),
    "wall": (0, 768, 704, 256),
    "deck": (704, 768, 256, 256),
    "swatch": (960, 768, 64, 256),
}
WALL = (14.08, 2 * STOREY)  # metres that the picture of a wall covers
PLATE = 5.12  # metres of deck in its picture
FOLD = 83.5  # metres of hull in one of the four rows of its map
HULL_V = (-3.2, 16.4)
_names = list(FINISHES)


def linear(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def within(region, s, t):
    """Place in the map for a place in one of its parts, s to the right and t upwards, 0 to 1."""
    x, y, w, h = REGIONS[region]
    s, t = np.clip(s, 0, 1), np.clip(t, 0, 1)
    return np.stack([(x + 0.75 + s * (w - 1.5)) / 1024, 1 - (y + h - 0.75 - t * (h - 1.5)) / 1024], -1)


def swatch(name):
    i = _names.index(name)
    x, y = REGIONS["swatch"][:2]
    return (x + 8 + 16 * (i % 4)) / 1024, 1 - (y + 8 + 16 * (i // 4)) / 1024


def there_and_back(a):
    """0 → 1 → 0: the picture is turned over where it repeats, so that it has no seam."""
    return np.abs((np.asarray(a, float) + 1) % 2 - 1)


def hull_uv(x, y):
    k = np.clip(np.floor((np.mean(x) - STERN) / FOLD), 0, 3)
    s = np.clip((x - STERN) / FOLD - k, 0.0005, 0.9995)
    t = np.clip((y - HULL_V[0]) / (HULL_V[1] - HULL_V[0]), 0.004, 0.996)
    return np.stack([s, 1 - (k + 1 - t) / 4], -1)


# ── Geometry ───────────────────────────────────────────────────────────────────
def turn(deg, x=0.0, y=0.0, z=0.0, axis="y"):
    """Turns about an axis by the right-hand rule, then moves."""
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    m = np.eye(4)
    m[:3, :3] = {"y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "x": [[1, 0, 0], [0, c, -s], [0, s, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis]
    m[:3, 3] = (x, y, z)
    return m


# Walls are built as if one stood before them: x to the right, y up, z towards the viewer.
STARBOARD = lambda z, x=0.0, y=0.0: turn(0, x, y, z)  # noqa: E731
PORT = lambda z, x=0.0, y=0.0: turn(180, x, y, z)  # noqa: E731
AHEAD = lambda x, z=0.0, y=0.0: turn(90, x, y, z)  # noqa: E731
ASTERN = lambda x, z=0.0, y=0.0: turn(-90, x, y, z)  # noqa: E731
MIRROR = np.diag([1.0, 1, -1, 1])


def cuts(a, b, marks=(), step=1e9):
    keys = sorted({round(a, 4), round(b, 4), *(round(m, 4) for m in marks if a < m < b)})
    out = [keys[0]]
    for p, q in zip(keys, keys[1:]):
        n = max(1, int(np.ceil((q - p) / step - 1e-6)))
        out += [p + (q - p) * k / n for k in range(1, n + 1)]
    return out


class Mesh:
    """Faces with a finish. Every corner has its own normal, place in the map and paint."""

    def __init__(self, name, level=0):
        self.name, self.level = name, level
        self.p, self.n, self.uv, self.c, self.size, self.slot = [], [], [], [], [], []
        self.m = np.eye(4)

    @contextmanager
    def at(self, *m):
        old = self.m
        for k in m:
            self.m = self.m @ k
        yield self
        self.m = old

    def add(self, v, faces, finish, normals=None, uv=None, paint=1.0, both=False):
        """`finish` is a swatch, `wall`, `deck:<finish>`, `hull-map`, or a part of the map with `uv`
        in it. `paint` multiplies the colour: a number or one per vertex. `both` is the thickness of
        a plate that is seen from two sides."""
        if both:
            for q in faces:
                a = np.asarray(v, float)[list(q)]
                flat = np.cross(a, np.roll(a, -1, 0)).sum(0)
                flat *= both / 2 / max(np.linalg.norm(flat), 1e-12)
                order = list(range(len(q)))
                nn = None if normals is None else np.asarray(normals, float)[list(q)]
                tex = None if uv is None else np.asarray(uv, float)[list(q)]
                self.add(a + flat, [order], finish, nn, tex, paint)
                self.add(a - flat, [order[::-1]], finish, None if nn is None else -nn, tex, paint)
            return
        v = np.asarray(v, float) @ self.m[:3, :3].T + self.m[:3, 3]
        turned = np.linalg.det(self.m[:3, :3]) < 0
        if normals is not None:
            normals = np.asarray(normals, float) @ self.m[:3, :3].T
        paint = np.broadcast_to(np.asarray(paint, float), (len(v),))
        kind, _, tone = finish.partition(":")
        for q in faces:
            q = list(q)[::-1] if turned else list(q)
            a = v[q]
            flat = np.cross(a, np.roll(a, -1, 0)).sum(0)
            length = np.linalg.norm(flat)
            if length < 1e-10:
                continue
            flat /= length
            self.p.append(a)
            self.n.append(np.tile(flat, (len(q), 1)) if normals is None else normals[q])
            colour = np.ones(3)
            if kind == "hull-map":
                at = hull_uv(a[:, 0], a[:, 1])
            elif kind in REGIONS and uv is not None:
                at = within(kind, *np.asarray(uv, float)[q].T)
                if tone:
                    colour = linear(np.array(FINISHES[tone][0]) / 255)
            elif kind == "wall":
                along = a[:, 0] if abs(flat[2]) > 0.6 else a[:, 2] + 3.1
                up = a[:, 1] if abs(flat[1]) < 0.7 else a[:, 0]
                at = within("wall", there_and_back(along / WALL[0]), there_and_back((up - DECK) / WALL[1]))
                colour = linear(np.array(FINISHES[tone or "white"][0]) / 255)
            elif kind == "deck":
                at = within("deck", there_and_back(a[:, 0] / PLATE), there_and_back(a[:, 2] / PLATE))
                colour = linear(np.array(FINISHES[tone][0]) / 255) / linear(0.92)
            else:
                at = np.tile(swatch(kind), (len(q), 1))
            self.uv.append(at)
            self.c.append(paint[q][:, None] * colour)
            self.size.append(len(q))
            self.slot.append(1 if kind == "hull-map" else 0)

    @property
    def triangles(self):
        return sum(n - 2 for n in self.size)

    def take(self, other):
        for k in ("p", "n", "uv", "c", "size", "slot"):
            getattr(self, k).extend(getattr(other, k))
        return self

    # ── Shapes ──
    def quad(self, a, b, c, d, finish, uv=None, paint=1.0, both=False):
        """Corners from the lower left, counter-clockwise."""
        self.add([a, b, c, d], [(0, 1, 2, 3)], finish, None, uv or [(0, 0), (1, 0), (1, 1), (0, 1)], paint, both)

    def grid(self, us, vs, z, finish, holes=(), paint=None):
        """An upright face at z in the frame of a wall, with holes (u0, u1, v0, v1)."""
        n = len(us)
        v = [(u, w, z) for w in vs for u in us]
        faces = []
        for j in range(len(vs) - 1):
            for i in range(n - 1):
                cu, cv = (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2
                if not any(a < cu < b and c < cv < d for a, b, c, d in holes):
                    faces.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
        self.add(v, faces, finish, paint=1.0 if paint is None else [paint(*q) for q in v])

    def wall(self, u0, u1, v0, v1, z=0.0, finish="wall", holes=(), step=3.6, lines=()):
        """The same, divided so that the shade can vary over it."""
        step = step * (1, 1.6, 9)[self.level]
        self.grid(cuts(u0, u1, [a for h in holes for a in h[:2]], step), cuts(v0, v1, [*[a for h in holes for a in h[2:]], *lines], step), z, finish, holes)

    def floor(self, x0, x1, z0, z1, y, finish, step=PLATE, down=False):
        """A horizontal face, divided where the picture of the plates turns over."""
        lines = [PLATE * k for k in range(-40, 40)] if finish.startswith("deck") else []
        xs, zs = cuts(x0, x1, lines, step * (1, 1, 9)[self.level]), cuts(z0, z1, lines, step * (1, 1, 9)[self.level])
        n = len(xs)
        v = [(x, y, z) for z in zs for x in xs]
        faces = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(len(zs) - 1) for i in range(n - 1)]
        self.add(v, [q[::-1] for q in faces] if down else faces, finish)

    def box(self, x0, x1, y0, y1, z0, z1, finish, skip="", c=0.0, top=None):
        """Faces: l r (x), b t (y), n f (z). `c` rounds the edges, `top` is the finish of the lid."""
        if c and self.level == 0:
            return self.soft(x0, x1, y0, y1, z0, z1, finish, c)
        v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        sides = {"l": (0, 4, 6, 2), "r": (1, 3, 7, 5), "b": (0, 1, 5, 4), "t": (2, 6, 7, 3), "n": (0, 2, 3, 1), "f": (4, 5, 7, 6)}
        for k, q in sides.items():
            if k not in skip:
                self.add(v, [q], top if top and k == "t" else finish)

    def soft(self, x0, x1, y0, y1, z0, z1, finish, c):
        """A box with rounded edges whose corners keep the normals of the six sides."""
        lo, hi = np.array([x0, y0, z0], float), np.array([x1, y1, z1], float)
        c = min(c, *(0.49 * (hi - lo)))
        v, n, index = [], [], {}
        for axis in range(3):
            for corner in np.ndindex(2, 2, 2):
                p = np.where(corner, hi - c, lo + c)
                p[axis] = (lo, hi)[corner[axis]][axis]
                normal = np.zeros(3)
                normal[axis] = 2 * corner[axis] - 1
                index[corner, axis] = len(v)
                v.append(p)
                n.append(normal)
        faces = []
        for axis in range(3):
            u, w = (axis + 1) % 3, (axis + 2) % 3
            for s in (0, 1):
                ring = []
                for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    q = [0, 0, 0]
                    q[axis], q[u], q[w] = s, a, b
                    ring.append(index[tuple(q), axis])
                faces.append(ring)
            for a in (0, 1):
                for b in (0, 1):
                    q0, q1 = [0, 0, 0], [0, 0, 0]
                    q0[axis], q1[axis] = 0, 1
                    q0[u] = q1[u] = a
                    q0[w] = q1[w] = b
                    q0, q1 = tuple(q0), tuple(q1)
                    faces.append([index[q0, u], index[q1, u], index[q1, w], index[q0, w]])
        faces += [[index[q, a] for a in range(3)] for q in np.ndindex(2, 2, 2)]
        va, na = np.array(v), np.array(n)
        out = []
        for q in faces:
            a = va[q]
            out.append(q if np.cross(a[1] - a[0], a[2] - a[0]) @ na[q].sum(0) >= 0 else q[::-1])
        self.add(v, out, finish, n)

    def beam(self, a, b, w, h, finish, up=(0, 1, 0), ends=False):
        """A bar of w × h from a to b; h lies along `up` as far as it can."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        up = np.asarray(up, float)
        if abs(d @ up) > 0.98:
            up = np.array([1.0, 0, 0]) if abs(d[0]) < 0.9 else np.array([0, 0, 1.0])
        s = np.cross(d, up)
        s /= np.linalg.norm(s)
        t = np.cross(s, d)
        ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        v = [p + s * w / 2 * i + t * h / 2 * j for p in (a, b) for i, j in ring]
        faces = [(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)]
        if ends:
            faces += [(0, 1, 2, 3), (7, 6, 5, 4)]
        self.add(v, faces, finish)

    def tube(self, points, radius, finish, sides=6, caps=False, taper=None):
        """A round bar along a line; `taper` is the radius at the end."""
        p = np.asarray(points, float)
        d = np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        n = np.cross(d[0], [0, 1.0, 0] if abs(d[0][1]) < 0.9 else [1.0, 0, 0])
        v, nn = [], []
        rr = np.linspace(radius, radius if taper is None else taper, len(p))
        for i in range(len(p)):
            n = n - d[i] * (n @ d[i])
            n /= np.linalg.norm(n)
            b = np.cross(d[i], n)
            for k in range(sides):
                a = 2 * np.pi * (k + 0.5) / sides
                q = np.cos(a) * n + np.sin(a) * b
                v.append(p[i] + rr[i] * q)
                nn.append(q)
        faces = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(len(p) - 1) for k in range(sides)]
        self.add(v, faces, finish, nn)
        if caps:
            self.add(v[:sides], [tuple(range(sides))[::-1]], finish)
            self.add(v[-sides:], [tuple(range(sides))], finish)

    def lathe(self, profile, at, finish, sides=16, axis="y", soft=0.8, frm=0.0, to=360.0):
        """Turns (radius, height) pairs, from the bottom outside to the top, about an axis.
        Where two parts of the profile meet at less than acos(`soft`) the edge is rounded."""
        p = np.asarray(profile, float)
        seg = np.diff(p, axis=0)
        sn = np.column_stack([seg[:, 1], -seg[:, 0]])
        sn /= np.linalg.norm(sn, axis=1)[:, None]
        v, n, faces = [], [], []
        whole = to - frm >= 360
        ang = np.radians(np.linspace(frm, to, sides + 1)[: None if not whole else -1])
        m = len(ang)

        def circle(point, q):
            base = len(v)
            for a in ang:
                v.append((point[0] * np.cos(a), point[1], -point[0] * np.sin(a)))
                n.append((q[0] * np.cos(a), q[1], -q[0] * np.sin(a)))
            return base

        below = circle(p[0], sn[0])
        for k in range(len(seg)):
            last = k == len(seg) - 1
            smooth = not last and sn[k] @ sn[k + 1] > soft
            q = sn[k] + sn[k + 1] if smooth else sn[k]
            above = circle(p[k + 1], q / np.linalg.norm(q))
            for i in range(sides):
                j = (i + 1) % m
                face = [below + i, below + j, above + j, above + i]
                if p[k][0] < 1e-9:
                    face = [face[0], face[2], face[3]]
                elif p[k + 1][0] < 1e-9:
                    face = face[:3]
                faces.append(tuple(face))
            if not last:
                below = above if smooth else circle(p[k + 1], sn[k + 1])
        v, n = np.array(v), np.array(n)
        if axis == "z":
            v, n = (np.column_stack([q[:, 0], -q[:, 2], q[:, 1]]) for q in (v, n))
        elif axis == "x":
            v, n = (np.column_stack([q[:, 1], -q[:, 0], q[:, 2]]) for q in (v, n))
        self.add(v + np.asarray(at, float), faces, finish, n)

    def drum(self, at, radius, height, finish, sides=12, axis="y", c=0.0):
        """A closed cylinder that begins at `at`."""
        c = min(c, radius * 0.4, height * 0.4)
        profile = [(0, 0), (radius, 0), (radius, height), (0, height)] if not c or self.level else [(0, 0), (radius, 0), (radius, height - c), (radius - c, height), (0, height)]
        self.lathe(profile, at, finish, sides, axis, soft=0.6)

    def plate(self, outline, z0, z1, finish, holes=(), edge=True):
        """A plate with an outline in x and y (counter-clockwise), between two depths."""
        from mathutils.geometry import tessellate_polygon

        rings = [list(outline), *[list(h) for h in holes]]
        flat = [p for q in rings for p in q]
        n = len(flat)
        tri = tessellate_polygon([[(x, y, 0) for x, y in q] for q in rings])
        out = []
        for t in tri:
            a, b, c = (np.array(flat[i]) for i in t)
            u, w = b - a, c - a
            out.append(tuple(t) if u[0] * w[1] - u[1] * w[0] > 0 else tuple(t)[::-1])
        v = [(x, y, z) for z in (z1, z0) for x, y in flat]
        self.add(v, out, finish)
        self.add(v, [tuple(i + n for i in t)[::-1] for t in out], finish)
        if edge:
            faces, base = [], 0
            for k, q in enumerate(rings):
                m = len(q)
                area = sum(q[i][0] * q[(i + 1) % m][1] - q[(i + 1) % m][0] * q[i][1] for i in range(m))
                for i in range(m):
                    a, b = base + i, base + (i + 1) % m
                    face = (a, a + n, b + n, b)
                    faces.append(face if (area > 0) == (k == 0) else face[::-1])
                base += m
            self.add(v, faces, finish)

    def rail(self, points, finish="white", height=1.1, pitch=1.5, sides=None, bars=3, radius=0.021):
        """A railing along a line on the deck: stanchions and bars. The simplest level has none."""
        if self.level == 2:
            return
        sides = sides or 3
        if self.level == 1:
            pitch, bars, sides, radius = pitch * 2, min(bars, 2), 3, radius * 1.2
        p = np.asarray(points, float)
        for k in range(bars):
            h = height * (1 - k / bars)
            line = p + [0, h, 0]
            for a, b in zip(line, line[1:]):
                self.tube([a, b], radius * (1.15 if k == 0 else 0.75), finish, sides)
        for i, (a, b) in enumerate(zip(p, p[1:])):
            n = max(1, round(np.linalg.norm(b - a) / pitch))
            for k in range(0 if i == 0 else 1, n + 1):
                q = a + (b - a) * k / n
                self.tube([q, q + [0, height, 0]], radius, finish, sides)

    def stairs(self, a, b, width, finish="white", rails=True):
        """Ship's stairs from a up to b, treads across the direction of the climb."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = b - a
        flat = np.array([d[0], 0, d[2]])
        side = np.cross(flat / np.linalg.norm(flat), [0, 1, 0]) * width / 2
        for s in (-1, 1):
            self.beam(a + side * s, b + side * s, 0.05, 0.22, finish)
        n = max(2, round(d[1] / (0.24 if self.level == 0 else 0.6)))
        if self.level == 2:
            return self.quad(a - side, a + side, b + side, b - side, "grey", both=0.02)
        for k in range(1, n):
            q = a + d * k / n
            self.beam(q - side, q + side, 0.22, 0.03, "grey")
        if rails and self.level == 0:
            for s in (-1, 1):
                e = side * s
                self.tube([a + e + [0, 0.95, 0], b + e + [0, 0.95, 0]], 0.02, finish, 4)
                for k in (0.05, 0.5, 0.95):
                    q = a + d * k + e
                    self.tube([q, q + [0, 0.95, 0]], 0.018, finish, 3)

    def window(self, u, v, w, h, finish="glass", frame="light-grey"):
        """A small window in the frame of a wall: a raised frame and the pane behind it."""
        if self.level == 2:
            return self.quad((u, v, 0.02), (u + w, v, 0.02), (u + w, v + h, 0.02), (u, v + h, 0.02), finish)
        t, z, g = 0.055, 0.05, 0.012
        a = [(u - t, v - t), (u + w + t, v - t), (u + w + t, v + h + t), (u - t, v + h + t)]
        b = [(u, v), (u + w, v), (u + w, v + h), (u, v + h)]
        p = [(*q, z) for q in a] + [(*q, z) for q in b] + [(*q, 0) for q in a] + [(*q, g) for q in b]
        faces = [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
        faces += [(i + 4, (i + 1) % 4 + 4, (i + 1) % 4 + 12, i + 12) for i in range(4)]
        if self.level == 0:
            faces += [((i + 1) % 4, i, i + 8, (i + 1) % 4 + 8) for i in range(4)]
        self.add(p, faces, frame)
        self.quad(p[12], p[13], p[14], p[15], finish)

    def door(self, u, v, w=0.8, h=1.9, finish="white"):
        """A weathertight door: coaming, leaf, dogs and a round light."""
        if self.level == 2:
            return
        self.box(u, u + w, v, v + h, 0, 0.07, finish, "n", c=0.03)
        if self.level == 0:
            self.box(u + 0.07, u + w - 0.07, v + 0.07, v + h - 0.07, 0.07, 0.1, "light-grey", "n", c=0.02)
            self.lathe([(0.13, 0.1), (0.13, 0.125), (0.1, 0.125), (0.1, 0.11), (0, 0.11)], (u + w / 2, v + h * 0.72, 0), "dark", 10, "z")
            for k in (0.2, 0.5, 0.8):
                self.box(u + w - 0.16, u + w - 0.02, v + h * k - 0.02, v + h * k + 0.02, 0.1, 0.13, "galvanised", "n")

    def ladder(self, u, v0, v1, z=0.12, finish="white", cage=False):
        if self.level == 2:
            return
        for s in (-0.2, 0.2):
            self.beam((u + s, v0, z), (u + s, v1, z), 0.05, 0.02, finish)
        if self.level == 0:
            for v in np.arange(v0 + 0.3, v1 - 0.1, 0.32):
                self.tube([(u - 0.2, v, z), (u + 0.2, v, z)], 0.012, finish, 3)
            if cage:
                for v in np.arange(v0 + 2.2, v1, 0.9):
                    a = np.radians(np.linspace(0, 180, 6))
                    self.tube(np.column_stack([u + 0.34 * np.cos(a), np.full(6, v), z + 0.62 * np.sin(a)]), 0.015, finish, 3)

    def lamp(self, u, v, z=0.0, finish="lamp"):
        if self.level == 0:
            self.box(u - 0.16, u + 0.16, v - 0.06, v + 0.06, z, z + 0.14, "light-grey", "n")
            self.quad((u - 0.13, v - 0.061, z + 0.12), (u - 0.13, v - 0.061, z + 0.02), (u + 0.13, v - 0.061, z + 0.02), (u + 0.13, v - 0.061, z + 0.12), finish)

    # ── Output ──
    def arrays(self):
        return (np.concatenate(getattr(self, k)) for k in ("p", "n", "uv", "c"))

    def build(self, suffix="", inset=False):
        """The object. With `inset` the corners of every face are drawn in a little and raised by a
        hair: light is measured there, because a corner itself is often buried in the next thing."""
        import bpy

        p, n, _, _ = self.arrays()
        if inset:
            out = []
            for a in self.p:
                d = a.mean(0) - a
                length = np.linalg.norm(d, axis=1)[:, None] + 1e-9
                flat = np.cross(a, np.roll(a, -1, 0)).sum(0)
                out.append(a + d * np.minimum(0.33, inset * 0.1 / length) + flat / (np.linalg.norm(flat) or 1) * inset * 0.004)
            p = np.concatenate(out)
        me = bpy.data.meshes.new(self.name + suffix)
        ends = np.cumsum(self.size)
        me.from_pydata(np.column_stack([p[:, 0], -p[:, 2], p[:, 1]]).tolist(), [], [tuple(range(e - k, e)) for e, k in zip(ends, self.size)])
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if not inset:
            me.normals_split_custom_set(np.column_stack([n[:, 0], -n[:, 2], n[:, 1]]).tolist())
        ob = bpy.data.objects.new(self.name + suffix, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def keys(self):
        p, n, _, _ = self.arrays()
        return np.column_stack([np.round(p, 3), np.round(n, 1)])

    def dress(self, ob, materials, light):
        me = ob.data
        _, _, uv, c = self.arrays()
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", uv.ravel())
        layer = me.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        c = np.clip(c * light[:, None], 0, 1)
        layer.data.foreach_set("color", np.column_stack([c, np.ones(len(c))]).astype(np.float32).ravel())
        me.color_attributes.active_color = layer
        me.color_attributes.render_color_index = 0
        used = sorted(set(self.slot))
        for k in used:
            me.materials.append(materials[k])
        me.polygons.foreach_set("material_index", [used.index(k) for k in self.slot])
        return ob


# ── Hull ───────────────────────────────────────────────────────────────────────
def shear(x):
    """Top of the shell: the main deck, and the bulwark of the forecastle."""
    t = np.clip((x - 133.5) / 7.5, 0, 1)
    return DECK + (RAIL - DECK) * t * t * (3 - 2 * t)


def shell_points(xs, ys):
    """Points of the starboard shell for columns named by their x at the top of the stem."""
    X, Y = np.meshgrid(np.asarray(xs, float), np.asarray(ys, float), indexing="xy")
    low = np.where(X < -100, _bottom(np.clip(X, -167, -100)), KEEL)
    y = np.where(X < -100, low + (Y - KEEL) / (DECK - KEEL) * (DECK - low), Y)
    over = Y > DECK
    y = np.where(over, DECK + (Y - DECK) / (RAIL - DECK) * (shear(X) - DECK), y)
    x = np.where(X > 100, 100 + (X - 100) * (stem(y) - 100) / (BOW - 100), X)
    return x, y, half(x, y)


def hull(M):
    level = M.level
    xs = {
        0: [*np.arange(-167, -118, 3.5), *np.arange(-116, 30, 14), *np.arange(34, 90, 7), *np.arange(92, 163, 2.6), 163.4, 164.8, 165.8, 166.5, 167],
        1: [-167, -160, -150, -140, -128, -110, -80, -40, 0, 40, 62, 80, 100, 114, 126, 136, 146, 154, 160, 163.5, 165.8, 167],
        2: [-167, -155, -135, -100, 40, 80, 110, 134, 150, 161, 167],
    }[level]
    folds = [STERN + FOLD * k for k in (1, 2, 3)]
    xs = np.array(cuts(STERN, BOW, [*xs, *folds, -158.2, -101.5, -70.8, 98.8]))
    ys = {0: [-13, -12.7, -11.8, -10.2, -7, -3.6, -1.2, 0.3, 1.6, 3.2, 5, 7, 9.2, DECK], 1: [-13, -11.8, -8, -2.5, 0.5, 3, 6.5, DECK], 2: [-3, 0.5, 5, DECK]}[level]
    shell = Mesh("half", level)
    x, y, z = shell_points(xs, ys)
    if level == 2:
        low = np.where(xs < -100, _bottom(np.clip(xs, -167, -100)), -3)
        y[0] = np.maximum(y[0], low)
        z[0] = half(x[0], y[0])
    top = np.linspace(DECK, RAIL, {0: 5, 1: 3, 2: 2}[level])
    fx, fy, fz = shell_points(xs[xs > 131], top)

    def sheet(x, y, z):
        e = 0.02
        rows, cols = x.shape
        # Normals from the shape itself, so that the simple levels are shaded like the fine one.
        zx = (half(x + e, y) - half(x - e, y)) / (2 * e)
        zy = (half(x, y + e) - half(x, y - e)) / (2 * e)
        end = half(x + e, y) < 1e-3
        zx = np.where(end, (half(x, y) - half(x - e * 8, y)) / (e * 8), zx)
        n = np.stack([-zx, -zy, np.ones_like(zx)], -1)
        n[~np.isfinite(n)] = 0
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
        v = np.stack([x, y, z], -1).reshape(-1, 3)
        faces = [(j * cols + i, j * cols + i + 1, (j + 1) * cols + i + 1, (j + 1) * cols + i) for j in range(rows - 1) for i in range(cols - 1)]
        shell.add(v, faces, "hull-map", n.reshape(-1, 3))

    sheet(x, y, z)
    sheet(fx, fy, fz)
    # Inside of the bulwark, its rail and the stays that hold it.
    keep = fx[0] > BREAK - 1
    bx, by, bz = fx[-1][keep], fy[-1][keep], fz[-1][keep]
    # Its foot lies further aft than its top, as the stem rakes.
    foot = 100 + (bx - 100) * (float(stem(FORE)) - 100) / (BOW - 100)
    deck_z = half(foot, np.full_like(bx, FORE)) - 0.12
    inner = [(a, FORE, max(0.0, d)) for a, d in zip(foot, deck_z)] + [(a, b - 0.02, max(0.0, c - 0.12)) for a, b, c in zip(bx, by, bz)]
    m = len(bx)
    shell.add(inner, [(i + 1, i, m + i, m + i + 1) for i in range(m - 1)], "steelwork")
    if level < 2:
        rim = [(a, b + 0.03, max(0.0, c - 0.2)) for a, b, c in zip(bx, by, bz)] + [(a, b + 0.03, c + 0.04) for a, b, c in zip(bx, by, bz)]
        shell.add(rim, [(i, m + i, m + i + 1, i + 1) for i in range(m - 1)], "steelwork")
    # The deck of the forecastle and its bulkhead towards the cargo.
    fore = [(a, FORE, 0) for a in foot] + [(a, FORE, max(0.0, d + 0.05)) for a, d in zip(foot, deck_z)]
    shell.add(fore, [(i, m + i, m + i + 1, i + 1) for i in range(m - 1)], "deck:green")
    front = float(half(foot[0], DECK + 1.5))
    with shell.at(ASTERN(foot[0])):
        shell.wall(0, front, DECK, FORE, 0, "wall:steelwork")
    # Bottom amidships and aft.
    if level < 2:
        shell.add([(a, b, 0) for a, b in zip(x[0], y[0])] + [(a, b, c) for a, b, c in zip(x[0], y[0], z[0])], [(i, i + 1, len(xs) + i + 1, len(xs) + i) for i in range(len(xs) - 1)], "foul")
    else:
        shell.add([(-167, 1, 0), (-155, _bottom(-155), 0), (-155, _bottom(-155), 5.5), (-167, 1, 5.5)], [(0, 1, 2, 3)], "foul")
    # Stern: one plate across.
    sy = np.unique(np.concatenate([y[:, 0], *([np.linspace(1.02, 7, 12)] if level == 0 else [[1.3, 2.2, 4]])]))
    sz = half(-167, sy)
    k = len(sy)
    shell.add([(-167, b, 0) for b in sy] + [(-167, b, c) for b, c in zip(sy, sz)], [(i, k + i, k + i + 1, i + 1) for i in range(k - 1)], "wall:hull")
    # Main deck: the passage along the side, and the ends.
    edge = half(xs, DECK)
    along = [(a, e) for a, e in zip(xs, edge) if a <= BREAK - 1]
    for (a, e), (b, g) in zip(along, along[1:]):
        inner_a = 0.0 if a < -158.21 or -101.6 < a < -70.9 or a > 98.7 else min(e, COAMING - 0.1) * 0.96
        lines = cuts(a, b, [PLATE * q for q in range(-40, 40)])
        for p, q in zip(lines, lines[1:]):
            ep, eq = (e + (g - e) * (w - a) / (b - a) for w in (p, q))
            rows = [w for w in (PLATE * r for r in range(12)) if inner_a + 0.05 < w < min(ep, eq) - 0.05] if level < 2 else []
            near, far = [inner_a, *rows], [*rows, None]
            for u, w in zip(near, far):
                shell.add([(p, DECK, u), (p, DECK, ep if w is None else w), (q, DECK, eq if w is None else w), (q, DECK, u)], [(0, 1, 2, 3)], "deck:green")
    # Coamings of the holds, under the covers.
    for x0, x1, zc in ((-157.9, -101.4, COAMING), (-70.8, 98.8, COAMING), (98.8, 113.2, 18.0), (113.2, 127.4, 15.4), (127.4, 141.2, 12.4)):
        with shell.at(STARBOARD(zc)):
            shell.wall(x0, x1, DECK, BASE - 0.6, 0, "wall:steelwork", step=7.1)
        if x0 > 90:
            with shell.at(ASTERN(x0)):
                if x0 < 100:
                    shell.quad((zc, DECK, 0), (19, DECK, 0), (19, BASE - 0.6, 0), (zc, BASE - 0.6, 0), "steelwork")
            shell.floor(x0, x1, 0, zc, BASE - 0.6, "deck:steelwork")
        with shell.at(AHEAD(x1)):
            shell.wall(-zc, 0, DECK, BASE - 0.6, 0, "wall:steelwork", step=9)
        with shell.at(ASTERN(x0)):
            shell.wall(0, zc, DECK, BASE - 0.6, 0, "wall:steelwork", step=9)
    M.take(shell)
    with M.at(MIRROR):
        for p, n, size, slot, uv, c in zip(shell.p, shell.n, shell.size, shell.slot, shell.uv, shell.c):
            M.p.append((p * [1, 1, -1])[::-1])
            M.n.append((n * [1, 1, -1])[::-1])
            M.uv.append(uv[::-1])
            M.c.append(c[::-1])
            M.size.append(size)
            M.slot.append(slot)
    if level == 2:
        return
    marks(M)
    openings(M)
    below(M)


def marks(M):
    """Draught marks as plain ticks at bow, middle and stern, and a load line without letters."""
    if M.level:
        return
    for s in (-1, 1):
        for x, low, high in ((150.5, 0.4, 6.4), (2.0, 0.4, 4.6), (-158.5, 0.6, 5.6)):
            for k, y in enumerate(np.arange(low, high, 0.2)):
                w = 0.34 if k % 5 == 0 else 0.2
                a = half(x + np.array([0, w]), np.array([y, y])) + 0.05
                b = half(x + np.array([0, w]), np.array([y + 0.1, y + 0.1])) + 0.05
                q = [(x, y, a[0] * s), (x + w, y, a[1] * s), (x + w, y + 0.1, b[1] * s), (x, y + 0.1, b[0] * s)]
                M.quad(*(q if s > 0 else q[::-1]), "mark")
        with M.at(STARBOARD(HALF + 0.05, -2.0, 1.9) if s > 0 else PORT(-HALF - 0.05, 2.0, 1.9)):
            M.lathe([(0.23, 0), (0.15, 0)], (0, 0, 0), "mark", 20, "z")
            M.quad((-0.34, -0.02, 0.01), (0.34, -0.02, 0.01), (0.34, 0.02, 0.01), (-0.34, 0.02, 0.01), "mark")


def openings(M):
    """The mooring deck behind the shell of the stern: long holes with rounded ends and thick rims."""

    def slot(u0, u1, v0, v1):
        r_ = (v1 - v0) * 0.32
        ring = []
        for cu, cv, a0 in ((u1 - r_, v1 - r_, 0), (u0 + r_, v1 - r_, 90), (u0 + r_, v0 + r_, 180), (u1 - r_, v0 + r_, 270)):
            for a in np.radians(np.linspace(a0, a0 + 90, 4 if M.level == 0 else 2)):
                ring.append((cu + r_ * np.cos(a), cv + r_ * np.sin(a)))
        n = len(ring)
        c = np.array([(u0 + u1) / 2, (v0 + v1) / 2])
        big = [c + (np.array(q) - c) * [1 + 0.12 / (u1 - u0) * 2, 1 + 0.12 / (v1 - v0) * 2] for q in ring]
        v = [(*q, 0.1) for q in big] + [(*q, 0.1) for q in ring] + [(*q, 0.0) for q in big] + [(*q, 0.02) for q in ring]
        faces = [f for i in range(n) for j in [(i + 1) % n] for f in ((i, j, n + j, n + i), (j, i, 2 * n + i, 2 * n + j), (n + i, n + j, 3 * n + j, 3 * n + i))]
        M.add(v, faces, "hull")
        M.add(v[3 * n :], [tuple(range(n))], "hole")
        if M.level == 0:
            # A fairlead with its rollers stands in the opening.
            for k in (-0.25, 0.25):
                M.lathe([(0.12, v0), (0.12, v0 + 0.62), (0, v0 + 0.62)], (c[0] + k, 0, 0.06), "steelwork", 8)

    with M.at(ASTERN(STERN)):
        for c in (-15.6, -9.4, -3.1, 3.1, 9.4, 15.6):
            slot(c - 1.75, c + 1.75, 8.75, 10.35)
    for s in (-1, 1):
        for x in (-163.6, -159.6):
            z = float(half(x, 9.6)) + 0.02
            with M.at(STARBOARD(z) if s > 0 else PORT(-z)):
                slot(x * s - 1.25, x * s + 1.25, 8.75, 10.35)


def below(M):
    """Bulb, rudder and propeller: seen only through the surface."""
    sides = (14, 8)[M.level]
    t = np.linspace(0, 1, (10, 6)[M.level])
    ring = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    v = []
    for q in t:
        x = 140 + 26 * q
        r_ = np.sqrt(max(0.0, 1 - max(0.0, (q - 0.45) / 0.55) ** 2.6))
        for a in ring:
            v.append((x, -6.6 + 5.0 * r_ * np.cos(a) * (1 - 0.06 * q), 3.1 * r_ * np.sin(a)))
    faces = [(i * sides + k, (i + 1) * sides + k, (i + 1) * sides + (k + 1) % sides, i * sides + (k + 1) % sides)[::-1] for i in range(len(t) - 1) for k in range(sides)]
    va = np.array(v)
    n = np.column_stack([np.clip((va[:, 0] - 154) / 10, 0, 1), (va[:, 1] + 6.6) / 5, va[:, 2] / 3.1])
    n[-sides:] = (1, 0, 0)
    M.add(va, faces, "foul", n / np.linalg.norm(n, axis=1)[:, None])
    foil = [(0, 0.0), (0.5, 0.42), (1.8, 0.55), (4, 0.36), (6.6, 0.03)]
    side = [(-153.6 - a, b) for a, b in foil]
    ring = side + [(a, -b) for a, b in side[::-1]]
    v = [(a, y, b) for y in (-11.8, -1.6) for a, b in ring]
    n = len(ring)
    M.add(v, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], "foul")
    M.lathe([(0.0, -0.9), (0.62, -0.4), (0.75, 0.6), (0.8, 1.5)], (-151.4, -8.0, 0), "bronze", 10, "x")
    for k in range(6):
        with M.at(turn(0, -150.6, -8.0, 0), turn(60 * k, axis="x")):
            rows = []
            for rr, chord, pitch in ((0.6, 1.0, 62), (1.8, 1.9, 42), (3.2, 2.2, 28), (4.1, 1.5, 22), (4.4, 0.4, 20)):
                a = np.radians(pitch)
                rows += [(-np.sin(a) * chord / 2, rr, -np.cos(a) * chord / 2 + 0.1 * rr), (np.sin(a) * chord / 2, rr, np.cos(a) * chord / 2 + 0.1 * rr)]
            M.add(rows, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(4)], "bronze", both=0.02)


# ── Containers ─────────────────────────────────────────────────────────────────
def container(M, length, height, cooled=False, inner=False):
    """Stands on its origin. Doors look aft (−x); frame, recessed panels and corner castings."""
    L, W, H = length / 2, WIDE / 2, height
    share = length / LONG
    post, low, high = 0.16, 0.16, 0.085
    deep = 0.035 if M.level == 0 and not cooled else 0.0
    a_side = "smooth" if cooled else "side-a"
    b_side = "smooth" if cooled else "side-b"
    full = M.level == 0 and not inner

    def panel(region, w, h, frame, s0=0.0, s1=1.0, tone=1.0):
        """A face of w × h around x = 0, with its middle set back behind the frame."""
        x0, x1 = -w / 2, w / 2
        uv = lambda q: (s0 + (s1 - s0) * (q[0] - x0) / w, q[1] / h)  # noqa: E731
        outer = [(x0, 0), (x1, 0), (x1, h), (x0, h)]
        if not full:
            return M.add([(*q, 0) for q in outer], [(0, 1, 2, 3)], region, uv=[uv(q) for q in outer], paint=tone)
        a, b, t = frame
        hole = [(x0 + a, b), (x1 - a, b), (x1 - a, h - t), (x0 + a, h - t)]
        v = [(*q, 0) for q in outer] + [(*q, 0) for q in hole] + [(*q, -deep) for q in hole]
        at = [uv(q) for q in outer + hole + hole]
        M.add(v, [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)], region, uv=at, paint=tone)
        if deep:
            M.add(v, [(i + 4, (i + 1) % 4 + 4, (i + 1) % 4 + 8, i + 8) for i in range(4)], region, uv=at, paint=tone * 0.62)
        M.add(v, [(8, 9, 10, 11)], region, uv=at, paint=tone)

    with M.at(STARBOARD(W)):
        panel(a_side, length, H, (post, low, high), 0, share)
    with M.at(PORT(-W)):
        panel(b_side, length, H, (post, low, high), 0, share)
    with M.at(ASTERN(-L)):
        panel("door", WIDE, H, (0.11, 0.14, 0.12), tone=0.9)
    with M.at(AHEAD(L)):
        panel("cooler" if cooled else "front", WIDE, H, (0.11, 0.14, 0.1), tone=0.9)
    y = H - (0.012 if full else 0)
    M.add([(-L, y, W), (L, y, W), (L, y, -W), (-L, y, -W)], [(0, 1, 2, 3)], "smooth" if cooled else "lid", uv=[(0, 0), (share, 0), (share, 1), (0, 1)])
    if M.level < 1:
        M.add([(-L, 0.01, W), (L, 0.01, W), (L, 0.01, -W), (-L, 0.01, -W)], [(3, 2, 1, 0)], "dark")
    if full:
        # Corner castings stand out a little: that is why a stack shows a dark joint at every tier.
        e = 0.006
        for sx in (-1, 1):
            for sz in (-1, 1):
                for y0, y1 in ((-0.004, 0.118), (H - 0.118, H + 0.004)):
                    x = sorted((sx * (L + e), sx * (L - 0.172)))
                    z = sorted((sz * (W + e), sz * (W - 0.156)))
                    M.box(*x, y0, y1, *z, "grey", skip=("l" if sx > 0 else "r") + ("n" if sz > 0 else "f") + ("b" if y0 > 1 else "bt"))


def cargo_core(M):
    """The ends of the containers that stand within a block, dark towards the bottom of the gap."""
    tops = defaultdict(float)
    bays = AFT_BAYS + FORE_BAYS
    for c in CARGO:
        tops[c["bay"]] = max(tops[c["bay"]], c["top"])
    names = list(COLOURS)
    if M.level == 2:
        # Far away a dark block fills what lies between the visible containers.
        for b, x in enumerate(bays):
            rows = [c for c in CARGO if c["bay"] == b and c["seen"] == "end"]
            if rows:
                z = max(abs(c["z"]) for c in rows) + 1.1
                M.box(x - 6.05, x + 6.05, BASE, max(c["top"] for c in rows) - 0.1, -z, z, "brown", "b")
        return
    for c in CARGO:
        if c["seen"] != "end":
            continue
        rgb = linear(np.array([int(list(COLOURS.values())[c["colour"]][i : i + 2], 16) for i in (1, 3, 5)]) / 255)
        L, W, y0, y1 = c["length"] / 2, WIDE / 2, c["y"], c["top"]
        for way in (-1, 1):
            inner = c["kind"] == "container-20" and (c["x"] - bays[c["bay"]]) * way < 0
            if inner:
                continue
            here = c["bay"] + way
            over = min(tops[c["bay"]], tops.get(here, 0)) if abs(bays[min(max(here, 0), 18)] - bays[c["bay"]]) < 20 else 0
            light = [0.16 + 0.74 * float(np.exp(-max(0.0, over - y) / 3.6)) for y in (y0, y1)]
            region = "cooler" if c["kind"].endswith("cooled") and way > 0 else "door" if (way < 0) == (c["turn"] == 0) else "front"
            before = len(M.c)
            with M.at((AHEAD if way > 0 else ASTERN)(c["x"] + way * L, c["z"])):
                M.add([(-W, y0, 0), (W, y0, 0), (W, y1, 0), (-W, y1, 0)], [(0, 1, 2, 3)], region, uv=[(0, 0), (1, 0), (1, 1), (0, 1)], paint=[light[0], light[0], light[1], light[1]])
            for k in range(before, len(M.c)):
                M.c[k] = M.c[k] * rgb


def lashing_bridge(M, rows=17):
    """A steel frame across the deck between two bays, from which the lower tiers are lashed."""
    half_ = (rows - 1) / 2 * 2.465 + 1.1 + (0.4 if rows > 7 else 0)
    if rows == 17:
        half_ = HALF - 0.5
    y0, levels = 0.0, [BASE + 2.55 - DECK, BASE + 5.35 - DECK]
    top, finish = levels[-1], "steelwork"
    n = {0: round(half_ / 2.45), 1: round(half_ / 4.9), 2: 2}[M.level]
    zs = np.linspace(-half_, half_, 2 * n + 1)
    if M.level == 2:
        for y in levels:
            M.box(-0.5, 0.5, y - 0.2, y, -half_, half_, finish)
        for z in (-half_ + 0.2, half_ - 0.2):
            M.box(-0.5, 0.5, y0, top, z - 0.2, z + 0.2, finish, "bt")
        return
    for k, z in enumerate(zs):
        wide = 0.34 if k % 2 == 0 else 0.2
        for x in (-0.46, 0.46):
            M.box(x - 0.12, x + 0.12, y0, top, z - wide / 2, z + wide / 2, finish, "bt")
    for y in levels:
        M.box(-0.58, 0.58, y - 0.06, y, -half_ - 0.1, half_ + 0.1, "deck:steelwork")
        for x in (-0.5, 0.5):
            M.box(x - 0.08, x + 0.08, y - 0.34, y - 0.06, -half_ - 0.1, half_ + 0.1, finish, "t")
        if M.level == 0:
            for x in (-0.54, 0.54):
                for h in (0.55, 1.05):
                    M.beam((x, y + h, -half_), (x, y + h, half_), 0.04, 0.04, finish)
                for z in zs:
                    M.beam((x, y, z), (x, y + 1.05, z), 0.05, 0.05, finish)
    # Diagonals in every other field, and end towers with oval holes.
    for k in range(0, len(zs) - 1, 2 if M.level == 0 else 4):
        a, b = zs[k], zs[min(k + 1, len(zs) - 1)]
        M.beam((0, y0 + 0.1, a), (0, levels[0] - 0.3, b), 0.12, 0.12, finish)
        if M.level == 0:
            M.beam((0, y0 + 0.1, b), (0, levels[0] - 0.3, a), 0.12, 0.12, finish)
            M.beam((0, levels[0], a), (0, levels[1] - 0.3, b), 0.1, 0.1, finish)
    if M.level == 0:
        # Lashing rods: crossed bars from the bridge to the corners of the second tier.
        for way in (-1, 1):
            for q in range(rows):
                z = across(rows, q)
                for s in (-1, 1):
                    M.beam((way * 0.56, levels[0] + 0.15, z + s * 1.0), (way * 0.97, levels[0] + 2.75, z - s * 1.0), 0.05, 0.05, "galvanised")


def hatch_cover(M):
    """One of three panels over a hold; its top carries the sockets of the twist locks."""
    M.box(-6.5, 6.5, -0.62, -0.03, -6.28, 6.28, "steelwork", "b", c=0.05, top="deck:steelwork")
    if M.level == 0:
        for x in (-6.09, 0, 6.09):
            for q in range(6):
                z = (q - 2.5) * 2.465
                M.box(x - 0.2, x + 0.2, -0.03, 0.0, z - 0.18, z + 0.18, "grey", "b")


def deck_side(M):
    """One bay of the passage along the side: pedestals under the outer row, rail, pipes, stays."""
    high = BASE - DECK - 0.03
    for x in (-5.98, 5.98):
        M.box(x - 0.28, x + 0.28, 0, high, -0.95, -0.35, "steelwork", "bt")
        M.box(x - 0.42, x + 0.42, high - 0.16, high, -1.2, -0.12, "steelwork", "")
        if M.level < 2:
            M.add([(x, 0, -2.4), (x, 0, -0.95), (x, high - 0.16, -0.95), (x, high - 0.16, -2.4)], [(0, 1, 2, 3)], "steelwork", both=0.02)
    if M.level == 2:
        return
    for x in np.arange(-5.4, 6, 2.7 if M.level == 0 else 5.4):
        M.add([(x, 0, -2.5), (x, 0, -1.9), (x, 1.3, -2.5)], [(0, 1, 2)], "steelwork", both=0.02)
    if M.level == 0:
        for z, r_, finish in ((-2.2, 0.09, "steelwork"), (-1.95, 0.06, "red"), (-1.78, 0.05, "galvanised")):
            M.tube([(-BAY / 2, 0.26, z), (BAY / 2, 0.26, z)], r_, finish, 5)
        M.box(1.6, 2.0, 0, 0.75, -0.75, -0.4, "steelwork", "b")
    M.rail([(-BAY / 2, 0, -0.14), (BAY / 2, 0, -0.14)], "steelwork", pitch=1.78)
    M.box(-BAY / 2, BAY / 2, 0, 0.16, -0.06, -0.01, "steelwork", "lrb")


# ── Forecastle and stern ───────────────────────────────────────────────────────
def bitts(M, x, y, z, deg=0, finish="black"):
    with M.at(turn(deg, x, y, z)):
        M.box(-0.75, 0.75, 0, 0.1, -0.28, 0.28, finish, "b")
        for k in (-0.45, 0.45):
            M.lathe([(0.2, 0.1), (0.2, 0.72), (0.25, 0.74), (0.25, 0.8), (0, 0.8)], (k, 0, 0), finish, 10 if M.level == 0 else 6)


def winch(M, x, y, z, deg=0, chain=False):
    """A mooring winch: drums with rope on one shaft, gear case and motor, on a bed."""
    with M.at(turn(deg, x, y, z)):
        s = (14, 8, 5)[M.level]
        M.box(-1.1, 1.1, 0, 0.3, -2.6, 2.6, "steelwork", "b", c=0.03)
        M.lathe([(0.16, -2.9), (0.16, 2.9)], (0, 1.0, 0), "grey", s, "z")
        for a, b, rope in ((-2.3, -1.0, True), (-0.6, 0.5, not chain)):
            M.lathe([(0.2, a), (0.82, a), (0.82, a + 0.06), (0.5, a + 0.07), (0.5, b - 0.07), (0.82, b - 0.06), (0.82, b), (0.2, b)], (0, 1.0, 0), "steelwork", s, "z")
            if rope and M.level < 2:
                M.lathe([(0.66, a + 0.07), (0.66, b - 0.07)], (0, 1.0, 0), "rope", s, "z")
        M.box(-0.62, 0.62, 0.3, 1.55, 0.85, 1.5, "steelwork", "b", c=0.06)
        M.lathe([(0, 1.5), (0.33, 1.5), (0.33, 2.4), (0, 2.4)], (0.1, 0.9, 0), "grey", s, "z")
        M.lathe([(0.2, 2.5), (0.36, 2.55), (0.24, 2.8), (0.36, 3.05), (0, 3.05)], (0, 1.0, 0), "grey", s, "z")


def vent(M, x, y, z, h=1.1, r_=0.28, finish="steelwork"):
    """A mushroom ventilator."""
    M.lathe([(r_, 0), (r_, h * 0.72)], (x, y, z), finish, (10, 6, 4)[M.level])
    M.lathe([(r_ * 1.7, h * 0.68), (r_ * 1.75, h * 0.8), (r_ * 1.2, h), (0, h * 1.04)], (x, y, z), finish, (12, 6, 4)[M.level])
    M.lathe([(0, h * 0.68), (r_ * 1.7, h * 0.68)][::-1], (x, y, z), "dark", (12, 6, 4)[M.level])


def foredeck(M):
    y = FORE
    # Breakwater: a V of plates with stays behind it, in front of the first bay.
    for s in (-1, 1):
        a, b = (147.6, y, 0.0), (143.6, y, 11.3 * s)
        d = np.array(b) - np.array(a)
        q = [a, b, np.add(b, (-0.5, 2.5, 0)), np.add(a, (-0.58, 2.9, 0))]
        M.add(q, [(0, 1, 2, 3)], "wall:steelwork", both=0.02)
        if M.level < 2:
            M.beam(q[3], q[2], 0.14, 0.14, "steelwork")
            for k in np.linspace(0.08, 0.95, 7):
                p = np.array(a) + d * k
                M.add([p, p + [-2.0, 0, 0], p + [-0.45, 2.4, 0]], [(0, 1, 2)], "steelwork", both=0.02)
    if M.level == 2:
        M.beam((150.5, y, 0), (150.5, y + 12, 0), 0.6, 0.6, "white")
        return
    for s in (-1, 1):
        winch(M, 153.6, y, 4.4 * s, -8 * s, chain=True)
        # Chain from the windlass to its pipe.
        M.tube([(154.4, y + 1.1, 4.0 * s), (156.2, y + 0.35, 3.7 * s), (157.3, y + 0.12, 3.5 * s)], 0.13, "black", 5)
        M.lathe([(0.55, 0), (0.55, 0.3), (0.4, 0.3), (0.38, 0.1)], (157.5, y, 3.45 * s), "steelwork", 10)
        for x, z, deg in ((149.5, 9.6, 12), (155.4, 7.0, 26), (159.2, 4.4, 34), (162.0, 1.9, 40)):
            bitts(M, x, y, z * s, deg * s)
        vent(M, 148.8, y, 7.2 * s)
        vent(M, 151.2, y, 2.6 * s, 0.9, 0.2)
        M.box(150.0, 151.5, y, y + 0.75, 5.2 * s - 0.6, 5.2 * s + 0.6, "steelwork", "b", c=0.04)
        # Lights of the way: green to starboard, red to port stand on the bridge; here are deck lights.
        anchor(M, s)
        if M.level == 0:
            # Openings for the ropes in the bulwark.
            for x in (148.6, 153.2, 157.6, 161.4):
                z = float(half(x, FORE + 0.55))
                n = np.array([float(half(x - 0.4, FORE + 0.55) - half(x + 0.4, FORE + 0.55)) / 0.8, 0, 1.0])
                deg = np.degrees(np.arctan2(n[0], n[2]))
                with M.at(turn(deg if s > 0 else 180 - deg, x, FORE + 0.55, (z + 0.04) * s)):
                    M.lathe([(0.42, -0.2), (0.42, 0.02), (0.3, 0.08), (0.22, 0.0), (0.22, -0.1)], (0, 0, 0), "steelwork", 12, "z")
                    M.lathe([(0.23, -0.02), (0, -0.02)], (0, 0, 0), "hole", 12, "z")
    # Foremast with the forward light, a platform and a ladder.
    sides = (12, 6)[M.level]
    M.lathe([(0.95, 0), (0.72, 0.5), (0.5, 1.4), (0.42, 9.6), (0.3, 9.6)], (150.5, y, 0), "white", sides, soft=0.5)
    M.lathe([(0.0, 8.5), (1.15, 8.5), (1.15, 8.62), (0.3, 8.62)], (150.5, y, 0), "white", sides)
    M.lathe([(0.3, 9.6), (0.16, 9.9), (0.12, 11.6), (0, 11.6)], (150.5, y, 0), "white", sides)
    with M.at(turn(0, 150.5, y + 8.62, 0)):
        ring = [(1.1 * np.cos(a), 0, 1.1 * np.sin(a)) for a in np.radians(np.arange(0, 361, 60))]
        M.rail(ring, "white", 1.0, 1.2)
    with M.at(ASTERN(150.05, 0)):
        M.ladder(0, y + 0.3, y + 8.6, 0.1, cage=True)
    if M.level == 0:
        M.lathe([(0, 0), (0.13, 0), (0.13, 0.1), (0.1, 0.12), (0.1, 0.3), (0.13, 0.32), (0.13, 0.36), (0, 0.4)], (151.0, y + 9.9, 0), "black", 10)
        M.lathe([(0.102, 0.12), (0.102, 0.3)], (151.0, y + 9.9, 0), "lamp", 10)
        M.beam((150.6, y + 9.85, 0), (151.1, y + 9.85, 0), 0.08, 0.08, "white")
        for s in (-1, 1):
            M.tube([(150.5, y + 9.4, 0), (146.4, y + 1.6, 5.6 * s)], 0.018, "cable", 3)
        M.lathe([(0.16, 0), (0.16, 0.9), (0.28, 0.95), (0.28, 1.3), (0, 1.35)], (147.9, y + 2.9, 0), "white", 8)
        # A small davit for stores, a hatch and the locker of the bosun.
        M.tube([(146.2, y, -6.6), (146.2, y + 3.0, -6.6), (146.8, y + 3.9, -6.2), (148.4, y + 4.1, -5.4)], 0.11, "yellow", 6)
        M.box(155.6, 156.9, y, y + 0.6, -0.7, 0.7, "steelwork", "b", c=0.05)
        M.box(160.2, 161.0, y, y + 0.9, -0.4, 0.4, "steelwork", "b", c=0.04)


def anchor(M, s):
    """An anchor drawn home against the flare of the bow, in a bolster."""
    x, y = 154.4, 9.2
    z = float(half(x, y))
    e = 0.3
    out = np.array([-(half(x + e, y) - half(x - e, y)) / (2 * e), -(half(x, y + e) - half(x, y - e)) / (2 * e), 1.0])
    out /= np.linalg.norm(out)
    right = np.cross([0, 1, 0], out)
    right /= np.linalg.norm(right)
    up = np.cross(out, right)
    m = np.eye(4)
    m[:3, :3] = np.column_stack([right, up, out])
    m[:3, 3] = (x, y, z)
    with M.at(*([MIRROR] if s < 0 else []), m):
        M.lathe([(1.35, -0.1), (1.3, 0.16), (0.95, 0.22), (0.8, 0.02)], (0, 0.5, 0), "hull", (16, 8)[M.level], "z")
        M.lathe([(0.85, 0.04), (0, 0.04)], (0, 0.5, 0), "hole", (16, 8)[M.level], "z")
        M.beam((0, 0.9, 0.22), (0, -1.15, 0.34), 0.34, 0.3, "black", (0, 0, 1), True)
        M.box(-0.95, 0.95, -1.5, -1.0, 0.1, 0.62, "black", c=0.08)
        for k in (-1, 1):
            M.add([(k * 0.4, -1.25, 0.55), (k * 1.0, -1.25, 0.55), (k * 0.86, 0.5, 0.26), (k * 0.4, -1.25, 0.2), (k * 1.0, -1.25, 0.2)], [(0, 1, 2) if k > 0 else (1, 0, 2), (1, 4, 2) if k > 0 else (4, 1, 2), (3, 0, 2) if k > 0 else (0, 3, 2)], "black")


def aftdeck(M):
    y, z = DECK, 20.0
    edge = [(-157.5, y, -20.85), (-166.0, y, -20.1), (-166.8, y, -19.2), (-166.8, y, 19.2), (-166.0, y, 20.1), (-157.5, y, 20.85)]
    M.rail(edge[::-1], "steelwork", 1.1, 1.5)
    if M.level == 2:
        return
    for s in (-1, 1):
        winch(M, -161.8, y, 12.4 * s, 90)
        winch(M, -161.8, y, 4.3 * s, 90)
        for x, q in ((-165.6, 16.6), (-165.6, 8.6), (-165.6, 1.4), (-159.4, 18.6)):
            bitts(M, x, y, q * s, 90 if x < -160 else 0)
        vent(M, -159.2, y, 9.0 * s)
        vent(M, -159.2, y, 0.9 * s, 1.3, 0.22)
    M.tube([(-166.5, y, 0), (-167.2, y + 4.2, 0)], 0.05, "white", 6, taper=0.03)
    M.box(-166.75, -166.45, y + 1.1, y + 1.4, 1.6, 1.9, "black")
    M.tube([(-158.9, y, -15.0), (-158.9, y + 3.4, -15.0), (-159.6, y + 4.1, -15.0), (-161.6, y + 4.1, -15.0)], 0.12, "yellow", 6)


# ── House ──────────────────────────────────────────────────────────────────────
def ccw(q):
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))
    return q if area > 0 else q[::-1]


def deckhouse(M):
    rng = np.random.default_rng(5)
    x0, x1 = HOUSE["x"]
    Z, wide = HOUSE["z"], 18.8
    boat = FLOORS[2]
    level = M.level
    # Lower house, over the full breadth but for the passage; its roof is the boat deck.
    for s, side in ((1, STARBOARD(wide)), (-1, PORT(-wide))):
        u = lambda x, s=s: x * s  # noqa: E731
        a, b = sorted((u(x0), u(x1)))
        with M.at(side):
            M.wall(a, b, DECK, boat - 0.25, lines=[FLOORS[1]])
            for x in (-84.6, -77.0):
                M.door(min(u(x), u(x + 0.8)), DECK + 0.3)
            for x in (-82.2, -80.2, -74.2):
                M.window(min(u(x), u(x + 0.6)), FLOORS[1] + 1.2, 0.6, 0.7)
    for way, frame, x in ((1, AHEAD(x1), x1), (-1, ASTERN(x0), x0)):
        with M.at(frame):
            M.wall(-wide, wide, DECK, boat - 0.25, lines=[FLOORS[1]], step=7)
    M.floor(x0 - 0.3, x1 + 0.3, -21.25, 21.25, boat, "deck:green")
    M.box(x0 - 0.3, x1 + 0.3, boat - 0.25, boat, -21.25, 21.25, "white", "t")
    for s in (-1, 1):
        for x in (x0 + 0.4, -81.2, -76.6, x1 - 0.4) if level < 2 else ():
            M.box(x - 0.12, x + 0.12, DECK, boat - 0.25, s * 21.05 - 0.12, s * 21.05 + 0.12, "white", "bt")
        M.rail([(x0 - 0.2, boat, s * 21.15), (-84.8, boat, s * 21.15)])
        M.rail([(-74.2, boat, s * 21.15), (x1 + 0.2, boat, s * 21.15)])
        M.rail([(x0 - 0.2, boat, s * 15.2), (x0 - 0.2, boat, s * 21.15)])
        M.rail([(x1 + 0.2, boat, s * 15.2), (x1 + 0.2, boat, s * 21.15)])

    # Upper house. The common room has the wide windows on the starboard side.
    floors = FLOORS[2:10]
    for s, side in ((1, STARBOARD(Z)), (-1, PORT(-Z))):
        u = lambda x, s=s: x * s  # noqa: E731
        a, b = sorted((u(x0), u(x1)))
        with M.at(side):
            M.wall(a, b, boat, BRIDGE - 0.3, lines=floors)
            for k, y in enumerate(floors):
                if level < 2:
                    M.box(a, b, y - 0.05, y + 0.05, 0, 0.07, "white", "n")
                common = s > 0 and k == 6
                if common:
                    for x in (-82.0, -79.9, -77.8, -75.7):
                        M.window(x, y + 0.95, 1.35, 1.05, "glass-light")
                    continue
                for x in (-84.6, -82.1, -79.6, -77.1, -74.6, -72.9):
                    if rng.random() < 0.14:
                        continue
                    M.window(min(u(x), u(x + 0.6)), y + 1.15, 0.6, 0.78, "glass" if rng.random() < 0.8 else "glass-light")
            M.door(min(u(-84.9), u(-84.1)), boat + 0.15)
            if level == 0:
                # Pipes, a ladder and lamps on the side of the house.
                M.tube([(u(-73.75), boat, 0.1), (u(-73.75), BRIDGE - 0.4, 0.1)], 0.055, "white", 6)
                M.tube([(u(-78.35), boat + 8.6, 0.1), (u(-78.35), BRIDGE - 0.4, 0.1)], 0.035, "white", 5)
                for x in (-83.4, -76.0):
                    M.lamp(u(x), boat + 2.55)
                M.box(min(u(-80.9), u(-80.2)), max(u(-80.9), u(-80.2)), boat + 0.5, boat + 1.5, 0, 0.3, "red", "n", c=0.03)
    with M.at(AHEAD(x1)):
        M.wall(-Z, Z, boat, BRIDGE - 0.3, lines=floors)
        for k, y in enumerate(floors):
            if k < 5:
                continue
            if level < 2:
                M.box(-Z, Z, y - 0.05, y + 0.05, 0, 0.07, "white", "n")
            for u in (-12.6, -10.4, -8.2, -4.9, -3.9, -1.2, 1.0, 3.4, 6.3, 8.1, 10.6, 12.9):
                if rng.random() < 0.8:
                    M.window(u, y + 1.15, 0.6, 0.78)
    with M.at(ASTERN(x0)):
        M.wall(-Z, Z, boat, BRIDGE - 0.3, lines=floors)
        for k, y in enumerate(floors):
            for u in (-14.1, 13.3):
                M.door(u, y + 0.12)
            if level < 2 and k > 1:
                for u in (-11.3, 10.7):
                    M.window(u, y + 1.2, 0.55, 0.7)
            if level == 0:
                for u in (-12.4, 12.4):
                    M.lamp(u, y + 2.3)
    # Galleries and stairs behind the house, on both sides of the casing.
    back = x0 - 1.9
    for s in (-1, 1):
        z0, z1 = sorted((7.7 * s, Z * s))
        for k, y in enumerate(FLOORS[3:10]):
            M.box(back, x0, y - 0.12, y, z0, z1, "white", "rt")
            M.floor(back, x0, z0, z1, y, "deck:green")
            M.rail([(back + 0.04, y, 7.8 * s), (back + 0.04, y, (Z - 0.05) * s), (x0, y, (Z - 0.05) * s)])
        for k, y in enumerate(FLOORS[2:10]):
            if s < 0 and k < 4:
                continue
            a, b = (9.0, 12.5) if k % 2 == 0 else (12.5, 9.0)
            M.stairs((back + 0.55, y, a * s), (back + 0.55, y + STOREY, b * s), 0.75, rails=k > 3)
    bridge(M)


def bridge(M):
    """Bridge deck with its wings, and the wheelhouse."""
    level = M.level
    x0, x1 = HOUSE["x"][0] - 0.4, WHEEL["x"][1]
    y, W, span, wing = BRIDGE, WHEEL["z"], HALF - 0.05, x1 - 6.1
    M.floor(x0, x1, -15.6, 15.6, y, "deck:green")
    M.box(x0, x1 + 0.1, y - 0.3, y, -15.6, 15.6, "white", "t")
    for s in (-1, 1):
        za, zb = sorted((15.6 * s, span * s))
        M.floor(wing, x1, za, zb, y, "deck:green")
        M.box(wing, x1 + 0.1, y - 0.3, y, za, zb, "white", "t" + ("n" if s > 0 else "f"))
        # Brackets that carry the wing: two plates with an opening, joined by a sloping one.
        root, tip = y - 3.9, y - 1.0
        for x in (x1 - 0.1, wing + 0.2):
            with M.at(AHEAD(x)):
                q = ccw([(-15 * s, root), (-span * s, tip), (-span * s, y - 0.3), (-15 * s, y - 0.3)])
                hole = ccw([(-16.0 * s, root + 1.35), (-18.9 * s, tip + 0.02), (-18.9 * s, y - 0.75), (-16.0 * s, y - 0.75)])
                M.plate(q, -0.1, 0.1, "white", [hole] if level < 2 else [])
        q = [(wing + 0.1, root, 15 * s), (x1 - 0.2, root, 15 * s), (x1 - 0.2, tip, span * s), (wing + 0.1, tip, span * s)]
        M.quad(*(q if s > 0 else q[::-1]), "white")
        q = [(wing + 0.1, tip, span * s), (x1 - 0.2, tip, span * s), (x1 - 0.2, y - 0.3, span * s), (wing + 0.1, y - 0.3, span * s)]
        M.quad(*(q if s > 0 else q[::-1]), "white")
        # Bulwark of the wing.
        line = [(x1, W * s), (x1, span * s), (wing, span * s), (wing, 15.6 * s)]
        for (xa, a), (xb, b) in zip(line, line[1:]):
            lo, hi = np.minimum((xa, a), (xb, b)), np.maximum((xa, a), (xb, b))
            # The one at the end of the wing reaches over the corners, the others stop before it.
            o, e = (0.05, 0.05) if a == b else (0.05, -0.05)
            M.box(lo[0] - o, hi[0] + o, y - 0.02, y + 1.15, lo[1] - e * (s < 0 or a == b), hi[1] + e * (s > 0 or a == b), "wall", "b")
            if level == 0:
                M.box(lo[0] - o - 0.06, hi[0] + o + 0.06, y + 1.15, y + 1.21, lo[1] - (0.11 if a == b else 0.0), hi[1] + (0.11 if a == b else 0.0), "grey", "", c=0.02)
        if level < 2:
            M.box(x1 - 0.95, x1 - 0.35, y, y + 1.2, 19.1 * s - 0.55, 19.1 * s + 0.55, "light-grey", "b", c=0.04)
            M.box(x1 - 0.8, x1 - 0.5, y + 1.2, y + 1.32, 19.1 * s - 0.45, 19.1 * s + 0.45, "black", "b")
            M.lathe([(0.12, 0), (0.12, 1.05), (0.2, 1.08), (0.2, 1.3), (0, 1.36)], (x1 - 2.0, y, 20.4 * s), "light-grey", 10)
            # Side light with its screen: green to starboard, red to port.
            M.box(x1 - 1.5, x1 + 0.3, y + 1.21, y + 1.9, 21.1 * s - 0.04, 21.1 * s + 0.04, "black", "b")
            M.lathe([(0, 0), (0.16, 0), (0.16, 0.08), (0.13, 0.08), (0.13, 0.36), (0.16, 0.36), (0.16, 0.44), (0, 0.46)], (x1 - 0.2, y + 1.24, 21.34 * s), "black", 10)
            M.lathe([(0.145, 0.08), (0.145, 0.36)], (x1 - 0.2, y + 1.24, 21.34 * s), "lamp-green" if s > 0 else "lamp-red", 10)
        if level == 0:
            searchlight(M, x1 - 0.5, y + 1.2, 20.6 * s, 20)
            with M.at(ASTERN(wing - 0.06, 18.0 * s, y + 0.62)):
                ring(M, "orange")
        M.rail([(x0 + 0.05, y, 15.5 * s), (wing, y, 15.5 * s)])
        if s < 0:
            M.stairs((x0 + 1.0, y, 10.4 * s), (x0 + 3.6, ROOF - 0.05, 10.4 * s), 0.7)
    M.rail([(x0 + 0.05, y, -15.5), (x0 + 0.05, y, 15.5)])
    if level == 0:
        # Canisters of inflatable rafts on their cradles.
        for s in (-1, 1):
            for k in (0, 1):
                M.lathe([(0, -0.75), (0.3, -0.72), (0.34, -0.6), (0.34, 0.6), (0.3, 0.72), (0, 0.75)], (x0 + 1.1 + k * 0.95, y + 0.62, 13.6 * s), "gelcoat", 12, "z")
                M.box(x0 + 0.85 + k * 0.95, x0 + 1.35 + k * 0.95, y, y + 0.34, 13.6 * s - 0.5, 13.6 * s + 0.5, "steelwork", "b")

    # Wheelhouse: sill, a band of windows that leans forward, head and roof.
    xa, xb = WHEEL["x"]
    sill, head, lean = y + 0.95, y + 2.42, 0.36
    tall = ROOF - 0.3
    with M.at(AHEAD(xb)):
        M.wall(-W, W, y, sill)
        M.wall(-W, W, head, tall, lean)
        n = 20
        u = np.linspace(-W, W, n + 1)
        for i in range(n):
            a, b = u[i] + 0.07, u[i + 1] - 0.07
            g = 0.03
            M.quad((a, sill + 0.05, g - 0.05), (b, sill + 0.05, g - 0.05), (b, head - 0.05, lean - 0.05), (a, head - 0.05, lean - 0.05), "glass")
            if level == 0 and i % 3 == 1:
                M.beam(((a + b) / 2, head - 0.03, lean + 0.02), ((a + b) / 2 - 0.4, sill + 0.35, 0.12), 0.025, 0.02, "black")
        for i in range(n + 1) if level < 2 else ():
            M.beam((u[i], sill, -0.03), (u[i], head, lean - 0.03), 0.14, 0.12, "white", (0, 0, 1))
        for v, z in ((sill, 0.0), (head, lean)):
            M.box(-W, W, v - 0.06, v + 0.06, z - 0.12, z + 0.04, "white", "lrn")
    for s, side in ((1, STARBOARD(W)), (-1, PORT(-W))):
        a, b = sorted((xa * s, xb * s))
        with M.at(side):
            M.wall(a, b, y, sill)
            M.wall(a, b, head, tall)
            ends = np.linspace(a, b, 9)
            for i in range(8):
                door = i == (2 if s > 0 else 5)
                M.quad((ends[i] + 0.06, sill, -0.05), (ends[i + 1] - 0.06, sill, -0.05), (ends[i + 1] - 0.06, head, -0.05), (ends[i] + 0.06, head, -0.05), "glass")
                if door:
                    M.door(ends[i] + 0.25, y + 0.08, 0.9, 2.0)
            for q in ends if level < 2 else ():
                M.box(q - 0.07, q + 0.07, sill, head, -0.06, 0.02, "white", "nbt")
            # The leaning front ends in a cheek.
            k = 1 if s > 0 else -1
            cheek = [(xb * s, sill, 0), ((xb + lean) * s, head, 0), ((xb + lean) * s, tall, 0), (xb * s, tall, 0)]
            M.quad(*(cheek if k > 0 else cheek[::-1]), "white")
    with M.at(ASTERN(xa)):
        M.wall(-W, W, y, tall)
        for u in (-12.6, -10.9, -9.2, 7.7, 9.4, 11.1):
            M.window(u, sill + 0.1, 1.45, 1.2)
        for u in (-6.9, 5.9):
            M.door(u, y + 0.08, 0.9, 2.0)
        if level == 0:
            for u in (-3.6, 2.2):
                M.quad((u, y + 0.9, 0.04), (u + 1.5, y + 0.9, 0.04), (u + 1.5, y + 2.1, 0.04), (u, y + 2.1, 0.04), "louvre")
    M.box(xa - 0.4, xb + 0.6, ROOF - 0.3, ROOF, -W - 0.4, W + 0.4, "white", "t")
    M.floor(xa - 0.4, xb + 0.6, -W - 0.4, W + 0.4, ROOF, "deck:green", 2.56)
    if level < 2:
        for lo, hi, z0, z1 in ((xa - 0.4, xb + 0.6, W + 0.32, W + 0.4), (xa - 0.4, xb + 0.6, -W - 0.4, -W - 0.32), (xa - 0.4, xa - 0.32, -W - 0.4, W + 0.4), (xb + 0.52, xb + 0.6, -W - 0.4, W + 0.4)):
            M.box(lo, hi, ROOF, ROOF + 0.12, z0, z1, "white", "b")


def ring(M, finish):
    """A lifebuoy on a wall."""
    n, m = 14, 6
    v, nn = [], []
    for i in range(n):
        a = 2 * np.pi * i / n
        for k in range(m):
            b = 2 * np.pi * k / m
            v.append(((0.3 + 0.07 * np.cos(b)) * np.cos(a), (0.3 + 0.07 * np.cos(b)) * np.sin(a), 0.07 + 0.07 * np.sin(b)))
            nn.append((np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)))
    faces = [(i * m + k, ((i + 1) % n) * m + k, ((i + 1) % n) * m + (k + 1) % m, i * m + (k + 1) % m) for i in range(n) for k in range(m)]
    M.add(v, faces, finish, nn)


def searchlight(M, x, y, z, deg=0):
    with M.at(turn(-deg, x, y, z)):
        M.lathe([(0.05, 0), (0.05, 0.32)], (0, 0, 0), "grey", 6)
        M.box(-0.03, 0.03, 0.3, 0.62, -0.22, -0.19, "grey")
        M.box(-0.03, 0.03, 0.3, 0.62, 0.19, 0.22, "grey")
        M.box(-0.03, 0.03, 0.28, 0.32, -0.22, 0.22, "grey")
        M.lathe([(0, -0.2), (0.1, -0.2), (0.17, -0.06), (0.18, 0.18), (0.165, 0.18), (0.165, 0.14)], (0, 0.58, 0), "light-grey", 14, "x")
        M.lathe([(0.165, 0.14), (0, 0.15)], (0, 0.58, 0), "lamp", 14, "x")


def lifeboat(M):
    """An enclosed boat for starboard in its davits. Origin on the boat deck, bow to +x."""
    level = M.level
    cy, cz, long = 1.7, 1.3, 4.5
    n = (19, 9, 5)[level]
    ts = np.sin(np.linspace(-np.pi / 2, np.pi / 2, n))
    # Half breadth against height: hull up to the gunwale, then the canopy that closes it.
    keel = [(0, 0.0), (0.5, 0.14), (0.86, 0.5), (0.98, 0.95), (1.0, 1.25)]
    roof = [(1.0, 1.25), (0.9, 1.42), (0.86, 1.95), (0.72, 2.28), (0.4, 2.46), (0, 2.5)]
    if level:
        keel, roof = [keel[k] for k in (0, 2, 4)], [roof[k] for k in (0, 2, 3, 5)]
    wide = lambda t: 1.45 * np.sqrt(np.maximum(0, 1 - np.abs(t) ** 2.8))  # noqa: E731
    for part, top in ((keel, False), (roof, True)):
        m = len(part)
        grid_ = np.zeros((n, m, 3))
        for i, t in enumerate(ts):
            sheer = 0.34 * abs(t) ** 2.6
            closed = np.sqrt(max(0.0, 1 - abs(t) ** 7))
            for k, (w, h) in enumerate(part):
                up = h + sheer if not top else 1.25 + sheer + (h - 1.25) * closed
                if not top:
                    up = h + sheer + 0.55 * abs(t) ** 5 * (1 - h / 1.25)
                grid_[i, k] = (long * t, cy + up, w * wide(t))
        gu, gv = np.gradient(grid_, axis=0), np.gradient(grid_, axis=1)
        nn = np.cross(gu, gv)
        nn[[0, -1]] = [[(-1, 0.1, 0.0)], [(1, 0.1, 0.0)]]
        nn /= np.maximum(np.linalg.norm(nn, axis=-1), 1e-9)[..., None]
        faces = [(i * m + k, (i + 1) * m + k, (i + 1) * m + k + 1, i * m + k + 1) for i in range(n - 1) for k in range(m - 1)]
        for side in (1, -1):
            flip = np.array([1, 1, side])
            M.add(grid_.reshape(-1, 3) * flip + [0, 0, cz], faces if side > 0 else [q[::-1] for q in faces], "orange", nn.reshape(-1, 3) * flip)
    for k in (-1, 1) if level < 2 else ():
        edge = [(long * t, cy + 1.25 + 0.34 * abs(t) ** 2.6, cz + k * (wide(t) + 0.02)) for t in ts[1:-1]]
        M.tube(edge, 0.075, "rubber", 6 if level == 0 else 3)
        for x in (-2.4, -1.45, -0.5, 0.45, 1.4, 2.35):
            z = cz + k * (0.885 * wide(x / long) + 0.012)
            q = [(x - 0.2, cy + 1.6, z), (x + 0.2, cy + 1.6, z), (x + 0.2, cy + 1.84, z - 0.012 * k), (x - 0.2, cy + 1.84, z - 0.012 * k)]
            M.quad(*(q if k > 0 else q[::-1]), "glass")
        if level == 0:
            # Line to hold on to, and a door.
            M.tube([(x, cy + 0.8 + 0.07 * (i % 2), cz + k * (0.985 * wide(x / long) + 0.02)) for i, x in enumerate(np.linspace(-3.2, 3.2, 13))], 0.014, "rope", 3)
            x, z = -3.25, cz + k * 0.885 * wide(-3.25 / long)
            M.box(x - 0.3, x + 0.3, cy + 1.5, cy + 2.05, min(z, z - 0.06 * k), max(z, z + 0.03 * k), "orange", "", c=0.03)
    M.box(-3.1, -2.1, cy + 2.35, cy + 2.95, cz - 0.42, cz + 0.42, "orange", "b", c=0.12)
    if level < 2:
        M.quad((-2.095, cy + 2.6, cz + 0.32), (-2.095, cy + 2.6, cz - 0.32), (-2.095, cy + 2.85, cz - 0.32), (-2.095, cy + 2.85, cz + 0.32), "glass")
    # Davits: frames on the deck, arms over the boat, falls and blocks.
    for x in (-3.0, 3.0):
        M.box(x - 0.2, x + 0.2, 0, 0.3, -1.7, 2.7, "white", "b")
        M.beam((x, 0.2, -1.6), (x, 5.2, -1.0), 0.28, 0.42, "white", (0, 0, 1))
        M.beam((x, 5.05, -1.2), (x, 5.5, 1.75), 0.28, 0.42, "white", ends=True)
        if level < 2:
            M.beam((x, 0.3, 0.7), (x, 3.6, -1.15), 0.18, 0.2, "white", (0, 0, 1))
            M.beam((x, 3.9, -1.1), (x, 5.15, 0.2), 0.16, 0.18, "white", (0, 0, 1))
            M.beam((x, 0.3, 2.5), (x, 1.95, 2.2), 0.18, 0.2, "white", (0, 0, 1))
            M.beam((x, 1.95, 2.2), (x, 1.8, 1.0), 0.16, 0.16, "rubber", ends=True)
            for q in (-0.09, 0.09):
                M.tube([(x + q, 5.4, cz), (x + q, cy + 2.75, cz)], 0.016, "cable", 4)
            M.box(x - 0.14, x + 0.14, cy + 2.4, cy + 2.8, cz - 0.12, cz + 0.12, "yellow", "")
            M.box(x - 0.16, x + 0.16, 5.2, 5.5, cz - 0.16, cz + 0.16, "grey", "")
    if level == 0:
        M.box(-0.9, 0.9, 0, 0.95, -1.95, -1.25, "steelwork", "b", c=0.06)
        M.lathe([(0, -0.5), (0.34, -0.5), (0.34, -0.45), (0.22, -0.45), (0.22, 0.45), (0.34, 0.45), (0.34, 0.5), (0, 0.5)], (0, 1.2, -1.6), "grey", 14, "x")
        M.tube([(-2.7, 5.1, -1.1), (2.7, 5.1, -1.1)], 0.05, "white", 6)


def funnel(M):
    level = M.level
    x0, x1 = CASING["x"]
    Z, top = CASING["z"], CASING["top"]
    for s, side in ((1, STARBOARD(Z)), (-1, PORT(-Z))):
        a, b = sorted((x0 * s, x1 * s))
        with M.at(side):
            M.wall(a, b, DECK, top, lines=FLOORS)
            for y in FLOORS[5:9]:
                if level < 2:
                    M.box(a, b, y - 0.05, y + 0.05, 0, 0.07, "white", "n")
            for u, v, w, h in ((a + 1.2, FLOORS[8] + 0.6, 2.6, 1.6), (a + 7.6, FLOORS[8] + 0.6, 2.6, 1.6), (a + 4.4, FLOORS[6] + 0.5, 3.2, 1.8)):
                M.quad((u, v, 0.04), (u + w, v, 0.04), (u + w, v + h, 0.04), (u, v + h, 0.04), "louvre")
                if level == 0:
                    for p in ((u - 0.08, u + w + 0.08, v - 0.08, v), (u - 0.08, u + w + 0.08, v + h, v + h + 0.08), (u - 0.08, u, v, v + h), (u + w, u + w + 0.08, v, v + h)):
                        M.box(p[0], p[1], p[2], p[3], 0, 0.1, "white", "n")
            M.door(a + 5.2, FLOORS[7] + 0.1)
            M.ladder(b - 1.1, FLOORS[4], top, cage=True)
    with M.at(AHEAD(x1)):
        M.wall(-Z, Z, DECK, top, lines=FLOORS, step=5)
    with M.at(ASTERN(x0)):
        M.wall(-Z, Z, DECK, top, lines=FLOORS, step=5)
        for u in (-5.4, 2.6):
            v = FLOORS[7] + 0.5
            M.quad((u, v, 0.04), (u + 2.8, v, 0.04), (u + 2.8, v + 1.7, 0.04), (u, v + 1.7, 0.04), "louvre")
    M.floor(x0 - 0.2, x1 + 0.2, -Z - 0.2, Z + 0.2, top, "deck:green")
    M.box(x0 - 0.2, x1 + 0.2, top - 0.25, top, -Z - 0.2, Z + 0.2, "white", "t")
    M.rail([(x0 - 0.1, top, -Z - 0.1), (x0 - 0.1, top, Z + 0.1), (x1 + 0.1, top, Z + 0.1), (x1 + 0.1, top, -Z - 0.1), (x0 - 0.1, top, -Z - 0.1)])
    # The funnel itself: rounded corners, a little narrower towards its dark top.
    per = (5, 3, 1)[level]

    def outline(y, grow=0.0):
        t = (y - top) / (44.4 - top)
        a0, a1, b = -98.7 + 0.9 * t - grow, -90.0 - 1.3 * t + grow, 3.7 - 0.5 * t + grow
        r_ = 1.3
        out, nn = [], []
        for cx, cz, d in ((a1 - r_, -b + r_, 0), (a0 + r_, -b + r_, 90), (a0 + r_, b - r_, 180), (a1 - r_, b - r_, 270)):
            for a in np.radians(np.linspace(d, d + 90, per + 1)):
                out.append((cx + r_ * np.cos(a), y, cz - r_ * np.sin(a)))
                nn.append((np.cos(a), 0.06, -np.sin(a)))
        return out, nn

    def skin(ya, yb, finish, ga=0.0, gb=0.0):
        a, na = outline(ya, ga)
        b, nb = outline(yb, gb)
        n = len(a)
        M.add(a + b, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], finish, na + nb)

    def lid(y, finish, g=0.0):
        a, _ = outline(y, g)
        M.add(a, [tuple(range(len(a)))], finish)

    skin(top, 42.6, "funnel")
    skin(42.6, 44.2, "black")
    skin(44.2, 44.2 + 0.16, "black", 0.16, 0.16)
    lid(44.36, "black", 0.16)
    skin(44.36, 45.1, "soot", -0.5, -0.5)
    lid(45.1, "soot", -0.5)
    if level < 2:
        skin(top, top + 0.16, "white", 0.1, 0.1)
        lid(top + 0.16, "white", 0.1)
        for s, side in ((1, STARBOARD(3.46)), (-1, PORT(-3.46))):
            with M.at(side):
                for x in (-96.6, -93.6):
                    u, v = x * s - 1.1, 39.6
                    M.quad((u, v, 0.1), (u + 2.2, v, 0.1), (u + 2.2, v + 1.9, 0.03), (u, v + 1.9, 0.03), "louvre:funnel")
    sides = (16, 8, 5)[level]
    M.lathe([(0.86, 0), (0.86, 1.0), (0.8, 1.0), (0.78, 0.5), (0, 0.5)], (-94.2, 45.0, 0), "soot", sides)
    for x, z, rr, h in ((-96.2, 0.9, 0.36, 0.95), (-96.2, -0.9, 0.36, 0.95), (-96.9, 0.0, 0.3, 0.8), (-92.4, 1.1, 0.24, 0.75), (-92.4, -1.1, 0.24, 0.75)) if level < 2 else ():
        with M.at(turn(14, x, 45.0, z, axis="z")):
            M.lathe([(rr, 0), (rr, h), (rr * 0.86, h), (rr * 0.8, 0.3), (0, 0.3)], (0, 0, 0), "soot", 10)


# ── Above the bridge ───────────────────────────────────────────────────────────
def tray(M, points, cables=3):
    """A cable tray on the deck with cables in it."""
    p = [np.array(q, float) for q in points]
    for a, b in zip(p, p[1:]):
        d = (b - a) / np.linalg.norm(b - a)
        s = np.cross(d, [0, 1, 0])
        for k in (-1, 1):
            M.beam(a + s * 0.11 * k + [0, 0.055, 0] - d * 0.11, b + s * 0.11 * k + [0, 0.055, 0] + d * 0.11, 0.012, 0.06, "galvanised")
        n = int(np.linalg.norm(b - a) / 0.3)
        for k in range(n + 1):
            q = a + d * np.linalg.norm(b - a) * k / max(1, n) + [0, 0.035, 0]
            M.beam(q - s * 0.11, q + s * 0.11, 0.03, 0.012, "galvanised")
        for k in range(int(np.linalg.norm(b - a) / 1.2) + 1):
            q = a + d * min(k * 1.2 + 0.2, np.linalg.norm(b - a))
            M.box(q[0] - 0.14, q[0] + 0.14, ROOF, ROOF + 0.03, q[2] - 0.14, q[2] + 0.14, "grey", "b")
    for k in range(cables):
        o = (k - (cables - 1) / 2) * 0.045
        line = []
        for i, q in enumerate(p):
            a = p[i] - p[i - 1] if i else p[1] - p[0]
            b = p[i + 1] - p[i] if i < len(p) - 1 else a
            na, nb = (np.cross(w / np.linalg.norm(w), [0, 1, 0]) for w in (a, b))
            corner = (na + nb) / (1 + na @ nb) * o
            if 0 < i < len(p) - 1:
                line += [q + corner - a / np.linalg.norm(a) * 0.09, q + corner, q + corner + b / np.linalg.norm(b) * 0.09]
            else:
                line.append(q + corner)
        M.tube(np.array(line) + [0, 0.055, 0], (0.013, 0.009, 0.011)[k % 3], "cable", 6)


def compass_deck(M):
    """Everything on the roof of the wheelhouse but the starboard antenna and the flat panel."""
    level = M.level
    y = ROOF
    xa, xb, W = WHEEL["x"][0] - 0.28, WHEEL["x"][1] + 0.48, WHEEL["z"] + 0.28
    sides = 8 if level == 0 else 3
    gate = (9.95, 10.85)
    M.rail([(xa, y, -gate[0]), (xa, y, W), (xb, y, W), (xb, y, -W), (xa, y, -W), (xa, y, -gate[1])], "white", 1.1, 1.35, sides, 3)
    mast(M)
    # The second antenna of the same kind, to port, always closed.
    with M.at(turn(0, TERMINAL[0], TERMINAL[1], -TERMINAL[2])):
        terminal_post(M)
        dome(M, inside=False)
    if level == 2:
        return
    # Standard compass on the middle line, forward.
    with M.at(turn(0, -73.0, y, 0)):
        M.lathe([(0.34, 0), (0.34, 0.05), (0.2, 0.07), (0.17, 0.75), (0.23, 0.82), (0.23, 1.05), (0.2, 1.2), (0.1, 1.32), (0, 1.34)], (0, 0, 0), "white", 16 if level == 0 else 8)
        for s in (-1, 1):
            M.lathe([(0, 0.8), (0.1, 0.84), (0.1, 0.96), (0, 1.0)], (0, 0, 0.34 * s), "steelwork", 10)
            M.beam((0, 0.9, 0.2 * s), (0, 0.9, 0.3 * s), 0.05, 0.05, "white")
    # Whip antennas on the rail, with insulators at their feet.
    for x, z, h in ((xa + 0.02, -6.0, 8.6), (xa + 0.02, 7.0, 8.6), (xb - 0.05, -W + 0.1, 6.2), (-78.6, -W, 6.2)):
        M.lathe([(0.045, 0), (0.045, 1.35)], (x, y, z), "white", 6)
        M.lathe([(0.055, 1.3), (0.06, 1.55), (0.035, 1.62)], (x, y, z), "grey", 8)
        M.tube([(x, y + 1.6, z), (x, y + 1.6 + h * 0.5, z), (x, y + 1.6 + h, z)], 0.02, "white", 5, taper=0.007)
    # Small safety antennas and receivers for position, each on a short pole at the rail.
    for s in (-1, 1):
        safety(M, -82.35, y, 12.9 * s)
    for x, z in ((-81.1, W - 0.08), (xb - 0.02, 8.4), (xb - 0.02, -5.2), (xa, 2.4)):
        M.lathe([(0.02, 0), (0.02, 1.42)], (x, y, z), "stainless", 6)
        M.lathe([(0, 1.40), (0.055, 1.41), (0.075, 1.45), (0.06, 1.51), (0.025, 1.54), (0, 1.545)], (x, y, z), "gelcoat", 14 if level == 0 else 7)
    # Box through which the cables go inside, vent, hatch, air conditioning, weather screen.
    M.box(-81.82, -81.38, y, y + 0.3, 5.3, 5.82, "white", "b", c=0.02)
    if level == 0:
        c = LAID["cable"]
        a, f_ = c["terminalToBridge"], c["flatToBridge"]
        up = lambda q: np.array([q[0], ROOF, q[2]])  # noqa: E731
        tray(M, [up(a[2]) + [-0.34, 0, 0], up(a[3]), up(a[4]) + [0, 0, 0.24]], 3)
        tray(M, [up(f_[1]) + [0, 0, -0.1], up(f_[2]), up(f_[3]), up(a[3]) + [0, 0, 0.12]], 2)
        tray(M, [(MAST_AT[0] - 0.68, ROOF, 0.3), (-81.6, ROOF, 0.3), (-81.6, ROOF, 5.28)], 3)
        tray(M, [(TERMINAL[0] - 0.34, ROOF, -9.0), (-81.6, ROOF, -9.0), (-81.6, ROOF, 0.18)], 3)
        for k in range(5):
            M.lathe([(0.026, 0), (0.026, 0.05), (0.018, 0.07)], (-81.72 + 0.06 * k, y + 0.17, 5.82), "galvanised", 8, "z")
    M.box(-82.4, -81.5, y, y + 0.5, -7.2, -6.3, "white", "b", c=0.03)
    M.box(-82.45, -81.45, y + 0.5, y + 0.56, -7.25, -6.25, "grey", "b", c=0.02)
    for z in (-3.6, -5.0):
        M.box(-82.5, -81.9, y + 0.12, y + 0.98, z - 0.5, z + 0.5, "light-grey", "", c=0.03)
        if level == 0:
            with M.at(AHEAD(-81.9, z - 0.12, y + 0.55)):
                M.lathe([(0.34, 0), (0.34, 0.03), (0.31, 0.03), (0.31, 0.005)], (0, 0, 0), "grey", 16, "z")
                M.lathe([(0.31, 0.006), (0, 0.006)], (0, 0, 0), "dark", 16, "z")
                for k in range(1, 5):
                    M.lathe([(0.31 * k / 5 + 0.006, 0.025), (0.31 * k / 5 - 0.006, 0.025)], (0, 0, 0), "grey", 16, "z")
            for q in (-0.4, 0.4):
                M.box(-82.5, -81.9, y, y + 0.12, z + q - 0.03, z + q + 0.03, "galvanised", "b")
    roof_things(M)
    vent(M, -75.2, y, 5.4, 0.8, 0.16, "white")
    vent(M, -75.2, y, -7.0, 0.8, 0.16, "white")
    with M.at(turn(0, -73.4, y, -11.2)):
        M.lathe([(0.04, 0), (0.04, 1.2)], (0, 0, 0), "white", 6)
        for k in range(6 if level == 0 else 1):
            h = 1.2 + 0.085 * k
            M.box(-0.2, 0.2, h, h + (0.06 if level == 0 else 0.5), -0.2, 0.2, "white", "", c=0.01)
    for s in (-1, 1):
        searchlight(M, xb - 0.15, y + 1.12, 11.4 * s, 8 * s)
        # Deck lights that look down on the cargo.
        for z in (3.2, 12.2):
            M.box(xb + 0.0, xb + 0.22, y + 0.75, y + 1.0, z * s - 0.2, z * s + 0.2, "grey", "", c=0.02)
            q = [(xb + 0.225, y + 0.78, z * s + 0.17), (xb + 0.225, y + 0.78, z * s - 0.17), (xb + 0.225, y + 0.97, z * s - 0.17), (xb + 0.225, y + 0.97, z * s + 0.17)]
            M.quad(*q, "lamp")


def roof_things(M):
    """What else collects on such a roof: a small television dome, pipes, hatch, poles, boxes."""
    y = ROOF
    level = M.level
    n = (40, 14)[level]
    # Receive-only dome for television, forward on the port side.
    with M.at(turn(0, -74.4, y, -10.4)):
        M.lathe([(0.2, 0), (0.2, 0.015), (0.07, 0.015), (0.07, 1.3), (0.2, 1.32), (0.2, 1.34)], (0, 0, 0), "white", 14 if level == 0 else 6)
        a = np.radians(np.linspace(0, 90, 10 if level == 0 else 4))
        cap = [(0.42 * np.cos(q), 1.83 + 0.43 * np.sin(q)) for q in a]
        M.lathe([(0.19, 1.34), (0.36, 1.35), (0.425, 1.4), (0.43, 1.45), (0.425, 1.46), *cap[:-1], (0, 2.26)], (0, 0, 0), "gelcoat", n, soft=0.6)
        for k in range(3):
            d = np.array([np.cos(np.radians(60 + 120 * k)), 0, np.sin(np.radians(60 + 120 * k))])
            M.tube([d * 0.06 + [0, 0.8, 0], d * 0.6], 0.022, "white", 6 if level == 0 else 3)
    # Pole with a cross-arm: receivers for text messages, position and ship reports.
    with M.at(turn(0, -82.3, y, 3.4)):
        M.lathe([(0.1, 0), (0.1, 0.012), (0.035, 0.012), (0.035, 2.6), (0, 2.6)], (0, 0, 0), "white", 10 if level == 0 else 5)
        M.beam((0, 2.45, -0.75), (0, 2.45, 0.75), 0.04, 0.04, "white", ends=True)
        for z, h, rr in ((-0.7, 1.25, 0.014), (-0.25, 0.75, 0.02), (0.7, 1.6, 0.012)):
            M.lathe([(0.03, 0), (0.03, 0.1), (rr, 0.12), (rr * 0.8, h), (0, h)], (0, 2.47, z), "white", 8 if level == 0 else 4)
        M.lathe([(0, 0), (0.06, 0.01), (0.075, 0.05), (0.05, 0.11), (0, 0.13)], (0, 2.47, 0.25), "gelcoat", 14 if level == 0 else 6)
    # Hatch to the space above the ceiling, lockers, a drain pipe round the edge, fire main.
    M.box(-74.4, -73.5, y, y + 0.32, 2.2, 3.1, "white", "b", c=0.03)
    M.box(-74.45, -73.45, y + 0.32, y + 0.38, 2.15, 3.15, "grey", "b", c=0.02)
    M.box(-71.9, -71.4, y, y + 0.7, -3.9, -2.8, "white", "b", c=0.03)
    if level:
        return
    for x, z in ((-73.95, 2.1), (-73.95, 3.2)):
        M.box(x - 0.05, x + 0.05, y + 0.2, y + 0.36, z - 0.03, z + 0.03, "stainless", "")
    M.tube([(-83.0, y + 0.1, -12.9), (-83.0, y + 0.1, 5.0)], 0.03, "red", 6)
    M.tube([(-83.0, y + 0.1, 5.0), (-83.0, y + 0.62, 5.0), (-82.9, y + 0.62, 5.0)], 0.03, "red", 6)
    M.lathe([(0.05, 0), (0.05, 0.1), (0.07, 0.1), (0.07, 0.14), (0, 0.14)], (-82.9, y + 0.62, 5.0), "bronze", 10, "x")
    for z in np.arange(-12.4, 5, 1.6):
        M.box(-83.04, -82.96, y, y + 0.08, z - 0.02, z + 0.02, "grey", "b")
    # Goosenecks of the tank vents, deck sockets, floodlights at the foot of the mast.
    for x, z in ((-72.4, 5.9), (-72.4, 6.3), (-76.0, -12.6)):
        M.tube([(x, y, z), (x, y + 0.5, z), (x + 0.06, y + 0.6, z), (x + 0.17, y + 0.6, z), (x + 0.22, y + 0.5, z), (x + 0.22, y + 0.42, z)], 0.035, "white", 8)
    for x, z in ((-78.9, 3.9), (-77.2, -3.4), (-74.8, 9.2), (-80.9, -11.8)):
        M.lathe([(0.06, 0), (0.06, 0.16), (0.075, 0.17), (0.075, 0.2), (0, 0.21)], (x, y, z), "grey", 10)
    for s in (-1, 1):
        M.box(-78.75, -78.55, y + 2.4, y + 2.6, 0.5 * s - 0.15, 0.5 * s + 0.15, "grey", "", c=0.02)
        M.quad((-78.545, y + 2.42, 0.5 * s + 0.13), (-78.545, y + 2.42, 0.5 * s - 0.13), (-78.545, y + 2.58, 0.5 * s - 0.13), (-78.545, y + 2.58, 0.5 * s + 0.13), "lamp")
        M.beam((-79.4, y + 2.5, 0.3 * s), (-78.7, y + 2.5, 0.5 * s), 0.04, 0.04, "white")
    # Cables up the mast, in clips, and their boxes.
    for k, z in enumerate((-0.1, -0.05, 0.0, 0.05, 0.1)):
        M.tube([(-79.6 + 0.3 + z, y + 0.06, 0.42), (-79.6 + z, y + 0.2, 0.395), (-79.6 + z * 0.8, y + 7.2, 0.255)], (0.014, 0.01, 0.016, 0.01, 0.012)[k], "cable", 5)
    for h in np.arange(0.8, 7, 0.9):
        w = 0.4 - 0.0205 * h
        M.box(-79.76, -79.44, y + h, y + h + 0.03, w - 0.02, w + 0.02, "stainless", "")
    M.box(-79.8, -79.4, y + 1.25, y + 1.75, -0.56, -0.36, "light-grey", "", c=0.02)
    M.box(-79.75, -79.45, y + 2.0, y + 2.35, -0.5, -0.33, "light-grey", "", c=0.02)


def safety(M, x, y, z):
    """Small round antenna for narrow-band safety messages."""
    M.lathe([(0.024, 0), (0.024, 1.5)], (x, y, z), "stainless", 8)
    M.lathe([(0, 1.47), (0.045, 1.47), (0.05, 1.52), (0.083, 1.53), (0.085, 1.56), (0.083, 1.585), (0.07, 1.63), (0.04, 1.66), (0, 1.67)], (x, y, z), "gelcoat", 20 if M.level == 0 else 8)
    if M.level == 0:
        M.tube([(x, y + 1.46, z + 0.03), (x, y + 1.3, z + 0.045), (x, y + 0.2, z + 0.034), (x, y, z + 0.034)], 0.006, "cable", 5)


def mast(M):
    """Main mast: a plated post that tapers, platforms for the two radars, yard with lights."""
    level = M.level
    x, y, _ = MAST_AT
    s0, s1 = (0.46, 0.38), (0.25, 0.22)
    ya, yb = y, 51.0
    ring_ = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    at = lambda h: [s0[k] + (s1[k] - s0[k]) * (h - ya) / (yb - ya) for k in (0, 1)]  # noqa: E731
    c = 0.08
    v = []
    for h in (ya, yb):
        a, b = at(h)
        for i, j in ring_:
            # Chamfered corners.
            pair = [(i * (a - c), j * b), (i * a, j * (b - c))]
            v += [(x + p, h, q) for p, q in (pair if i * j < 0 else pair[::-1])]
    n = 8
    M.add(v, [(i + 8, (i + 1) % n + 8, (i + 1) % n, i) for i in range(n)], "white")
    M.box(x - 0.68, x + 0.68, y, y + 0.05, -0.6, 0.6, "white", "b", c=0.01)
    for py, reach, w, at_ in ((47.1, RADAR_S[0] + 0.55 - x, 0.62, RADAR_S), (49.9, RADAR_X[0] + 0.45 - x, 0.5, RADAR_X)):
        front = x + reach
        M.box(x, front, py - 0.1, py, -w, w, "white", "", c=0.02)
        for s in (-1, 1) if level < 2 else ():
            q = [(x + 0.4, py - 1.1), (front - 0.35, py - 0.1), (x + 0.4, py - 0.1)]
            M.add([(a, b, s * 0.26) for a, b in q], [(0, 1, 2)], "white", both=0.02)
        if level < 2 and at_ is RADAR_S:
            M.rail([(x + 0.5, py, -w + 0.04), (front - 0.05, py, -w + 0.04)], "white", 0.9, 1.1, 6 if level == 0 else 3, 2, 0.016)
        # Gear case of the radar; the scanner turns above it.
        h = at_[1] - 0.12 - py
        M.box(at_[0] - 0.24, at_[0] + 0.24, py, py + h * 0.8, -0.2, 0.2, "gelcoat", "b", c=0.05)
        M.lathe([(0.15, h * 0.8), (0.11, h), (0, h)], (at_[0], py, 0), "gelcoat", 14 if level == 0 else 6)
        if level == 0:
            M.box(at_[0] - 0.3, at_[0] + 0.3, py, py + 0.03, -0.26, 0.26, "grey", "b")
            M.tube([(at_[0] - 0.24, py + 0.1, 0.05), (at_[0] - 0.5, py + 0.04, 0.05), (x + 0.4, py + 0.04, 0.05)], 0.014, "cable", 5)
    # Yard with signal lamps and flag lines.
    yy = 51.0
    M.beam((x, yy, -2.9), (x, yy, 2.9), 0.14, 0.14, "white", ends=True)
    if level < 2:
        for s in (-1, 1):
            M.beam((x, yy - 0.05, s * 1.9), (x, yy - 1.2, s * 0.25), 0.07, 0.07, "white")
            M.tube([(x - 0.1, yy, s * 2.5), (x - 2.6, y + 1.1, s * 3.0)], 0.006, "rope", 3)
            for k, (z, finish) in enumerate(((1.1, "lamp-red"), (2.0, "lamp"), (2.75, "lamp-red"))):
                nav_light(M, x, yy + 0.07, z * s, finish)
            # Legs that steady the post.
            M.tube([(x - 0.3, 48.2, 0.2 * s), (-82.5, y, 1.7 * s)], 0.07, "white", 8 if level == 0 else 4)
        M.beam((x - 0.1, 49.3, -1.35), (x - 0.1, 49.3, 1.35), 0.09, 0.09, "white", ends=True)
        for z, finish in ((-1.25, "lamp"), (-0.8, "lamp-red"), (0.8, "lamp-green"), (1.25, "lamp")):
            nav_light(M, x - 0.1, 49.35, z, finish)
        M.lathe([(0.12, 0), (0.1, 1.6), (0.06, 1.7), (0.045, MAST_TOP - yb - 0.4)], (x, yb, 0), "white", 8)
        M.beam((x - 0.5, 52.6, 0), (x + 0.75, 52.6, 0), 0.06, 0.06, "white", ends=True)
        nav_light(M, x + 0.72, 52.63, 0, "lamp")
        # Wind: cups and vane at the end of the pole.
        M.lathe([(0.03, 0), (0.05, 0.05), (0.05, 0.14), (0, 0.16)], (x - 0.48, 52.63, 0), "black", 8)
        for k in range(3):
            a = np.radians(120 * k)
            p = np.array([x - 0.48 + 0.13 * np.cos(a), 52.83, 0.13 * np.sin(a)])
            M.beam((x - 0.48, 52.83, 0), p, 0.01, 0.01, "black")
            M.lathe([(0, -0.03), (0.03, -0.01), (0.03, 0.03)], p, "black", 6)
        with M.at(ASTERN(x - 0.4, 0)):
            M.ladder(0, y + 0.2, 50.8, 0.16, cage=True)
        # Horn on the front of the post.
        M.lathe([(0.1, 0), (0.07, 0.1), (0.07, 0.5), (0.1, 0.75), (0.2, 0.92)], (x + 0.34, 48.9, 0), "red", 12, "x")
        M.lathe([(0.19, 0.9), (0.0, 0.5)], (x + 0.34, 48.9, 0), "dark", 12, "x")
        for s in (-1, 1):
            M.lathe([(0.03, 0), (0.03, 0.3), (0.022, 0.32), (0.016, 1.5), (0, 1.5)], (x, yy + 0.05, s * 1.55), "white", 6)
    M.lathe([(0.02, 0), (0.008, 0.4), (0, 0.4)], (x, MAST_TOP - 0.4, 0), "white", 5)


def nav_light(M, x, y, z, finish):
    M.lathe([(0, 0), (0.09, 0), (0.09, 0.07), (0.07, 0.07), (0.07, 0.24), (0.09, 0.24), (0.09, 0.29), (0.03, 0.33), (0, 0.33)], (x, y, z), "black", 10 if M.level == 0 else 5)
    M.lathe([(0.078, 0.07), (0.078, 0.24)], (x, y, z), finish, 10 if M.level == 0 else 5)


def radar(M, width, big):
    """The turning beam of a radar, around its axis."""
    h, d = (0.3, 0.34) if big else (0.17, 0.2)
    n = 14 if M.level == 0 else 8
    M.lathe([(0.1, -0.12), (0.1, 0.0), (0, 0.0)], (0, 0, 0), "gelcoat", n)
    M.box(-0.16, 0.16, 0.0, 0.08, -0.3, 0.3, "gelcoat", "b", c=0.02)
    # Front flat for the opening, back rounded; the opening looks to +x.
    prof = [(d * 0.45, 0.0), (d * 0.45, h), (-d * 0.2, h), (-d * 0.5, h * 0.72), (-d * 0.5, h * 0.28), (-d * 0.2, 0.0)]
    y0 = 0.08
    v = [(a, y0 + b, z) for z in (-width / 2, width / 2) for a, b in prof]
    m = len(prof)
    M.add(v, [(i, (i + 1) % m, (i + 1) % m + m, i + m) for i in range(m)], "gelcoat")
    M.add(v, [tuple(range(m))[::-1], tuple(range(m, 2 * m))], "grey")
    if M.level == 0:
        M.quad((d * 0.45 + 0.004, y0 + h * 0.2, width / 2 - 0.05), (d * 0.45 + 0.004, y0 + h * 0.2, -width / 2 + 0.05), (d * 0.45 + 0.004, y0 + h * 0.8, -width / 2 + 0.05), (d * 0.45 + 0.004, y0 + h * 0.8, width / 2 - 0.05), "light-grey")


# ── The antenna that the story goes to ─────────────────────────────────────────
PAN = 0.11  # height of the fixed floor of the dome
FOCUS = 0.37
VERTEX = 0.105  # of the reflector, in front of the crossing of the axes


def bolts(M, n, radius, at, finish="stainless", size=0.011, axis="y", start=0.0):
    if M.level:
        return
    for k in range(n):
        a = 2 * np.pi * k / n + start
        q = [0, 0, 0]
        i, j = {"y": (0, 2), "x": (1, 2), "z": (0, 1)}[axis]
        q[i], q[j] = radius * np.cos(a), radius * np.sin(a)
        M.lathe([(size, 0), (size, size * 0.9), (0, size * 0.95)], np.add(at, q), finish, 6, axis)


def terminal_post(M):
    """Post with three braces, flange and the fixed floor of the dome. Origin on the flange."""
    level = M.level
    n = (24, 10, 6)[level]
    foot = -POST
    M.lathe([(0.11, foot), (0.11, -0.02)], (0, 0, 0), "white", n)
    M.lathe([(0.25, foot), (0.25, foot + 0.02), (0.11, foot + 0.02)], (0, 0, 0), "white", n)
    M.lathe([(0.11, -0.03), (0.26, -0.03), (0.26, 0.0), (0, 0.0)], (0, 0, 0), "white", n)
    # Floor of the dome: a shallow tray of the same white laminate.
    M.lathe([(0.24, 0.0), (0.36, 0.005), (0.6, 0.035), (0.672, 0.062), (0.689, 0.085), (0.689, PAN - 0.012), (0.684, PAN), (0.64, PAN), (0.61, 0.075), (0.3, 0.06), (0, 0.06)], (0, 0, 0), "gelcoat", (64, 24, 10)[level])
    for k in range(3):
        a = np.radians(90 + 120 * k)
        d = np.array([np.cos(a), 0, np.sin(a)])
        up, down = d * 0.1 + [0, -0.72, 0], d * 1.28 + [0, foot + 0.03, 0]
        M.tube([up, down], 0.04, "white", (12, 6, 4)[level])
        if level == 0:
            M.lathe([(0.1, foot), (0.1, foot + 0.02), (0.04, foot + 0.05)], d * 1.28, "white", 16)
            bolts(M, 4, 0.075, d * 1.28 + [0, foot + 0.02, 0])
    if level:
        return
    # Gussets below the flange and above the foot.
    for k in range(6):
        with M.at(turn(60 * k + 30)):
            M.plate([(0.105, -0.17), (0.12, -0.17), (0.235, -0.03), (0.105, -0.03)], -0.005, 0.005, "white")
            M.plate([(0.105, foot + 0.02), (0.23, foot + 0.02), (0.12, foot + 0.16), (0.105, foot + 0.16)], -0.005, 0.005, "white")
    bolts(M, 8, 0.2, (0, foot + 0.02, 0), size=0.016)
    # Closed hatch in the floor, seen from below, and its catch.
    M.lathe([(0, -0.004 + 0.02), (0.11, 0.02), (0.12, 0.028)][::-1], (-0.0, 0.0, 0.44), "gelcoat", 20)
    # Steps on the post for the technician, cable pipe with clamps, junction box.
    for k, h in enumerate(np.arange(foot + 0.45, -0.75, 0.3)):
        side = 1 if k % 2 else -1
        with M.at(turn(180)):
            M.tube([(0.1, h, side * 0.05), (0.14, h, side * 0.1), (0.14, h, side * 0.25), (0.14, h + 0.04, side * 0.265)], 0.01, "galvanised", 6)
    with M.at(turn(150)):
        for k, z in enumerate((-0.035, 0.0, 0.035)):
            M.tube([(0.2, 0.004, z), (0.2, -0.08, z), (0.13, -0.2, z), (0.13, foot + 0.12, z), (0.17, foot + 0.07, z), (0.34, foot + 0.06, z)], (0.013, 0.013, 0.009)[k], "cable", 8)
        for h in np.arange(foot + 0.4, -0.3, 0.42):
            M.box(0.105, 0.15, h, h + 0.025, -0.06, 0.06, "stainless", "", c=0.004)
    with M.at(turn(35)):
        M.box(0.115, 0.23, -1.55, -1.22, -0.12, 0.12, "light-grey", "", c=0.012)
        M.box(0.23, 0.238, -1.535, -1.235, -0.105, 0.105, "light-grey", "l", c=0.004)
        for z in (-0.07, 0.0, 0.07):
            M.lathe([(0.017, -0.035), (0.017, 0)], (0.17, -1.55, z), "cable", 8)
            M.tube([(0.17, -1.58, z), (0.17, -1.72, z), (0.12, -1.85, z * 0.4)], 0.008, "cable", 6)
    bolts(M, 12, 0.235, (0, 0.0, 0), size=0.012)


def dome(M, inside=True):
    """The white cover: a short cylinder that goes over into a half sphere. Origin on the flange."""
    level = M.level
    R, top = DOME["diameter"] / 2, DOME["height"]
    n, k = ((72, 14), (28, 7), (10, 4))[level]
    mid = top - R * 0.985
    a = np.radians(np.linspace(0, 90, k + 1))
    round_ = [(R * 0.985 * np.cos(q), mid + (top - mid) * np.sin(q)) for q in a]
    round_[-1] = (0, top)
    M.lathe([(R - 0.012, PAN + 0.002), (R + 0.0, PAN + 0.006), (R, PAN + 0.05), (R - 0.012, PAN + 0.062), (R - 0.006, PAN + 0.1), *round_], (0, 0, 0), "gelcoat", n, soft=0.72)
    if level == 0:
        bolts(M, 16, R - 0.004, (0, PAN + 0.026, 0), size=0.012, start=0.1)
    if inside:
        s = R - 0.016
        inner = [(s, PAN + 0.002), (s - 0.002, PAN + 0.2), *[(p * (s - 0.004) / (R * 0.985), q - 0.014) for p, q in round_]]
        inner[-1] = (0, top - 0.016)
        M.lathe(inner[::-1], (0, 0, 0), "gelcoat-inside", (48, 20, 8)[level])
        M.lathe([(s, PAN + 0.002), (R - 0.012, PAN + 0.002)], (0, 0, 0), "gelcoat", (48, 20, 8)[level])


def dish_azimuth(M):
    """Turntable and column, around the upright axis. Origin on the flange, dish to +x."""
    level = M.level
    if level == 2:
        M.box(-0.34, -0.2, 0.06, AXIS, -0.07, 0.07, "cast", "b")
        return
    n = (40, 14)[level]
    M.lathe([(0.19, 0.06), (0.19, 0.1), (0.165, 0.11), (0.165, 0.15)], (0, 0, 0), "cast", n)
    # Toothed ring and belt of the drive.
    M.lathe([(0.21, 0.15), (0.215, 0.153), (0.215, 0.183), (0.21, 0.186), (0.15, 0.186)], (0, 0, 0), "rubber", n)
    M.lathe([(0.15, 0.186), (0.27, 0.19), (0.275, 0.2), (0.27, 0.212), (0, 0.212)], (0, 0, 0), "light-grey", n)
    M.lathe([(0.04, 0.212), (0.04, 0.24), (0.03, 0.25), (0, 0.25)], (0, 0, 0), "aluminium", 16)
    # Column behind the dish: a cast arm, wide at its foot, that holds the bearing of the second axis.
    foot = [(-0.36, 0.212), (-0.13, 0.212), (-0.2, 0.34), (-0.235, 0.52), (-0.245, AXIS - 0.07), (-0.345, AXIS - 0.07), (-0.36, 0.52)]
    M.plate(ccw(foot), -0.075, 0.075, "cast")
    if level == 0:
        for s in (-1, 1):
            # Ribs and a pocket, as in a casting.
            M.plate(ccw([(-0.335, 0.27), (-0.22, 0.27), (-0.255, 0.5), (-0.335, 0.5)]), s * 0.077 - 0.001, s * 0.077 + 0.001, "dark")
            M.beam((-0.33, 0.28, s * 0.079), (-0.25, 0.49, s * 0.079), 0.012, 0.01, "cast", (0, 0, 1))
            M.plate(ccw([(-0.33, 0.212), (-0.17, 0.212), (-0.24, 0.3), (-0.33, 0.3)]), s * 0.13 - 0.006, s * 0.13 + 0.006, "cast")
            M.plate(ccw([(-0.335, 0.55), (-0.262, 0.55), (-0.262, 0.68), (-0.335, 0.68)]), s * 0.077 - 0.001, s * 0.077 + 0.001, "dark")
    # Housing of the bearing: its axis points forward.
    M.lathe([(0, -0.37), (0.062, -0.37), (0.07, -0.362), (0.07, -0.232), (0.05, -0.228), (0.05, -0.21), (0, -0.21)], (0, AXIS, 0), "cast", (24, 10)[level], "x")
    if level:
        M.box(-0.2, 0.02, 0.212, 0.33, 0.1, 0.24, "light-grey", "b")
        return
    bolts(M, 6, 0.045, (-0.378, AXIS, 0), axis="x", size=0.007)
    # Motor of the azimuth drive with its small wheel.
    M.box(-0.06, 0.06, 0.225, 0.36, -0.245, -0.125, "black", "b", c=0.012)
    M.lathe([(0.028, 0.15), (0.028, 0.21)], (0, 0, -0.232), "aluminium", 14)
    M.lathe([(0.04, 0.36), (0.04, 0.39), (0, 0.392)], (0, 0, -0.185), "black", 14)
    # Electronics: control unit and supply, with fins, on both sides of the column.
    for z0, z1, x0, x1, h in ((0.105, 0.225, -0.2, 0.06, 0.13), (-0.235, -0.115, -0.27, -0.09, 0.15)):
        M.box(x0, x1, 0.213, 0.213 + h, z0, z1, "light-grey", "b", c=0.008)
        for k in range(9):
            q = x0 + 0.02 + (x1 - x0 - 0.04) * k / 8
            M.box(q - 0.003, q + 0.003, 0.213 + h, 0.213 + h + 0.016, z0 + 0.012, z1 - 0.012, "light-grey", "b")
    for k, z in enumerate((0.13, 0.155, 0.18, 0.205)):
        M.lathe([(0.009, -0.222), (0.009, -0.2)], (0, 0.255, z), "stainless", 8, "x")
        if k < 3:
            M.tube([(-0.222, 0.255, z), (-0.27, 0.262, z * 0.9), (-0.33, 0.32, 0.1 - 0.012 * k), (-0.372, 0.42, 0.05 - 0.022 * k), (-0.372, 0.62, 0.035 - 0.022 * k), (-0.36, AXIS - 0.085, 0.03 - 0.022 * k)], 0.0055, "cable", 6)
    M.tube([(0.02, 0.245, 0.0), (0.05, 0.3, 0.02), (0.03, 0.3, 0.08), (0.0, 0.26, 0.104)], 0.0065, "cable", 6)


def dish_level(M):
    """Fork that rolls about the axis to the front and holds the axis across. Origin at the crossing."""
    level = M.level
    z0 = 0.262
    if level == 2:
        return M.box(-0.2, -0.15, -0.05, 0.05, -z0, z0, "cast")
    n = (20, 8)[level]
    M.lathe([(0.048, -0.212), (0.048, -0.185)], (0, 0, 0), "stainless", n, "x")
    M.box(-0.19, -0.145, -0.055, 0.055, -z0 - 0.02, z0 + 0.02, "cast", "", c=0.008)
    for s in (-1, 1):
        a, b = sorted((s * (z0 - 0.012), s * (z0 + 0.018)))
        M.plate(ccw([(-0.17, -0.055), (0.0, -0.05), (0.035, -0.035), (0.05, 0.0), (0.035, 0.035), (0.0, 0.05), (-0.17, 0.055)]), a, b, "cast")
        M.lathe([(0, 0), (0.034, 0), (0.034, 0.012), (0.026, 0.018), (0, 0.018)] if s > 0 else [(0, -0.018), (0.026, -0.018), (0.034, -0.012), (0.034, 0), (0, 0)], (0, 0, b if s > 0 else a), "stainless", n, "z")
    if level:
        return
    # Motor of the elevation drive on the arm, and that of the roll at the back.
    M.box(-0.145, -0.075, -0.125, -0.03, 0.175, 0.245, "black", "", c=0.008)
    M.lathe([(0.02, 0.15), (0.02, 0.176)], (-0.11, -0.078, 0), "aluminium", 14, "z")
    M.box(-0.145, -0.06, 0.02, 0.085, -0.24, -0.16, "light-grey", "", c=0.006)
    M.lathe([(0.1, -0.206), (0.105, -0.203), (0.105, -0.195), (0.1, -0.192), (0.05, -0.192)], (0, 0, 0), "rubber", 32, "x")
    for k in range(4):
        z = (-0.2, -0.09, 0.09, 0.2)[k]
        bolts(M, 1, 0, (-0.145, 0.0, z), axis="x", size=0.008)


def dish_elevation(M):
    """Reflector with its feed and everything that tips with it. Origin at the crossing, 0° to +x."""
    level = M.level
    R = 1.05 / 2
    n, k = ((80, 12), (28, 5), (12, 2))[level]
    rr = np.linspace(0.0, R, k + 1)
    front = [(q, VERTEX + q * q / (4 * FOCUS)) for q in rr]
    edge = front[-1][1]
    # Front: from the rim to the middle, the reflecting side.
    v, nn = [], []
    for q, x in front:
        for a in 2 * np.pi * np.arange(n) / n:
            v.append((x, q * np.cos(a), q * np.sin(a)))
            m = np.array([1.0, -q / (2 * FOCUS) * np.cos(a), -q / (2 * FOCUS) * np.sin(a)])
            nn.append(m / np.linalg.norm(m))
    faces = [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(k) for j in range(n)]
    M.add(v, faces, "dish", nn)
    back = [(p - 0.012 if i else p, q, w) for i, (p, q, w) in enumerate(v)]
    back = np.array(v) - np.array(nn) * 0.012
    M.add(back, [q[::-1] for q in faces], "dish-back", -np.array(nn))
    # Rolled rim.
    M.lathe([(R - 0.004, edge - 0.018), (R + 0.008, edge - 0.012), (R + 0.01, edge - 0.002), (R + 0.002, edge + 0.004), (R - 0.002, edge)], (0, 0, 0), "dish", n, "x", soft=0.3)
    if level == 2:
        return
    # Feed: a slim tube from the middle, a cone of plastic, and the plate that throws the waves back.
    m = (28, 8)[level]
    M.lathe([(0.06, VERTEX - 0.004), (0.058, VERTEX + 0.012), (0.034, VERTEX + 0.016), (0.03, VERTEX + 0.034), (0.02, VERTEX + 0.036), (0.02, VERTEX + 0.3)], (0, 0, 0), "aluminium", m, "x")
    M.lathe([(0.02, VERTEX + 0.285), (0.026, VERTEX + 0.287), (0.026, VERTEX + 0.318), (0.052, VERTEX + 0.352), (0.052, VERTEX + 0.357)], (0, 0, 0), "gelcoat", m, "x")
    M.lathe([(0.052, VERTEX + 0.355), (0.057, VERTEX + 0.357), (0.057, VERTEX + 0.365), (0.053, VERTEX + 0.369), (0, VERTEX + 0.37)], (0, 0, 0), "dish-back", m, "x")
    if level == 0:
        for q in (0.11, 0.2):
            M.lathe([(0.02, VERTEX + q), (0.024, VERTEX + q + 0.001), (0.024, VERTEX + q + 0.009), (0.02, VERTEX + q + 0.01)], (0, 0, 0), "stainless", m, "x")
        bolts(M, 6, 0.046, (VERTEX + 0.012, 0, 0), axis="x", size=0.005)
    # Back frame: ring, hub, shaft across, ribs.
    M.lathe([(0, 0.052), (0.1, 0.052), (0.1, 0.085), (0.06, VERTEX - 0.004)], (0, 0, 0), "cast", m, "x", soft=0.5)
    M.tube([(0, 0, -0.246), (0, 0, 0.246)], 0.02, "stainless", m // 2, caps=True)
    for s in (-1, 1):
        a, b = sorted((s * 0.075, s * 0.095))
        M.plate(ccw([(-0.045, -0.04), (0.07, -0.085), (0.085, -0.085), (0.085, 0.085), (0.07, 0.085), (-0.045, 0.04)]), a, b, "cast")
    if level:
        M.box(0.0, 0.1, -0.33, -0.2, -0.1, 0.1, "light-grey")
        return
    deep = lambda q: VERTEX + q * q / (4 * FOCUS) - 0.013  # noqa: E731
    for j in range(8):
        with M.at(turn(45 * j + 22.5, axis="x")):
            q = np.linspace(0.07, 0.43, 5)
            line = [(deep(p) - 0.0, p) for p in q] + [(deep(0.43) - 0.012, 0.43), (deep(0.3) - 0.03, 0.3), (0.07, 0.1)]
            M.plate(ccw(line), -0.004, 0.004, "dish-back")
    M.lathe([(0.26, deep(0.27) - 0.022), (0.285, deep(0.285) - 0.02), (0.285, deep(0.285)), (0.26, deep(0.26))], (0, 0, 0), "dish-back", 48, "x")
    # Sector of the elevation drive with its belt.
    ring_ = [(0.155 * np.cos(a), 0.155 * np.sin(a)) for a in np.radians(np.linspace(80, 290, 22))]
    M.plate(ccw(ring_), 0.152, 0.164, "cast", [[(0.1 * np.cos(a), 0.1 * np.sin(a)) for a in np.radians(np.linspace(110, 170, 6))] + [(0.04 * np.cos(a), 0.04 * np.sin(a)) for a in np.radians(np.linspace(170, 110, 4))]])
    M.add([(0.157 * np.cos(a), 0.157 * np.sin(a), z) for z in (0.148, 0.168) for a in np.radians(np.linspace(80, 290, 22))], [(i, i + 1, i + 23, i + 22) for i in range(21)], "rubber", both=0.002)
    # Transmitter with fins, receiver, waveguide and weights, all behind the reflector.
    M.box(0.005, 0.095, -0.36, -0.17, -0.12, 0.06, "light-grey", "", c=0.008)
    for j in range(10):
        z = -0.112 + 0.0182 * j
        M.box(-0.018, 0.005, -0.35, -0.18, z - 0.003, z + 0.003, "light-grey", "r")
    M.box(0.03, 0.06, -0.17, -0.06, -0.045, -0.02, "bronze", "", c=0.003)
    M.lathe([(0, 0.06), (0.03, 0.06), (0.03, 0.2), (0.02, 0.21), (0, 0.21)], (0.05, 0.0, -0.06), "stainless", 16)
    M.lathe([(0.032, 0.1), (0.034, 0.102), (0.034, 0.112), (0.032, 0.114)], (0.05, 0.0, -0.06), "dark", 16)
    for s in (-1, 1):
        M.box(-0.035, 0.02, 0.16, 0.235, 0.1 * s - 0.03, 0.1 * s + 0.03, "cast", "", c=0.006)
        M.beam((0.01, 0.16, 0.1 * s), (0.04, 0.07, 0.085 * s), 0.02, 0.02, "cast")
    M.tube([(0.04, -0.172, 0.03), (-0.03, -0.14, 0.05), (-0.04, -0.06, 0.11), (-0.02, -0.02, 0.2)], 0.006, "cable", 6)
    M.tube([(0.05, 0.21, -0.06), (0.02, 0.24, -0.08), (-0.04, 0.14, -0.12), (-0.02, 0.02, -0.2)], 0.006, "cable", 6)
    bolts(M, 8, 0.048, (VERTEX + 0.018, 0, 0), axis="x", size=0.006)


def terminal_flat(M):
    """Flat panel for low satellites on a short pole at the rail. Origin in the middle of its mounting."""
    level = M.level
    foot = -(FLAT[1] - ROOF)
    n = (20, 8, 5)[level]
    M.lathe([(0.035, foot), (0.035, -0.05)], (0, 0, 0), "white", n)
    if level < 2:
        M.lathe([(0.12, foot), (0.12, foot + 0.015), (0.035, foot + 0.015)], (0, 0, 0), "white", n)
    bolts(M, 4, 0.09, (0, foot + 0.015, 0))
    # 8° to starboard, so that rain and spray run off over the side.
    with M.at(turn(8, axis="x")):
        M.box(-0.2, 0.2, -0.05, -0.035, -0.16, 0.16, "galvanised", "", c=0.003)
        for s in (-1, 1) if level == 0 else ():
            M.box(-0.2, 0.2, -0.035, 0.018, s * 0.145 - 0.012, s * 0.145 + 0.012, "galvanised", "b", c=0.003)
        slab(M, 0.575, 0.511, 0.018, 0.059, 0.035, "panel-face", "light-grey")
        if level == 0:
            for k in range(11):
                x = -0.2 + 0.04 * k
                M.box(x - 0.003, x + 0.003, 0.0, 0.018, -0.13, 0.13, "light-grey", "t")
            # Mounting screws in the corners, socket and cable at the edge.
            for a in (-1, 1):
                for b in (-1, 1):
                    M.lathe([(0.011, 0.0592), (0.0, 0.0595)], (a * 0.262, 0, b * 0.23), "grey", 10)
            M.box(-0.318, -0.28, 0.024, 0.052, -0.05, 0.05, "black", "", c=0.005)
            M.tube([(-0.315, 0.036, 0.02), (-0.36, 0.034, 0.018), (-0.37, 0.0, 0.01), (-0.3, -0.1, 0.0), (-0.12, -0.2, 0.0)], 0.0075, "cable", 8)
    if level == 0:
        for s in (-1, 1):
            M.plate(ccw([(-0.06, -0.1), (0.06, -0.1), (0.07, -0.02), (-0.07, -0.02)]), s * 0.04 - 0.003, s * 0.04 + 0.003, "galvanised")
        M.tube([(-0.11, -0.2, 0.026), (-0.045, -0.28, 0.026), (-0.044, foot + 0.1, 0.026), (-0.044, foot + 0.07, 0.0)], 0.0075, "cable", 8)
        for h in (-0.4, -0.9, -1.3):
            M.lathe([(0.052, h), (0.052, h + 0.016)], (-0.008, 0, 0.006), "stainless", 14)


def slab(M, w, b, y0, y1, r_, top, side, c=0.006):
    """A board with rounded corners and a soft upper edge, around x = z = 0."""
    k = (6, 3, 1)[M.level]
    pts, out = [], []
    for cx, cz, a0 in ((w / 2 - r_, b / 2 - r_, 0), (-w / 2 + r_, b / 2 - r_, 90), (-w / 2 + r_, -b / 2 + r_, 180), (w / 2 - r_, -b / 2 + r_, 270)):
        for a in np.radians(np.linspace(a0, a0 + 90, k + 1)):
            out.append((np.cos(a), np.sin(a)))
            pts.append((cx + r_ * np.cos(a), cz + r_ * np.sin(a)))
    n = len(pts)
    pts, out = np.array(pts), np.array(out)
    v, nn = [], []
    for q, y, normal in ((pts - out * c, y1, (0, 1, 0)), (pts, y1 - c, None), (pts, y0, None)):
        for i in range(n):
            v.append((q[i][0], y, q[i][1]))
            nn.append(normal or (out[i][0], 0, out[i][1]))
    M.add(v, [tuple(range(n))[::-1]], top, nn)
    M.add(v, [((i + 1) % n, i, n + i, n + (i + 1) % n)[::-1] for i in range(n)], top, nn)
    M.add(v, [(n + (i + 1) % n, n + i, 2 * n + i, 2 * n + (i + 1) % n)[::-1] for i in range(n)], side, nn)
    M.add(v[2 * n :], [tuple(range(n))], side)


# ── Maps ───────────────────────────────────────────────────────────────────────
K = 2  # the maps are drawn at twice the size that is shipped


def noise(h, w, down, along, seed):
    """Soft random field with a spread of 1; sizes in pixels."""
    from scipy.ndimage import gaussian_filter

    q = gaussian_filter(np.random.default_rng(seed).standard_normal((h, w)), (down, along), mode="wrap")
    return (q - q.mean()) / (q.std() + 1e-9)


def trapeze(x, pitch, flat, slope):
    """Profile of corrugated steel, 1 outside and 0 inside."""
    t = np.abs((x / pitch) % 1 - 0.5) * pitch
    return np.clip((flat / 2 + slope - t) / slope, 0, 1)


class Patch:
    """One part of a map: colour that multiplies, height in metres, roughness, metalness, shade."""

    def __init__(self, region, width, height, seed):
        _, _, w, h = REGIONS[region] if isinstance(region, str) else (0, 0, *region)
        self.h, self.w = h * K, w * K
        self.x, up = np.meshgrid((np.arange(self.w) + 0.5) / self.w * width, (np.arange(self.h) + 0.5) / self.h * height)
        self.y = up[::-1]
        self.width, self.height, self.seed = width, height, seed
        self.base = np.ones((self.h, self.w, 3)) * 0.93
        self.z = np.zeros((self.h, self.w))
        self.rough = np.full((self.h, self.w), 0.6)
        self.metal = np.zeros((self.h, self.w))
        self.ao = np.ones((self.h, self.w))

    def n(self, down, along, k=0):
        """Noise with sizes in metres."""
        return noise(self.h, self.w, down / self.height * self.h, along / self.width * self.w, self.seed + k)

    def inside(self, x0, x1, y0, y1, soft=0.0):
        d = np.minimum(np.minimum(self.x - x0, x1 - self.x), np.minimum(self.y - y0, y1 - self.y))
        return np.clip(d / soft + 0.5, 0, 1) if soft else (d > 0).astype(float)

    def tint(self, mask, colour):
        self.base *= 1 - mask[..., None] * (1 - np.asarray(colour, float))

    def rust(self, mask, strength=1.0):
        self.tint(np.clip(mask * strength, 0, 1), (0.66, 0.45, 0.33))
        self.rough = np.clip(self.rough + 0.25 * mask, 0, 1)

    def normal(self):
        dx = np.gradient(self.z, self.width / self.w, axis=1)
        dy = -np.gradient(self.z, self.height / self.h, axis=0)
        n = np.dstack([-dx, -dy, np.ones_like(dx)])
        return n / np.linalg.norm(n, axis=2, keepdims=True)


def container_side(region, seed, worn):
    p = Patch(region, LONG, 2.75, seed)
    frame = 1 - p.inside(0.16, LONG - 0.16, 0.16, 2.75 - 0.085)
    c = trapeze(p.x - LONG / 2, 0.278, 0.072, 0.068)
    p.z = np.where(frame > 0, 0.036, 0.036 * c)
    p.ao = np.where(frame > 0, 1, 0.72 + 0.28 * c)
    p.base *= np.where(frame > 0, 0.97, 0.86 + 0.14 * c)[..., None]
    # Grime runs down, touched-up patches, scratches along the way of the crane.
    p.base *= np.clip(1 + 0.035 * worn * p.n(0.7, 0.035, 1) + 0.03 * p.n(0.8, 1.6, 2), 0.8, 1.06)[..., None]
    for k, (x0, w, y0, h, t) in enumerate(((0.9, 2.3, 1.5, 0.7, 0.965), (8.6, 1.9, 0.6, 0.9, 1.03))):
        p.base *= (1 + (t - 1) * p.inside(x0, x0 + w, y0, y0 + h, 0.05))[..., None]
    low = np.clip(1 - p.y / 0.5, 0, 1)
    p.tint(low * 0.16, (0.7, 0.66, 0.6))
    p.rust(np.clip(p.n(0.05, 0.1, 3) - 2.1 + 0.9 * low + 0.6 * frame, 0, 1) * worn, 0.75)
    p.rust(np.clip(p.n(0.5, 0.012, 4) - 2.2, 0, 1) * worn, 0.45)
    # Pockets for the forks of a lift, holes in the corner castings.
    for x in (LONG / 2 - 1.03, LONG / 2 + 1.03):
        p.tint(p.inside(x - 0.18, x + 0.18, 0.025, 0.14), (0.16, 0.15, 0.15))
    for x in (0.09, LONG - 0.09):
        for y in (0.06, 2.69):
            p.tint(p.inside(x - 0.045, x + 0.045, y - 0.03, y + 0.03), (0.12, 0.12, 0.12))
    return p


def container_lid(region, seed):
    p = Patch(region, LONG, WIDE, seed)
    frame = 1 - p.inside(0.06, LONG - 0.06, 0.05, WIDE - 0.05)
    c = trapeze(p.x, 0.209, 0.09, 0.018)
    ends = (p.x < 0.35) | (p.x > LONG - 0.35)
    c = np.where(ends, 1, c)
    p.z = np.where(frame > 0, 0.02, 0.02 * c)
    p.ao = np.where(frame > 0, 1, 0.78 + 0.22 * c)
    p.base *= np.where(frame > 0, 0.98, 0.84 + 0.16 * c)[..., None]
    # Sun bleaches the roof, water stands in the folds and the paint gives way there.
    p.base *= np.clip(1 + 0.05 * p.n(0.3, 0.9, 1), 0.85, 1.07)[..., None]
    p.tint(np.clip(0.3 * (1 - c) * (p.n(0.5, 0.7, 2) + 0.6), 0, 0.4), (0.62, 0.52, 0.44))
    p.rust(np.clip(p.n(0.12, 0.22, 3) - 1.75, 0, 1), 0.7)
    p.rust(np.clip(p.n(0.03, 0.05, 4) - 2.4 + 0.8 * frame, 0, 1), 0.7)
    return p


def container_door():
    p = Patch("door", WIDE, 2.75, 31)
    frame = 1 - p.inside(0.11, WIDE - 0.11, 0.14, 2.75 - 0.12)
    bands = trapeze(p.y - 0.3, 0.46, 0.2, 0.05)
    p.z = np.where(frame > 0, 0.04, 0.02 * (1 - bands))
    p.base *= np.where(frame > 0, 0.95, 0.93 + 0.05 * bands)[..., None]
    for x in (0.12, WIDE / 2, WIDE - 0.12):
        p.tint(p.inside(x - 0.012, x + 0.012, 0.14, 2.63), (0.2, 0.2, 0.2))
    for x in (0.34, 0.86, WIDE - 0.86, WIDE - 0.34):
        d = np.abs(p.x - x)
        rod = np.clip(1 - d / 0.02, 0, 1) * p.inside(0, WIDE, 0.09, 2.7)
        p.ao *= 1 - 0.45 * np.clip(1 - np.abs(p.x - x - 0.03) / 0.03, 0, 1)
        p.z += 0.03 * np.sqrt(rod)
        p.base = np.where((rod > 0)[..., None], 0.8, p.base)
        for y in (0.35, 1.0, 1.75, 2.4):
            p.base = np.where((p.inside(x - 0.05, x + 0.05, y - 0.03, y + 0.03) > 0)[..., None], 0.7, p.base)
        # Handles lie across the doors.
        s = 0.2 if x in (0.34, WIDE - 0.86) else -0.2
        a, b = sorted((x, x + s * 1.1))
        p.base = np.where((p.inside(a, b, 1.02, 1.055) > 0)[..., None], 0.75, p.base)
    p.rust(np.clip(p.n(0.06, 0.08, 1) - 2.0 + 0.5 * frame, 0, 1), 0.6)
    p.base *= np.clip(1 + 0.04 * p.n(0.5, 0.05, 2), 0.85, 1.05)[..., None]
    return p


def container_front():
    p = Patch("front", WIDE, 2.75, 41)
    frame = 1 - p.inside(0.13, WIDE - 0.13, 0.14, 2.75 - 0.1)
    c = trapeze(p.x - WIDE / 2, 0.25, 0.11, 0.03)
    p.z = np.where(frame > 0, 0.045, 0.04 * c)
    p.ao = np.where(frame > 0, 1, 0.7 + 0.3 * c)
    p.base *= np.where(frame > 0, 0.96, 0.84 + 0.14 * c)[..., None]
    p.rust(np.clip(p.n(0.06, 0.08, 1) - 2.0 + 0.6 * frame, 0, 1), 0.7)
    p.base *= np.clip(1 + 0.05 * p.n(0.6, 0.05, 2), 0.8, 1.05)[..., None]
    return p


def container_cooler():
    """Machinery at the end of a refrigerated container: evaporator above, condenser fan below."""
    p = Patch("cooler", WIDE, 2.75, 51)
    frame = 1 - p.inside(0.1, WIDE - 0.1, 0.1, 2.75 - 0.1)
    p.base *= 0.97
    p.tint(p.inside(0.22, WIDE - 0.22, 1.5, 2.45) * 0.1, (0.6, 0.6, 0.6))
    for x0, x1, y0, y1, t in ((0.3, 1.1, 1.62, 2.3, 0.85), (1.35, 2.15, 1.62, 2.3, 0.85), (0.2, 2.24, 0.2, 1.32, 0.3), (0.26, 0.9, 0.75, 1.26, 0.9), (0.3, 0.62, 0.3, 0.66, 0.7)):
        p.base = np.where((p.inside(x0, x1, y0, y1) > 0)[..., None], 0.93 * t, p.base)
        p.z -= 0.03 * p.inside(x0, x1, y0, y1, 0.02) * (1 if t < 0.5 else -0.5)
    q = np.hypot(p.x - 1.55, p.y - 0.8)
    p.base = np.where((q < 0.46)[..., None], np.where(np.sin(q * 110) > 0.2, 0.55, 0.12)[..., None], p.base)
    p.base = np.where((np.abs(q - 0.48) < 0.03)[..., None], 0.75, p.base)
    p.base = np.where((frame > 0)[..., None], 0.9, p.base)
    return p


def plain_maps():
    """All parts of the map that is shared by everything above the hull."""
    out = {"side-a": container_side("side-a", 3, 0.8), "side-b": container_side("side-b", 13, 1.3), "lid": container_lid("lid", 23)}
    out["door"], out["front"], out["cooler"] = container_door(), container_front(), container_cooler()

    p = out["louvre"] = Patch("louvre", 1.0, 1.0, 61)
    edge = 1 - p.inside(0.03, 0.97, 0.03, 0.97)
    t = (p.y * 11) % 1
    p.base *= np.where(edge > 0, 1, 0.16 + 0.8 * np.clip(t * 1.7 - 0.5, 0, 1))[..., None]
    p.z = np.where(edge > 0, 0.0, 0.016 * t)
    p.ao = np.where(edge > 0, 1, 0.5 + 0.5 * t)

    p = out["smooth"] = Patch("smooth", LONG, 2.75, 71)
    edge = 1 - p.inside(0.14, LONG - 0.14, 0.15, 2.6)
    p.base *= np.where(edge > 0, 0.93, 1.02)[..., None]
    p.base *= np.clip(1 + 0.02 * p.n(0.6, 0.1, 1), 0.9, 1.04)[..., None]
    p.base *= (1 - 0.1 * (np.abs((p.x / 1.2) % 1 - 0.5) > 0.485))[..., None]
    p.rust(np.clip(p.n(0.08, 0.12, 2) - 2.3 + 0.7 * edge, 0, 1), 0.5)
    p.rough[:] = 0.5

    # Painted wall of the house, two storeys high: welds, plates that bend between their frames,
    # a little grime below the ledges and few tears of rust.
    p = out["wall"] = Patch("wall", *WALL, 81)
    p.base[:] = 0.965
    p.rough[:] = 0.45
    frames = np.cos(2 * np.pi * p.x / 0.704) * 0.5 + 0.5
    p.z = 0.0016 * frames**3 + 0.0022 * p.n(0.5, 0.35, 1)
    storey = p.y % STOREY
    for x in (3.52, 10.56):
        p.z += 0.003 * np.exp(-(((p.x - x) / 0.02) ** 2))
    p.z += 0.003 * np.exp(-(((storey - 1.45) / 0.02) ** 2))
    under = np.clip((storey - (STOREY - 0.75)) / 0.7, 0, 1)
    p.tint(np.clip(0.05 + 0.1 * under + 0.035 * p.n(0.9, 0.045, 2), 0, 0.3), (0.72, 0.68, 0.6))
    p.tint(np.clip(0.5 - storey / 0.25, 0, 0.5) * 0.35, (0.6, 0.55, 0.48))
    p.rust(np.clip(p.n(0.35, 0.014, 3) - 2.65 + 0.5 * under, 0, 1), 0.55)
    p.rust(np.clip(p.n(0.02, 0.03, 4) - 3.3, 0, 1), 0.7)

    # Deck: rough paint, plates, trodden ways, places where water has stood.
    p = out["deck"] = Patch("deck", PLATE, PLATE, 91)
    p.base[:] = 0.92
    p.rough[:] = 0.85
    p.base *= np.clip(1 + 0.035 * p.n(0.02, 0.02, 1) + 0.05 * p.n(0.6, 0.6, 2), 0.75, 1.15)[..., None]
    p.z = 0.0007 * p.n(0.012, 0.012, 3)
    for k in (1.28, 3.84):
        for q in (p.x, p.y):
            p.z += 0.004 * np.exp(-(((q - k) / 0.018) ** 2))
            p.tint(0.1 * np.exp(-(((q - k) / 0.03) ** 2)), (0.5, 0.46, 0.4))
    stood = np.clip(p.n(0.35, 0.45, 4) - 0.7, 0, 1)
    p.tint(0.22 * stood * (1 - stood) * 4 * 0.6 + 0.1 * stood, (0.72, 0.7, 0.64))
    p.rust(np.clip(p.n(0.03, 0.04, 5) - 2.5, 0, 1), 0.6)
    return out


def sheet_maps():
    size = 1024 * K
    base, orm, normal = np.full((size, size, 3), 0.9), np.zeros((size, size, 3)), np.zeros((size, size, 3))
    normal[..., 2] = 1
    orm[..., 0], orm[..., 1] = 1, 0.6
    for name, p in plain_maps().items():
        x, y, w, h = (q * K for q in REGIONS[name])
        at = np.s_[y : y + h, x : x + w]
        base[at], normal[at] = p.base, p.normal()
        orm[at] = np.dstack([p.ao, p.rough, p.metal])
    x, y = REGIONS["swatch"][:2]
    for i, name in enumerate(_names):
        colour, rough, metal = FINISHES[name]
        at = np.s_[(y + 16 * (i // 4)) * K : (y + 16 * (i // 4) + 16) * K, (x + 16 * (i % 4)) * K : (x + 16 * (i % 4) + 16) * K]
        base[at], orm[at] = np.array(colour) / 255, (1, rough, metal)
    return finish(base, normal, orm)


def finish(base, normal, orm):
    byte = lambda q: np.uint8(np.clip(np.round(q * 255), 0, 255))  # noqa: E731
    return byte(base), np.uint8(np.clip(np.round(normal * 127.5 + 127.5), 0, 255)), byte(orm)


def hull_maps():
    """The shell in four stretches of 83.5 m, one above the other, the stern at the top."""
    parts = []
    tall = HULL_V[1] - HULL_V[0]
    whole = Patch((1024 * 4, 256), 4 * FOLD, tall, 7)
    p = whole
    x, y = p.x + STERN, p.y + HULL_V[0]
    water = 1.05 + 0.02 * p.n(0.2, 3, 1)
    foul = np.clip((water - y) / 0.06 + 0.5, 0, 1)
    hull_, foul_ = np.array(HULL) / 255, np.array(FOUL) / 255
    p.base[:] = hull_
    # Plates of slightly different age.
    rng = np.random.default_rng(17)
    i, j = np.floor((x + 200) / 11.8).astype(int), np.floor((y + 20) / 2.9).astype(int)
    p.base *= (1 + 0.045 * (rng.random((40, 12))[i % 40, j % 12] - 0.5) * 2)[..., None]
    p.base *= np.clip(1 + 0.05 * p.n(1.6, 9, 2) + 0.03 * p.n(2.2, 0.22, 3), 0.8, 1.2)[..., None]
    # Fenders and tugs rub amidships; salt dries above the waterline.
    rub = np.clip(p.n(0.1, 2.4, 4) - 1.5, 0, 1) * np.exp(-(((y - 5.6) / 2.6) ** 2)) * np.clip((118 - np.abs(x)) / 30, 0, 1)
    p.base += rub[..., None] * np.array([0.12, 0.12, 0.115])
    salt = np.exp(-np.clip(y - 1.0, 0, 9) / (0.9 + 0.5 * np.clip(p.n(0.5, 0.7, 5), -1, 2))) * (y > 1)
    p.base += (0.1 * salt)[..., None] * np.array([1, 0.99, 0.94])
    # Tears below the scuppers and the edge of the deck.
    drop = np.zeros_like(x)
    for k in range(64):
        c, length, wide, s = rng.uniform(-164, 150), rng.uniform(1.5, 7.5), rng.uniform(0.09, 0.26), rng.uniform(0.2, 0.8)
        t = (11.3 - y) / length
        drop = np.maximum(drop, s * np.exp(-(((x - c - 0.05 * np.sin(y * 1.7 + k)) / wide) ** 2)) * np.clip(t * 12, 0, 1) * np.clip(1 - t, 0, 1) ** 1.4 * (t > 0))
    for k in range(26):  # from the hawse pipes
        c, length = 154.4 + rng.normal(0, 0.65), rng.uniform(2, 7.5)
        t = (8.3 - y) / length
        drop = np.maximum(drop, 0.75 * np.exp(-(((x - c) / 0.14) ** 2)) * np.clip(1 - t, 0, 1) * (t > 0))
    tear = np.clip(drop, 0, 1)[..., None]
    p.base = p.base * (1 - tear * 0.62) + tear * 0.62 * np.array([0.37, 0.24, 0.17])
    spots = np.clip(p.n(0.12, 0.2, 6) - 2.7, 0, 1)[..., None]
    p.base = p.base * (1 - spots) + spots * np.array([0.34, 0.2, 0.14])
    # Below the line: antifouling, with growth where the light reaches it.
    below_ = foul_ * np.clip(1 + 0.08 * p.n(0.5, 3, 7) + 0.05 * p.n(0.8, 0.2, 8), 0.7, 1.2)[..., None]
    growth = np.clip(0.75 - np.abs(y - 0.15) / 0.75 + 0.22 * p.n(0.18, 0.6, 9), 0, 1)[..., None] * 0.6
    below_ = below_ * (1 - growth) + growth * np.array([0.22, 0.2, 0.14])
    f_ = foul[..., None]
    p.base = p.base * (1 - f_) + below_ * f_
    edge = np.exp(-(((y - 1.08) / 0.05) ** 2))[..., None] * 0.5
    p.base = p.base * (1 - edge) + edge * np.array([0.3, 0.28, 0.25])
    # Welds, and the skin that the sea has pressed in between the frames.
    p.z = 0.0035 * (np.cos(2 * np.pi * x / 2.6) * 0.5 + 0.5) ** 2 + 0.004 * p.n(0.7, 0.9, 10)
    p.z += 0.006 * np.exp(-((((x + 200) % 11.8 - 5.9) / 0.06) ** 2)) + 0.006 * np.exp(-((((y + 20) % 2.9 - 1.45) / 0.06) ** 2))
    p.rough = np.clip(0.48 + 0.3 * foul + 0.15 * tear[..., 0] + 0.04 * p.n(0.8, 2, 11), 0.2, 1)
    n = p.normal()
    orm = np.dstack([p.ao, p.rough, p.metal])
    w = 1024 * K
    for q in (p.base, n, orm):
        parts.append(np.vstack([q[:, k * w : (k + 1) * w] for k in range(4)]))
    return finish(np.clip(parts[0], 0, 1), parts[1], parts[2])


# ── Everything together ────────────────────────────────────────────────────────
def kit():
    """Drawing, levels, and reach in metres over which each thing is shaded by what is near."""
    out = {
        "hull": (hull, 3, 8),
        "foredeck": (foredeck, 3, 2),
        "aftdeck": (aftdeck, 3, 2),
        "deckhouse": (deckhouse, 3, 2.6),
        "funnel": (funnel, 3, 2.6),
        "compass-deck": (compass_deck, 3, 0.9),
        "cargo-core": (cargo_core, 3, 0),
        "terminal-post": (terminal_post, 3, 0.6),
        "dome": (dome, 3, 0.5),
        "dish-azimuth": (dish_azimuth, 3, 0.35),
        "dish-level": (dish_level, 3, 0.25),
        "dish-elevation": (dish_elevation, 3, 0.35),
        "terminal-flat": (terminal_flat, 3, 0.4),
        "radar-x": (lambda M: radar(M, 2.4, False), 2, 0.4),
        "radar-s": (lambda M: radar(M, 3.9, True), 2, 0.4),
        "lifeboat": (lifeboat, 3, 1.5),
        "deck-side": (deck_side, 3, 1.6),
        "hatch-cover": (hatch_cover, 2, 0),
        "lashing-bridge": (lashing_bridge, 3, 1.6),
    }
    for n in (11, 13, 15):
        out[f"lashing-bridge-{n}"] = (lambda M, n=n: lashing_bridge(M, n), 3, 1.6)
    for name, (length, height) in KINDS.items():
        cooled = name.endswith("cooled")
        out[name] = (lambda M, a=length, b=height, c=cooled: container(M, a, b, c), 2, 0)
        if not cooled and name != "container-20":
            out[f"{name}-inner"] = (lambda M, a=length, b=height: container(M, a, b, False, True), 1, 0)
    return out


SUFFIX = ("", "-mid", "-low")


def stands(name):
    """Where a part is drawn, as matrices in the frame of the ship."""
    if name in LAID["places"]:
        return [turn(q[3], *q[:3]) for q in LAID["places"][name]]
    pivots = LAID["parts"]["pivots"]
    m = np.eye(4)
    while name in pivots:
        q = pivots[name]
        own = turn(0, *q["at"])
        if name == "dish-elevation":
            own = own @ turn(40, axis="z")
        m = own @ m
        name = q.get("in", "")
    return [m]


def main():
    import bpy
    import forge as f
    import travel as t
    from mathutils import Matrix

    if "--layout" in sys.argv:
        data = layout()
        print({k: len(v) for k, v in data["places"].items()}, len(CARGO), "containers")
        return
    draft = "--draft" in sys.argv
    f.reset()
    materials = []
    for name, make in (("ship-parts", sheet_maps), ("ship-hull", hull_maps)):
        files = [f.WORK / f"{name}-{k}.png" for k in ("base", "normal", "orm")]
        if "--keep-maps" in sys.argv and all(q.exists() for q in files):
            pictures = [bpy.data.images.load(str(q)) for q in files]
        else:
            pictures = [f.image(q.stem, a) for q, a in zip(files, make())]
        m = f.material(name, base=pictures[0], normal=pictures[1], orm=pictures[2])
        m.use_backface_culling = True
        materials.append(m)

    swap = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])
    place = lambda m: Matrix((swap @ m @ swap.T).tolist())  # noqa: E731
    parts = kit()
    models = {}
    for name, (draw, levels, _) in parts.items():
        for level in range(levels):
            M = Mesh(name, level)
            draw(M)
            if M.size:
                models[name, level] = M
    # What casts shade: the finest level of everything at its places.
    solid = defaultdict(list)
    for name in parts:
        ob = models[name, 0].build("-solid")
        for k, m in enumerate(stands(name)):
            copy = ob if k == 0 else bpy.data.objects.new(f"{name}-copy", ob.data)
            if k:
                bpy.context.scene.collection.objects.link(copy)
            copy.matrix_world = place(m)
            solid[name].append(copy)
    everything = [o for v in solid.values() for o in v]

    def light(name, level, reach):
        """Light that reaches the corners of a part, 0 to 1, between everything around it."""
        M = models[name, level]
        if draft or not reach:
            return np.ones(sum(M.size))
        own = []
        if level:
            own = [M.build("-own")]
            own[0].matrix_world = place(stands(name)[0])
        hidden = set(solid[name][:1]) if level else set()
        for o in bpy.context.scene.objects:
            o.hide_render = o in hidden or (o not in everything and o not in own)
        if name.startswith("dish"):
            # Measured with the cover off: that is how they are seen.
            for o in solid["dome"]:
                o.hide_render = True
        ob = M.build("-probe", inset=min(1.0, reach))
        ob.matrix_world = place(stands(name)[0])
        ob.hide_render = False
        t.shade([ob], reach, 1.0, (48, 32, 32)[level])
        layer = ob.data.color_attributes["shade"]
        c = np.empty(len(layer.data) * 4, np.float32)
        layer.data.foreach_get("color", c)
        c = c.reshape(-1, 4)[:, 0]
        for o in (ob, *own):
            bpy.data.objects.remove(o)
        # Corners that belong together share their light, which keeps surfaces whole.
        _, index = np.unique(M.keys(), axis=0, return_inverse=True)
        index = index.ravel()
        c = (np.bincount(index, c) / np.bincount(index))[index]
        return np.round((1 - 0.72 * (1 - c)) * 40) / 40

    out = []
    for (name, level), M in models.items():
        c = light(name, level, parts[name][2])
        out.append(M.dress(M.build(SUFFIX[level] + "-x"), materials, c))
    for ob, (name, level) in zip(out, models):
        ob.name = name + SUFFIX[level]
        ob.data.name = ob.name
    t.export("ship", out)

    def count(level):
        total, table = 0, {}
        for name, (_, levels, _) in parts.items():
            n = next(models[name, k].triangles for k in range(min(level, levels - 1), -1, -1) if (name, k) in models)
            table[name] = (n, len(stands(name)))
            total += n * len(stands(name))
        return total, table

    for level in range(3):
        total, table = count(level)
        print(("full", "middle", "low")[level], total, {k: f"{n}×{m}" if m > 1 else n for k, (n, m) in table.items()})


LAID = json.loads(LAYOUT.read_text()) if LAYOUT.exists() else {}

if __name__ == "__main__":
    main()
