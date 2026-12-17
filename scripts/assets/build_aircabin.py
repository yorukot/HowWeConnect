"""Models the open stretch of the cabin of "Beyond the reach of cables": seats, lining, bins,
ceiling, structure, lower deck with its equipment, and the way of the signal from a device to the
crown.

The shape of the fuselage comes from flight.py and src/lib/remote/layout/aircraft.json, the section
of the cabin from data/raw/remote/shapes.json. Sources, choices and what is simplified:
research/part-06/modelling-aircabin.md.

Axes are those of the aircraft: x forward, y up, z to starboard, metres. Everything that stands
once is modelled in its place; what repeats stands at its own origin and is drawn at `places`.

Run:  .work/with-blender.sh .venv/bin/python scripts/assets/build_aircabin.py && node scripts/assets/optimize.mjs aircabin
      .venv/bin/python scripts/assets/build_aircabin.py --layout    writes only src/lib/remote/layout/aircabin.json
"""

import json
import pathlib
import subprocess
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import flight as s  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/remote/layout/aircabin.json"
AIR = json.loads((ROOT / "src/lib/remote/layout/aircraft.json").read_text())
SHEET = json.loads((ROOT / "data/raw/remote/shapes.json").read_text())["cabin"]

# ── Fixed by the aircraft ──────────────────────────────────────────────────────
FORE, AFT = AIR["opening"]["x"][1], AIR["opening"]["x"][0]
BAY = AIR["frames"]["pitch"]
FLOOR = AIR["cabin"]["floor"]
STRUCTURE, LINING = AIR["cabin"]["structure"], AIR["cabin"]["lining"]
WINDOWS = AIR["opening"]["windows"]
FRAMES = AIR["opening"]["frames"]


def bay(k):
    """Station of the frame k bays behind the front of the opening."""
    return round(FORE - k * BAY, 3)


def wall(x, y, depth=LINING):
    """Distance from the plane of symmetry at height y, measured inwards from the skin."""
    return float(s.side_at(x, y, -depth))


# ── Chosen here ────────────────────────────────────────────────────────────────
# Three rows are as long as four windows, so rows and windows drift against each other as in life.
PITCH = 4 * BAY / 3
ROW_ONE = -7.35
ROWS = 13
STORY = 4  # index of the row with the device
COLUMNS = (-1.96, 0.0, 1.96)  # middle of the groups: port, centre, starboard
SEAT = 0.4975  # between the middles of neighbouring seats
# How far each layer is taken away on starboard, from the front of the opening.
CUT_FLOOR = -9.36
CUT_LINING = bay(10)
CUT_BLANKET = bay(15)
FLOOR_INBOARD = -0.995  # port edge of the piece of floor that comes out: the middle of the port aisle
HOLD = -1.95  # floor of the lower deck
BAY_END = bay(6)  # partition between the equipment bay and the hold behind it

RACK = {"at": [-8.55, -1.35, 0.7], "size": [1.5, 1.1, 0.42]}
BOX = (0.124, 0.194, 0.322)  # ARINC 600, 4 MCU: width along x, height, depth along z
SERVER = [-8.78, -1.05, 0.7]
MODEM = [-8.50, -1.05, 0.7]
PLUG = 0.9  # z at which cables enter the boxes
AP = [-8.0, 2.215, 1.3]
POWER_UNIT = [-6.9, 2.55, -0.75]


def r(v, n=4):
    return (np.round(np.asarray(v, float), n) + 0.0).tolist()


def row_x(k, one=ROW_ONE):
    return one - k * PITCH


def inboard(x):
    """How far the outer seats move in where the fuselage tapers."""
    lo = min(wall(x + dx, y) for dx in (-0.2, 0.5) for y in (FLOOR + 0.1, FLOOR + 0.62))
    return max(0.0, 2.757 - lo)


def seat_places(rows, one, columns=COLUMNS):
    out = []
    for k in rows:
        x = row_x(k, one)
        for z in columns:
            out.append(r([x, FLOOR, np.sign(z) * (abs(z) - (inboard(x) if z else 0)), 0], 3))
    return out


TRAY_Y = -0.43  # cables on their trays under the floor, between two beams


def cables():
    """Ways of the cables. They hang on the frames, between these and the lining."""
    d = 0.129
    up = lambda x, ys, dd=d: [[x, y, wall(x, y, dd)] for y in ys]  # noqa: E731
    lan = [
        [AP[0], 2.205, 1.45],
        [AP[0], 2.205, 1.58],
        *up(-8.77, (2.28, 2.0, 1.65, 1.3, 0.95, 0.6, 0.2, -0.1, -0.3), 0.131),
        [-8.77, TRAY_Y, 2.62],
        [-8.77, TRAY_Y, 1.2],
        [-8.77, -0.6, 1.1],
        [SERVER[0], -1.0, 1.04],
        [SERVER[0], -1.1, PLUG],
    ]
    patch = [
        [SERVER[0], -1.0, PLUG],
        [SERVER[0], -1.0, 1.0],
        [(SERVER[0] + MODEM[0]) / 2, -1.06, 1.05],
        [MODEM[0], -1.0, 1.0],
        [MODEM[0], -1.0, PLUG],
    ]

    def coax(dx, y, end):
        x = -7.56 + dx
        crown = [[x, q, wall(x, q, 0.133)] for q in (2.28, 2.5, 2.68, 2.79)]
        return [
            [MODEM[0] + dx, y, PLUG],
            [MODEM[0] + dx, y, 1.06],
            [MODEM[0] + dx, -0.66, 1.16 - dx],
            [x, -0.66, 1.34 - dx],
            [x, TRAY_Y, 1.5 - dx],
            [x, TRAY_Y, 2.6],
            *up(x, (-0.3, -0.1, 0.2, 0.6, 0.95, 1.3, 1.65, 2.0)),
            *crown,
            [x + 0.25, 2.846, 0.40 - dx],
            [-5.5, 2.852, 0.355 - dx / 2],
            [end[0], 2.855, end[2]],
            end,
        ]

    tx = coax(0.017, -1.09, [-5.12, 2.99, 0.335])
    rx = coax(-0.017, -1.12, [-5.2, 2.99, 0.335])
    x0, y0, z0 = POWER_UNIT
    power = [[x0 + 0.23, y0 + 0.02, z0 + 0.05], [x0 + 0.36, y0 + 0.02, z0 + 0.05], [-6.1, 2.79, -0.5], [-5.4, 2.85, -0.36], [-5.04, 2.855, -0.345], [-5.04, 2.99, -0.345]]
    control = [[x0 + 0.23, y0 + 0.02, z0 - 0.05], [x0 + 0.36, y0 + 0.02, z0 - 0.05], [-6.1, 2.78, -0.54], [-5.5, 2.845, -0.38], [-5.13, 2.85, -0.335], [-5.13, 2.99, -0.335]]
    row = lambda kind, start, end, diameter, bend, points: {"kind": kind, "from": start, "to": end, "diameter": diameter, "bend": bend, "points": r(points)}  # noqa: E731
    return {
        "lan-access-point": row("Ethernet", "access-point", "network-server", 0.007, 0.07, lan),
        "lan-server-modem": row("Ethernet", "network-server", "modem", 0.007, 0.06, patch),
        "coax-transmit": row("coaxial", "modem", "antenna", 0.009, 0.1, tx),
        "coax-receive": row("coaxial", "antenna", "modem", 0.009, 0.1, rx[::-1]),
        "antenna-power": row("power", "antenna-power-unit", "antenna", 0.010, 0.08, power),
        "antenna-control": row("control", "antenna-power-unit", "antenna", 0.013, 0.08, control),
    }


def devices():
    x = row_x(STORY)
    ahead = x + PITCH  # the seats in front, whose backs carry the tables
    tray = [ahead - 0.345, FLOOR + 0.70, COLUMNS[2] + SEAT]
    return {
        "row": STORY,
        "seat": r([x, FLOOR, COLUMNS[2] + SEAT], 3),
        "tray": {"at": r(tray, 3), "size": [0.26, 0.016, 0.42], "rule": "`at` is the middle of its upper side"},
        "laptop": {"at": r([tray[0], tray[1], tray[2] + 0.042], 3), "turn": -90, "open": 103},
        "phone": {"at": r([tray[0] - 0.015, tray[1], tray[2] - 0.163], 3), "turn": -86},
    }


def layout():
    """Everything that other packages and the engine build against."""
    near = [STORY - 1, STORY]
    aft_rows = [p for p in seat_places(range(ROWS), ROW_ONE)]
    story = [p for k in near for p in seat_places([k], ROW_ONE, COLUMNS[2:])]
    middle = seat_places(range(19), 11.5)
    front = seat_places(range(7), 19.45)
    lines, dev = cables(), devices()
    phone = [dev["phone"]["at"][0], dev["phone"]["at"][1] + 0.01, dev["phone"]["at"][2]]
    mouth = [AP[0], AP[1] - 0.04, AP[2]]

    def inside(name, points):
        return {"id": name, "medium": "cable", "carrier": "inside the unit", "points": r(points)}

    l, p, c = (lines[k]["points"] for k in ("lan-access-point", "lan-server-modem", "coax-transmit"))
    way = [
        {"id": "air", "medium": "indoors", "carrier": "radio", "points": r([phone, mouth])},
        inside("access-point", [mouth, [AP[0], 2.205, 1.36], l[0]]),
        {"id": "lan-access-point", "medium": "cable", "carrier": "Ethernet", "cable": "lan-access-point"},
        inside("network-server", [l[-1], [SERVER[0], -1.1, 0.74], [SERVER[0], -1.0, 0.74], p[0]]),
        {"id": "lan-server-modem", "medium": "cable", "carrier": "Ethernet", "cable": "lan-server-modem"},
        inside("modem", [p[-1], [MODEM[0], -1.0, 0.74], [c[0][0], c[0][1], 0.74], c[0]]),
        {"id": "coax-transmit", "medium": "cable", "carrier": "coaxial", "cable": "coax-transmit"},
    ]
    cut = lambda move, a, b, f0, f1, what: {"move": move, "from": a, "to": b, "fade": [f0, f1], "what": what}  # noqa: E731
    hatch = [r(q, 3) for q in aft_rows if q[0] > CUT_FLOOR + 0.1 and q[2] > -0.5]
    data = {
        "about": "Cabin, structure and equipment behind the shell that comes off. Written by scripts/assets/build_aircabin.py --layout; do not edit by hand.",
        "frame": "That of aircraft.json: x forward, y up, z to starboard, metres, origin on the axis of the fuselage halfway along its length. Nothing needs a transform except what is listed in `places`.",
        "side": "The cut is on starboard (+z). Look from starboard and from the front.",
        "section": {
            "floor": FLOOR,
            "hold": HOLD,
            "aisles": [[-1.225, -0.765], [0.765, 1.225]],
            "ceiling": 2.12,
            "rule": "Lining, bins and ceiling follow data/raw/remote/shapes.json, cabin.section.",
        },
        "cuts": {
            "insulation-starboard": cut([0, 0, 2.6], 0.22, 0.46, 0.32, 0.46, "blankets between the frames, side"),
            "insulation-crown": cut([0, 2.2, 0], 0.22, 0.46, 0.32, 0.46, "blankets between the frames, crown"),
            "lining-starboard": cut([0, 0, 2.2], 0.36, 0.6, 0.46, 0.6, "side wall panels with windows"),
            "bins-starboard": cut([0, 1.2, 1.6], 0.48, 0.72, 0.58, 0.72, "overhead bins at the wall"),
            "ceiling-starboard": cut([0, 1.7, 0], 0.56, 0.78, 0.65, 0.78, "ceiling above the starboard aisle"),
            "bins-centre": cut([0, 1.9, 0], 0.6, 0.84, 0.7, 0.84, "overhead bins in the middle"),
            "seats-hatch": cut([0, 1.4, 0], 0.72, 0.92, 0.8, 0.92, "seat groups above the equipment bay: the places of seat-group in `hatch.seats`"),
            "floor-hatch": cut([0, 1.0, 0], 0.8, 1, 0.88, 1, "floor above the equipment bay"),
            "floor-beams-hatch": cut([0, 0.8, 0], 0.84, 1, 0.9, 1, "beams and seat rails above the equipment bay"),
        },
        "cutsRule": "As in home.json: `move` in metres, `from`/`to` are openings between 0 and 1 while the part moves, `fade` while it dissolves. The parts of the shell in aircraft.json go first: shell-starboard and shell-crown between 0 and 0.3.",
        "wide": {
            "insulation-starboard-aft": cut([0, 0, 2.6], 0, 0.4, 0.2, 0.4, ""),
            "insulation-crown-aft": cut([0, 2.2, 0], 0, 0.4, 0.2, 0.4, ""),
            "lining-starboard-aft": cut([0, 0, 2.2], 0.15, 0.6, 0.35, 0.6, ""),
            "bins-starboard-aft": cut([0, 1.2, 1.6], 0.3, 0.75, 0.5, 0.75, ""),
            "ceiling-starboard-aft": cut([0, 1.7, 0], 0.4, 0.85, 0.6, 0.85, ""),
            "bins-centre-aft": cut([0, 1.9, 0], 0.5, 1, 0.7, 1, ""),
            "ceiling-port": cut([0, 1.7, 0], 0.4, 0.85, 0.6, 0.85, ""),
            "bins-port": cut([0, 1.2, -1.6], 0.5, 1, 0.7, 1, ""),
            "crown-systems": cut([0, 2.0, 0], 0, 0.5, 0.2, 0.5, "air ducts and wires above the ceiling"),
            "frames-more": cut([0, 2.4, 0], 0.1, 0.6, 0.3, 0.6, "all frames but those that carry access points and cables"),
            "partition-fore": cut([0, 1.7, 0], 0.5, 1, 0.7, 1, "only if seats in front of the opening are shown"),
            "partition-aft": cut([0, 1.7, 0], 0.5, 1, 0.7, 1, "stands in the way of a view from the tail"),
        },
        "wideRule": "A second opening, 0 to 1, that also takes away what `cuts` leaves behind as a stepped section. For the scene in which all seats are seen. The frames that carry access points and cables stay. A picture with more seats than the 117 of the opening also needs seats.aircraft.middle and the object cabin-beyond; hide then the aircraft itself, whose opening ends in a wall, and frames, equipment-rails, access-point, antenna-power-unit and the cables. Rows 1 to 22 from the tail are 198 seats.",
        "steps": {
            "floor": CUT_FLOOR,
            "lining": CUT_LINING,
            "insulation": CUT_BLANKET,
            "shell": AFT,
            "rule": "Stations (x) at which each layer ends once `cuts` is open: the layers stand like steps, from the front to the rear.",
        },
        "hatch": {
            "x": [CUT_FLOOR, FORE],
            "z": [FLOOR_INBOARD, 2.78],
            "seats": hatch,
            "rule": "These places are also in places.seat-group. Their seats go when the floor goes. In the scene with all seats the hatch is closed again: for seats-hatch, floor-hatch and floor-beams-hatch use open × (1 − wide).",
        },
        "places": {
            "seat-group": [q for q in aft_rows if q not in story],
            "seat-group-near": story,
            "access-point": [r([*AP, 0], 3), [-16.0, 2.215, -1.3, 180.0]],
        },
        "placesRule": "[x, y, z, degrees], turned about the vertical, counter-clockwise from above, as in home.json. seat-group-near is the same group in finer detail for the row of the story and the one in front of it; from afar draw seat-group there.",
        "seats": {
            "pitch": r(PITCH, 5),
            "group": {
                "width": 1.53,
                "seats": [-SEAT, 0, SEAT],
                "device": [0.33, 0.6, 0],
                "head": [0.03, 1.12, 0],
                "rule": "Seats of one group are at z + seats[i]. `device` and `head` are added to the place of a seat: where a device glows and where a head would be.",
            },
            "aircraft": {
                "aft": {"rows": ROWS, "places": aft_rows},
                "middle": {"rows": 19, "places": middle},
                "front": {"rows": 7, "places": front},
            },
            "count": 3 * (len(aft_rows) + len(middle) + len(front)),
            "rule": "All seat groups of the aircraft by cabin, front row first, port to starboard. `aft` is the stretch that opens and repeats places.seat-group and places.seat-group-near. For 200 passengers take `aft` (117 seats) and the last ten rows of `middle` (90 seats).",
        },
        "device": dev,
        "equipment": {
            "access-points": {
                "at": [[22.0, 2.1, 1.0], [15.0, 2.215, -1.3], [7.5, 2.215, 1.3], [0.0, 2.215, -1.3], r(AP, 3), [-16.0, 2.215, -1.3]],
                "size": [0.203, 0.074, 0.254],
                "story": 4,
                "rule": "Six in the aircraft is our choice. Those of the stretch that opens are in places.access-point.",
            },
            "rack": RACK,
            "network-server": {"at": SERVER, "size": list(BOX)},
            "modem": {"at": MODEM, "size": list(BOX)},
            "antenna-power-unit": {"at": POWER_UNIT, "size": [0.457, 0.14, 0.229]},
            "crown": [[-5.12, 2.99, 0.335], [-5.2, 2.99, 0.335], [-5.04, 2.99, -0.345], [-5.13, 2.99, -0.335]],
            "rule": "`at` is the middle of a body, `size` along x, y, z. `crown` are the passages through the skin: transmit, receive, power, control.",
        },
        "cables": lines,
        "cablesRule": "The form of src/lib/travel/layout/cables.json: control points, rounded as in src/lib/travel/path.ts. An object of the same name is the cable itself, so line and model are one curve.",
        "path": way,
        "pathRule": "From the device to the crown without a gap. A leg has its own points or names a cable. Radio goes in a straight line, also through the back of a seat.",
        "views": {
            "window": {"eye": [-10.8, 1.85, 4.3], "target": [-10.16, 0.6, 2.62], "fov": 24},
            "seat": {"eye": [-10.52, 0.95, 1.93], "target": [-10.08, 0.47, 2.5], "fov": 46},
            "cutaway": {"eye": [-4.6, 6.9, 10.2], "target": [-10.4, 0.25, 0.3], "fov": 36},
            "rack": {"eye": [-7.0, 1.9, 4.3], "target": [-8.5, -0.95, 0.8], "fov": 30},
            "seats": {"eye": [-19.6, 4.6, 2.6], "target": [-9.5, -0.3, -0.5], "fov": 42},
        },
    }
    LAYOUT.write_text(json.dumps(data, indent="\t", ensure_ascii=False) + "\n")
    subprocess.run([ROOT / "node_modules/.bin/prettier", "--write", LAYOUT], check=True, stdout=subprocess.DEVNULL)
    return data


# ── Finishes ───────────────────────────────────────────────────────────────────
# Colour as sRGB, roughness, metalness. Warm, light and matte; blue belongs to the signal.
PLAIN = {
    "lining": ((233, 230, 222), 0.58, 0),
    "lining-low": ((212, 206, 195), 0.7, 0),
    "lining-back": ((196, 187, 164), 0.8, 0),
    "rib": ((178, 168, 144), 0.8, 0),
    "bin": ((238, 236, 230), 0.4, 0),
    "bin-top": ((206, 200, 186), 0.75, 0),
    "ceiling": ((241, 239, 233), 0.7, 0),
    "cove": ((255, 252, 243), 0.9, 0),
    "joint": ((124, 120, 112), 0.9, 0),
    "unit": ((214, 211, 203), 0.5, 0),
    "shell": ((201, 197, 188), 0.5, 0),
    "shell-dark": ((112, 109, 104), 0.5, 0),
    "bezel": ((46, 47, 48), 0.38, 0),
    "screen": ((20, 23, 26), 0.14, 0),
    "leather": ((172, 155, 135), 0.5, 0),
    "leather-grey": ((128, 120, 110), 0.5, 0),
    "belt": ((86, 82, 77), 0.85, 0),
    "graphite": ((74, 77, 80), 0.45, 0),
    "black": ((36, 38, 41), 0.4, 0),
    "white": ((236, 235, 230), 0.45, 0),
    "aluminium": ((190, 194, 196), 0.4, 0.6),
    "steel": ((166, 170, 172), 0.4, 0.85),
    "edge": ((206, 208, 208), 0.32, 1),
    "primer": ((176, 178, 157), 0.6, 0),
    "primer-light": ((198, 198, 176), 0.62, 0),
    "honeycomb": ((196, 172, 120), 0.85, 0),
    "panel": ((206, 202, 190), 0.8, 0),
    "duct": ((222, 218, 206), 0.8, 0),
    "wire": ((214, 208, 194), 0.6, 0),
    "wire-dark": ((128, 118, 104), 0.6, 0),
    "clamp": ((58, 58, 58), 0.6, 0),
    "cable-lan": ((70, 72, 74), 0.5, 0),
    "cable-coax": ((164, 108, 72), 0.42, 0),
    "gold": ((206, 172, 104), 0.3, 1),
    "fibre": ((226, 218, 190), 1.0, 0),
    "box": ((176, 180, 181), 0.45, 0.35),
    "box-dark": ((88, 92, 95), 0.5, 0.1),
    "box-light": ((232, 230, 222), 0.45, 0),
    "box-mid": ((134, 140, 142), 0.5, 0.15),
    "lamp-green": ((150, 196, 148), 0.4, 0),
    "lamp-amber": ((224, 184, 108), 0.4, 0),
    "paper": ((238, 235, 226), 0.9, 0),
    "print": ((188, 150, 118), 0.8, 0),
    "oak": ((201, 175, 140), 0.55, 0),
    "oak-dark": ((158, 130, 100), 0.55, 0),
    "textile": ((178, 184, 184), 0.98, 0),
    "textile-warm": ((204, 190, 170), 0.98, 0),
    "cable-grey": ((196, 198, 197), 0.6, 0),
    "grey": ((168, 171, 171), 0.5, 0),
    "leaf": ((158, 170, 142), 0.95, 0),
    "tile-clay": ((186, 165, 149), 0.64, 0),
    "tile-grey": ((190, 190, 184), 0.62, 0),
    "white-matte": ((232, 231, 226), 0.7, 0),
    "stainless": ((204, 207, 208), 0.28, 0.9),
    "copper": ((190, 132, 100), 0.35, 1),
    "connector-green": ((120, 158, 132), 0.45, 0),
    "leaf-dark": ((132, 147, 120), 0.95, 0),
}
# Cloth has a weave of its own; these are the colours it is dyed in.
CLOTH = {
    "seat": (164, 156, 144),
    "seat-side": (134, 127, 117),
    "carpet": (164, 158, 146),
    "aisle": (140, 134, 124),
    "curtain": (178, 168, 152),
    "blanket": (196, 176, 150),
    "pillow": (232, 229, 220),
    "bag": (84, 88, 88),
    "jacket": (120, 110, 98),
}
CLOTH_SPAN = 0.096  # metres that the picture of the weave covers
FOIL_SPAN = 0.61
FOIL = (214, 211, 202)


def linear(rgb):
    c = np.asarray(rgb, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ── Geometry ───────────────────────────────────────────────────────────────────
def shift(x=0.0, y=0.0, z=0.0):
    m = np.eye(4)
    m[:3, 3] = x, y, z
    return m


def turn(deg, axis="y"):
    """Counter-clockwise when the axis points at the viewer."""
    a = np.radians(deg)
    c, q = np.cos(a), np.sin(a)
    i, j = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axis]
    m = np.eye(4)
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -q, q
    return m


MIRROR = np.diag([1.0, 1, -1, 1])


class Mesh:
    """Faces with a finish. Normals follow from the angles between faces, so a few faces look soft.

    A finish is a name from PLAIN, `cloth:<colour>`, `foil`, `clear` or `pic:<picture>`."""

    def __init__(self, name, level=0):
        self.name, self.level = name, level
        self.v, self.count = [], 0
        self.f, self.n, self.uv, self.key = [], [], [], []
        self.m = np.eye(4)

    def at(self, m):
        mesh = self

        class Frame:
            def __enter__(self):
                self.old = mesh.m
                mesh.m = self.old @ m

            def __exit__(self, *_):
                mesh.m = self.old

        return Frame()

    def pick(self, *values):
        """One value for each level."""
        return values[min(self.level, len(values) - 1)]

    def add(self, v, faces, key, angle=40, uv=None, facing=None, normals=None, both=False):
        """`facing` is a direction on whose side the faces are seen, or "out" for a closed body."""
        v = np.asarray(v, float).reshape(-1, 3)
        faces = [tuple(q) for q in faces]
        if facing is not None:
            total, volume = np.zeros(3), 0.0
            mid = v.mean(0)
            for q in faces:
                a = v[list(q)] - mid
                d = np.cross(a, np.roll(a, -1, 0)).sum(0)
                total += d
                volume += d @ a.mean(0)
            wrong = volume < 0 if isinstance(facing, str) else total @ np.asarray(facing, float) < 0
            if wrong:
                faces = [q[::-1] for q in faces]
        if both:
            self.add(v, [q[::-1] for q in faces], key, angle, uv)
        v = v @ self.m[:3, :3].T + self.m[:3, 3]
        if np.linalg.det(self.m[:3, :3]) < 0:
            faces = [q[::-1] for q in faces]
        fn = np.zeros((len(faces), 3))
        for i, q in enumerate(faces):
            a = v[list(q)]
            a = a - a[0]
            fn[i] = np.cross(a, np.roll(a, -1, 0)).sum(0)
        size = np.linalg.norm(fn, axis=1)
        good = size > 1e-12
        unit = fn / np.maximum(size, 1e-15)[:, None]
        if normals is not None:
            given = np.asarray(normals, float) @ self.m[:3, :3].T
        else:
            around = [[] for _ in range(len(v))]
            for i, q in enumerate(faces):
                if good[i]:
                    for j in q:
                        around[j].append(i)
            limit = np.cos(np.radians(angle))
        for i, q in enumerate(faces):
            if not good[i]:
                continue
            if normals is not None:
                self.n.append([given[j] for j in q])
            else:
                own = []
                for j in q:
                    fs = around[j]
                    if len(fs) == 1:
                        own.append(unit[i])
                        continue
                    w = fn[fs][unit[fs] @ unit[i] > limit].sum(0)
                    own.append(w / max(np.linalg.norm(w), 1e-15))
                self.n.append(own)
            self.f.append(tuple(j + self.count for j in q))
            self.uv.append(None if uv is None else [tuple(uv[j]) for j in q])
            self.key.append(key[i] if isinstance(key, list) else key)
        self.v.append(v)
        self.count += len(v)

    def grid(self, p, key, facing=None, angle=40, wrap=False, uv=False, skip=None, both=False, outward=None):
        """A surface through rows of points, p[row, column]. `outward` says whether it is seen
        from outside the fuselage or from its axis."""
        p = np.asarray(p, float)
        if outward is not None:
            a, b, c = p[0, 0], p[0, 1], p[1, 0]
            n = np.cross(b - a, c - a)
            if (n @ [0, a[1], a[2]] > 0) != outward:
                p = p[:, ::-1]
                if skip:
                    old, last = skip, p.shape[1] - 2
                    skip = lambda i, j: old(i, last - j)  # noqa: E731
        m, n = p.shape[:2]
        faces = []
        for i in range(m - 1):
            for j in range(n if wrap else n - 1):
                if skip and skip(i, j):
                    continue
                k = (j + 1) % n
                faces.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
        coords = [(j / (n - 1), i / (m - 1)) for i in range(m) for j in range(n)] if uv else None
        self.add(p.reshape(-1, 3), faces, key, angle, coords, facing, both=both)

    def loft(self, rings, key, caps=(True, True), angle=40, cap_key=None):
        """A closed body through rings with the same number of points."""
        p = np.asarray(rings, float)
        m, n = p.shape[:2]
        faces, keys = [], []
        for i in range(m - 1):
            for j in range(n):
                k = (j + 1) % n
                faces.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
                keys.append(key)
        for on, row, flip in ((caps[0], 0, True), (caps[1], m - 1, False)):
            if not on:
                continue
            ids = [row * n + j for j in range(n)]
            lo, hi = 0, n - 1
            while hi - lo > 1:
                q = [ids[lo], ids[lo + 1], ids[hi]] if hi - lo == 2 else [ids[lo], ids[lo + 1], ids[hi - 1], ids[hi]]
                faces.append(tuple(q[::-1] if flip else q))
                keys.append(cap_key or key)
                lo, hi = lo + 1, hi - 1
        self.add(p.reshape(-1, 3), faces, keys, angle, facing="out")

    def quad(self, a, b, c, d, key, facing=None):
        """Corners from the lower left, counter-clockwise; that is also how a picture lies on it."""
        self.add([a, b, c, d], [(0, 1, 2, 3)], key, uv=[(0, 0), (1, 0), (1, 1), (0, 1)], facing=facing)

    def box(self, x0, x1, y0, y1, z0, z1, key, c=0.0, skip=""):
        """Sides left out: l r (x), b t (y), n f (z). With `c` the edges are rounded."""
        lo, hi = np.minimum((x0, y0, z0), (x1, y1, z1)), np.maximum((x0, y0, z0), (x1, y1, z1))
        if c and self.level == 0:
            return self.soft(lo, hi, key, min(c, *(0.49 * (hi - lo))))
        v = [[(lo, hi)[k >> a & 1][a] for a in range(3)] for k in range(8)]
        sides = {"l": (0, 4, 6, 2), "r": (1, 3, 7, 5), "b": (0, 1, 5, 4), "t": (2, 6, 7, 3), "n": (0, 2, 3, 1), "f": (4, 5, 7, 6)}
        for k, q in sides.items():
            if k not in skip:
                self.add([v[i] for i in q], [(0, 1, 2, 3)], key)

    def soft(self, lo, hi, key, c):
        """A box with bevelled edges whose corners keep the normals of the six sides."""
        v, n, index, faces = [], [], {}, []
        for axis in range(3):
            for e in (0, 1):
                for a in (0, 1):
                    for b in (0, 1):
                        q = [0, 0, 0]
                        q[axis], q[(axis + 1) % 3], q[(axis + 2) % 3] = e, a, b
                        p = np.where(q, hi - c, lo + c)
                        p[axis] = (lo, hi)[e][axis]
                        normal = np.zeros(3)
                        normal[axis] = 2 * e - 1
                        index[tuple(q), axis] = len(v)
                        v.append(p)
                        n.append(normal)
        for axis in range(3):
            u, w = (axis + 1) % 3, (axis + 2) % 3
            for e in (0, 1):
                ring = []
                for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    q = [0, 0, 0]
                    q[axis], q[u], q[w] = e, a, b
                    ring.append(index[tuple(q), axis])
                faces.append(ring)
            for a in (0, 1):
                for b in (0, 1):
                    q0, q1 = [0, 0, 0], [0, 0, 0]
                    q1[axis] = 1
                    q0[u] = q1[u] = a
                    q0[w] = q1[w] = b
                    q0, q1 = tuple(q0), tuple(q1)
                    faces.append([index[q0, u], index[q1, u], index[q1, w], index[q0, w]])
        for k in range(8):
            q = (k & 1, k >> 1 & 1, k >> 2 & 1)
            faces.append([index[q, a] for a in range(3)])
        va, na, out = np.array(v), np.array(n), []
        for q in faces:
            a = va[q]
            d = np.cross(a[1] - a[0], a[2] - a[0])
            out.append(tuple(q) if d @ na[q].sum(0) >= 0 else tuple(q[::-1]))
        self.add(v, out, key, normals=n)

    def tube(self, points, radius, key, sides=8, caps=True, flat=1.0):
        p = np.asarray(points, float)
        seg = np.diff(p, axis=0)
        seg /= np.linalg.norm(seg, axis=1)[:, None]
        d = np.vstack([seg[:1], seg[:-1] + seg[1:], seg[-1:]])
        d /= np.linalg.norm(d, axis=1)[:, None]
        up = np.array([0, 1.0, 0]) if abs(d[0][1]) < 0.9 else np.array([1.0, 0, 0])
        n = np.cross(up, d[0])
        radius = np.broadcast_to(radius, len(p))
        rings = []
        a = 2 * np.pi * (np.arange(sides) + 0.5) / sides
        for q, dq, rq in zip(p, d, radius):
            n = n - dq * (n @ dq)
            n /= np.linalg.norm(n)
            b = np.cross(dq, n)
            rings.append(q + rq * (np.cos(a)[:, None] * n + flat * np.sin(a)[:, None] * b))
        self.loft(rings, key, (caps, caps), 70)

    def lathe(self, profile, key, n=12, caps=(False, True), angle=40):
        """Turns (radius, height) pairs about the y axis of the frame."""
        a = 2 * np.pi * np.arange(n) / n
        rings = [np.column_stack([max(q, 1e-4) * np.cos(a), np.full(n, h), -max(q, 1e-4) * np.sin(a)]) for q, h in profile]
        self.loft(rings, key, caps, angle)

    def slab(self, ring, y0, y1, key, c=0.0, angle=40, low=True):
        """An outline in the plan (x, z) raised from y0 to y1, its upper edge broken by c."""
        ring = np.asarray(ring, float)
        steps = [(0, y0), (0, y1)] if not c or self.level else [(0, y0), (0, y1 - c), (c * 0.3, y1 - c * 0.3), (c, y1)]
        self.loft([np.column_stack([q[:, 0], np.full(len(q), y), q[:, 1]]) for q, y in ((inset(ring, d), y) for d, y in steps)], key, (low, True), angle)

    @property
    def triangles(self):
        return sum(len(q) - 2 for q in self.f)

    # ── Output ──
    def build(self, suffix="", clear=True):
        import bpy

        use = [i for i, k in enumerate(self.key) if clear or k != "clear"]
        me = bpy.data.meshes.new(self.name + suffix)
        v = np.vstack(self.v)
        me.from_pydata(np.column_stack([v[:, 0], -v[:, 2], v[:, 1]]).tolist(), [], [self.f[i] for i in use])
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        n = np.array([q for i in use for q in self.n[i]])
        me.normals_split_custom_set(np.column_stack([n[:, 0], -n[:, 2], n[:, 1]]).tolist())
        ob = bpy.data.objects.new(self.name + suffix, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def probe(self):
        """Points at which light is measured: each corner a little inside its face and above it.
        A corner itself is often buried in the next thing."""
        import bpy

        v = np.vstack(self.v)
        points, faces, keys = [], [], []
        for q, n, name in zip(self.f, self.n, self.key):
            if name == "clear":
                continue
            a = v[list(q)]
            d = a.mean(0) - a
            length = np.linalg.norm(d, axis=1)[:, None] + 1e-9
            flat = np.cross(a - a[0], np.roll(a - a[0], -1, 0)).sum(0)
            flat /= np.linalg.norm(flat) or 1
            p = a + d * np.minimum(0.33, 0.05 / length) + flat * 0.0015
            faces.append(tuple(range(len(points), len(points) + len(q))))
            points += p.tolist()
            keys += [(*np.round(x, 4), *np.round(m, 1)) for x, m in zip(a, n)]
        p = np.array(points)
        me = bpy.data.meshes.new(self.name + "-probe")
        me.from_pydata(np.column_stack([p[:, 0], -p[:, 2], p[:, 1]]).tolist(), [], faces)
        ob = bpy.data.objects.new(self.name + "-probe", me)
        bpy.context.scene.collection.objects.link(ob)
        return ob, keys

    def dress(self, ob, atlas, light):
        """Materials, positions in their pictures, and light and dye as colours of the corners."""
        me = ob.data
        v = np.vstack(self.v)
        slots, uv, colour, index, k = {}, [], [], [], 0
        for q, n, name, own in zip(self.f, self.n, self.key, self.uv):
            kind, _, rest = name.partition(":")
            kind = kind if kind in ("cloth", "foil", "clear") else "plain"
            index.append(slots.setdefault(kind, len(slots)))
            if kind in ("cloth", "foil"):
                a = np.abs(np.sum(n, axis=0))
                p = v[list(q)]
                span = CLOTH_SPAN if kind == "cloth" else FOIL_SPAN
                plane = p[:, [0, 1]] if a[2] >= max(a[0], a[1]) else p[:, [2, 1]] if a[0] > a[1] else p[:, [0, 2]]
                uv += (plane / span).tolist()
                tint = linear(CLOTH[rest] if kind == "cloth" else FOIL) / linear((235, 235, 235))
            elif kind == "clear":
                uv += [(0.5, 0.5)] * len(q)
                tint = np.ones(3)
            else:
                uv += [atlas.within(name, *p) for p in own] if name.startswith("pic:") else [atlas.uv(name)] * len(q)
                tint = np.ones(3)
            for _ in q:
                if kind == "clear":
                    shade = 1.0
                else:
                    shade = 1.0 if name in ("cove", "screen") else light[k]
                    k += 1
                colour.append((*(tint * shade), 1))
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array(uv, float).ravel())
        layer = me.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        layer.data.foreach_set("color", np.clip(np.array(colour, np.float32), 0, 1).ravel())
        me.color_attributes.active_color = layer
        me.color_attributes.render_color_index = 0
        for kind in slots:
            me.materials.append(atlas.materials[kind])
        me.polygons.foreach_set("material_index", index)
        return ob


def inset(ring, d):
    """Moves every side of an outline inwards by d, whichever way round it runs."""
    if abs(d) < 1e-12:
        return ring
    area = np.sum(ring[:, 0] * np.roll(ring[:, 1], -1) - np.roll(ring[:, 0], -1) * ring[:, 1])
    e = np.roll(ring, -1, 0) - ring
    e /= np.linalg.norm(e, axis=1)[:, None]
    n = np.column_stack([-e[:, 1], e[:, 0]]) * np.sign(area)
    m = np.roll(n, 1, 0)
    return ring + d * (n + m) / (1 + np.sum(n * m, axis=1))[:, None]


def shrink(ring, d):
    """Rounded rectangle moved inwards; its corners get sharper but never fold over."""
    lo, hi = ring.min(0), ring.max(0)
    size, mid = hi - lo, (lo + hi) / 2
    radius = mid[0] + size[0] / 2 - ring[0, 0]
    return rounded_rect(*(size - 2 * d), max(radius - d, 0.006), len(ring) // 4 - 1) + mid


def rounded_rect(a, b, radius, q=3):
    """Outline of a rectangle a × b around the origin; `q` segments for each corner."""
    out = []
    radius = min(radius, a / 2, b / 2)
    for cx, cy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for k in range(q + 1):
            t = np.radians(a0 + 90 * k / q)
            out.append((cx * (a / 2 - radius) + radius * np.cos(t), cy * (b / 2 - radius) + radius * np.sin(t)))
    return np.array(out)


def curve(points, n):
    """n points, evenly spaced, on a smooth line through the given ones."""
    from scipy.interpolate import PchipInterpolator

    p = np.asarray(points, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    f = PchipInterpolator(t, p)
    fine = f(np.linspace(0, t[-1], 400))
    at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))])
    want = np.linspace(0, at[-1], n)
    return np.column_stack([np.interp(want, at, fine[:, k]) for k in range(p.shape[1])])


def steps(a, b, size):
    return np.linspace(a, b, max(1, int(np.ceil(abs(b - a) / size - 1e-6))) + 1)


# ── The section of the cabin ───────────────────────────────────────────────────
def section(name, n):
    """A line of the section as n points (z, y)."""
    return curve([(z, y) for z, _, y in SHEET["section"][name]["points"]], n)


_side = np.array([(y, z) for z, _, y in SHEET["section"]["sideWall"]["points"]])[::-1]
TOP_WALL = float(_side[-1, 0])  # where the side wall meets the bins


def taper(x):
    """How far the bins and the ceiling move in towards the tail."""
    return wall(-8, 1.2) - wall(x, 1.2)


def lining_z(x, y):
    """Visible face of the side wall on starboard."""
    from scipy.interpolate import PchipInterpolator

    z = float(PchipInterpolator(_side[:, 0], _side[:, 1])(y))
    return min(z - (wall(-8, y) - wall(x, y)), wall(x, y, 0.157))


def skin_frame(x, y):
    """Point and outward normal of the skin on starboard."""
    top, low, half, mid = (float(q) for q in s.outline(x))
    up = top - mid if y >= mid else mid - low
    z = half * np.sqrt(1 - ((y - mid) / up) ** 2)
    n = np.array([0, (y - mid) / up**2, z / half**2])
    return np.array([x, y, z]), n / np.linalg.norm(n)


def reveal(x, width, height, radius, depth, q):
    """Ring of a window, as deep behind the skin as asked; it follows the axis of the opening."""
    out = []
    for dx, dy in rounded_rect(width, height, radius, q):
        p, n = skin_frame(x + dx, AIR["windows"]["y"] + dy)
        out.append(p - n * depth)
    return np.array(out)


def blind_level(x):
    """Share of a window that its blind covers: the rule of build_aircraft.py, apart from one
    window beside the row of the story, which would be dark there."""
    k = np.sin(x * 12.9898 + 4.1) * 43758.5453
    k -= np.floor(k)
    if abs(x + 9.6) < 0.01:
        return 0.3
    return 0.0 if k < 0.62 else 1.0 if k > 0.9 else (k - 0.62) / 0.28 * 0.75


# ── Side wall ──────────────────────────────────────────────────────────────────
def lining(M, k0, k1, back=False):
    """Panels with two windows each, from bay k0 to bay k1 on starboard."""
    far = np.linalg.det(M.m[:3, :3]) < 0  # port is seen across the cabin only
    q = M.pick(5 if far else 6, 3, 2)
    for k in range(k0, k1):
        x1, x0 = bay(k), bay(k + 1)
        xw = (x0 + x1) / 2
        if M.level == 0 and not far:
            q = 10 if abs(xw + 10.21) < 0.7 else 6
        a, b = x0 + (0.002 if k % 2 else 0), x1 - (0.002 if k % 2 == 0 else 0)
        ya, yb = 0.36, 1.09  # part of the wall that holds the window
        hole = reveal(xw, 0.42, 0.62, 0.19, 0.155, q)
        hole[:, 2] = [lining_z(p[0], p[1]) for p in hole]
        n = len(hole)
        # Points of the hole and of the field around it belong together in pairs.
        outer = np.empty_like(hole)
        corner = [(b, ya), (b, yb), (a, yb), (a, ya)]
        mid = [c * (q + 1) + q / 2 for c in range(4)]
        for i in range(n):
            for c in range(4):
                i0, i1 = mid[c], mid[(c + 1) % 4] + (n if c == 3 else 0)
                for j in (i, i + n):
                    if i0 <= j <= i1:
                        t = (j - i0) / (i1 - i0)
                        p = np.array(corner[c]) * (1 - t) + np.array(corner[(c + 1) % 4]) * t
                        outer[i] = (*p, lining_z(*p))
        if M.level < 2:
            rings = [outer, hole]
            lip = M.pick((0.008, 0.026), (0.02,))
            for d in lip:
                w = 0.42 - 0.9 * d
                r1 = reveal(xw, w, w + 0.2, 0.19 - 0.4 * d, 0.155 - d * 0.55, q)
                r1[:, 2] = np.maximum(r1[:, 2], [lining_z(p[0], p[1]) + d * 0.6 for p in r1])
                rings.append(r1)
            rings += [reveal(xw, 0.345, 0.535, 0.155, 0.124, q), reveal(xw, 0.32, 0.51, 0.148, 0.1165, q)]
        else:
            rings = [outer, hole, reveal(xw, 0.32, 0.51, 0.148, 0.1165, q)]
        M.grid(rings, "lining", (0, 0, -1), 50, wrap=True)
        rows = [steps(ya, 0.02, M.pick(0.2 if far else 0.12, 0.2, 0.4)), steps(TOP_WALL, yb, M.pick(0.08 if far else 0.05, 0.14, 0.2))]
        for ys in rows:
            M.grid([[(x, y, lining_z(x, y)) for x in (a, b)] for y in ys], "lining", (0, 0, -1))
        # Lower panel, set back by a hand's breadth of shadow, with the grille of the return air.
        z = lambda y, d=0.0: [(x, y, lining_z(x, y) - d) for x in (a, b)]  # noqa: E731
        if M.level == 0:
            M.grid([z(0.02), z(0.012, -0.006), z(0.004, -0.006), z(-0.004, 0.004), z(-0.02, 0.006)], "lining-low", (0, 0, -1), 60)
        ys = (-0.02, -0.1, FLOOR + 0.06, FLOOR)
        M.grid([z(y, 0.006) for y in ys[:2]], "lining-low", (0, 0, -1))
        lo, hi = z(ys[2], 0.006), z(ys[1], 0.006)
        M.quad(lo[1], lo[0], hi[0], hi[1], "pic:grille" if M.level < 2 else "lining-low", (0, 0, -1))
        M.grid([z(y, 0.006) for y in ys[2:]], "shell-dark", (0, 0, -1))
        if k % 2 == 1 and M.level < 2 and k + 1 < N:
            M.grid([[(x, y, lining_z(x, y) + 0.004) for x in (x0 - 0.01, x0 + 0.01)] for y in [*steps(TOP_WALL, yb, 0.05)[:-1], *steps(yb, FLOOR, 0.12)]], "joint", (0, 0, -1))
        window(M, xw, q)
        if back:
            lining_back(M, rings, outer, rows, a, b, k, q)


def window(M, xw, q):
    """Blind and the thin pane that passengers can touch."""
    share = blind_level(xw)
    if M.level == 2:
        ring = reveal(xw, 0.32, 0.51, 0.148, 0.1165, q)
        if share > 0.5:
            M.add(ring, fan(len(ring)), "unit", facing=(0, 0, -1), both=True)
        return
    pane = reveal(xw, 0.336, 0.526, 0.152, 0.121, q)
    M.add(pane, fan(len(pane)), "clear", facing=(0, 0, -1))
    ring = reveal(xw, 0.35, 0.54, 0.157, 0.128, q)
    if share > 0:
        hi, lo = ring[:, 1].max(), ring[:, 1].min()
        cut = hi - share * (hi - lo)
        out = []
        for p, w in zip(ring, np.roll(ring, -1, 0)):
            if p[1] >= cut:
                out.append(p)
            if (p[1] - cut) * (w[1] - cut) < 0:
                out.append(p + (w - p) * (cut - p[1]) / (w[1] - p[1]))
        M.add(out, fan(len(out)), "unit", facing=(0, 0, -1), both=True)
    else:
        cut = ring[:, 1].max() - 0.03
    # The grip of the blind.
    p, n = skin_frame(xw, cut + 0.035)
    p = p - n * 0.13
    if M.level == 0:
        M.box(xw - 0.05, xw + 0.05, p[1] - 0.006, p[1] + 0.006, p[2] - 0.007, p[2] + 0.004, "white", 0.003)


def fan(n):
    out, lo, hi = [], 0, n - 1
    while hi - lo > 1:
        out.append((lo, lo + 1, hi) if hi - lo == 2 else (lo, lo + 1, hi - 1, hi))
        lo, hi = lo + 1, hi - 1
    return out


def lining_back(M, rings, outer, rows, a, b, k, q):
    """The side of the panels that faces the fuselage: raw laminate with ribs."""
    if M.level:
        M.grid([[(x, y, lining_z(x, y) + 0.005) for x in (a, b)] for y in steps(TOP_WALL, FLOOR, 0.25)], "lining-back", (0, 0, 1))
        return
    d = np.array([0, 0, 0.005])
    wider = lambda ring, e: ring + (ring - ring.mean(0)) * [e / 0.17, e / 0.27, 0]  # noqa: E731
    M.grid([outer + d, rings[1] + d, wider(rings[3], 0.005) + d, wider(rings[-2], 0.007), wider(rings[-1], 0.006)], "lining-back", (0, 0, 1), 50, wrap=True)
    M.grid([wider(rings[-1], 0.006), rings[-1]], "lining-back", (0, 0, 1), 50, wrap=True)
    for ys in rows:
        M.grid([[(x, y, lining_z(x, y) + 0.005) for x in (a, b)] for y in ys], "lining-back", (0, 0, 1))
    M.grid([[(x, y, lining_z(x, y) + 0.005) for x in (a, b)] for y in (0.02, -0.16, FLOOR)], "lining-back", (0, 0, 1))
    for y in (1.14, 0.3, 0.04):
        z = [lining_z(x, y) + 0.005 for x in (a, b)]
        M.grid([[(a, y - 0.012, z[0]), (b, y - 0.012, z[1])], [(a, y - 0.008, z[0] + 0.01), (b, y - 0.008, z[1] + 0.01)], [(a, y + 0.008, z[0] + 0.01), (b, y + 0.008, z[1] + 0.01)], [(a, y + 0.012, z[0]), (b, y + 0.012, z[1])]], "rib", (0, 0, 1), 20)


# ── Bins and ceiling ───────────────────────────────────────────────────────────
def along(M, x0, x1):
    """Stations between two frames; towards the tail the section changes, so there are more."""
    return np.array([x1, x0]) if x0 > -13 else np.array([x1, (x0 + x1) / 2, x0])


N = 20  # bays between two frames in the opening
L = int(round((FORE - CUT_LINING) / BAY))  # bay at which the cutaway passes through the bins
# Bags in the bins that are cut: z, y of the lower side, width, height, depth, lean, finish.
SIDE_BAGS = ((2.08, 1.385, 0.42, 0.2, 0.4, 23, "box-dark"), (2.03, 1.625, 0.28, 0.13, 0.34, 23, "leather-grey"))
CENTRE_BAGS = ((-0.31, 1.67, 0.44, 0.22, 0.42, 6, "belt"), (0.24, 1.655, 0.36, 0.25, 0.4, -4, "leather-grey"), (-0.28, 1.91, 0.34, 0.14, 0.32, 6, "paper"))


def bin_profile(level):
    door = section("sideBinDoor", (9, 5, 3)[level])
    low = section("sideBinBottom", (7, 4, 3)[level])
    return door, low


def cut_bin(M, outline, x, bags):
    """End of a bin where the cutaway passes through it: thin walls around a hollow with bags."""
    import shapely

    walls = shapely.Polygon(outline)
    hollow = walls.buffer(-0.022, join_style="mitre").simplify(0.004)
    p = np.array(hollow.exterior.coords)[:-1]
    for g in shapely.constrained_delaunay_triangles(walls.difference(hollow)).geoms:
        M.add([(x, y, z) for z, y in g.exterior.coords[:3]], [(0, 1, 2)], "honeycomb", facing=(1, 0, 0))
    mid = p.mean(0)
    deep = x - 0.52
    for a, b in zip(p, np.roll(p, -1, 0)):
        n = mid - (a + b) / 2
        M.add([(x, a[1], a[0]), (x, b[1], b[0]), (deep, b[1], b[0]), (deep, a[1], a[0])], [(0, 1, 2, 3)], "bin-top", facing=(0, n[1], n[0]))
    polygon(M, [(deep, y, z) for z, y in p], "bin-top", (1, 0, 0))
    for z, y, w, h, d, deg, key in bags:
        with M.at(shift(x - 0.02 - d / 2, y, z) @ turn(deg, "x")):
            M.box(-d / 2, d / 2, 0, h, -w / 2, w / 2, key, 0.025)
            M.box(d / 2, d / 2 + 0.006, h * 0.12, h * 0.16, -w * 0.4, w * 0.4, "clamp")
            M.tube([(d / 2 - 0.01, h * 0.62, -0.05), (d / 2 + 0.022, h * 0.62, -0.045), (d / 2 + 0.022, h * 0.62, 0.045), (d / 2 - 0.01, h * 0.62, 0.05)], 0.007, "clamp", 6)


def side_bins(M, k0, k1):
    """Bins at the wall, one for every two bays, with the service strip below them."""
    door, low = bin_profile(M.level)
    for k in range(k0, k1, 2):
        x1, x0 = bay(k), bay(min(k + 2, k1))
        gap = 0.003
        xs = along(M, x0 + gap, x1 - gap)
        put = lambda q, dz=0.0: [[(x, y, z - taper(x) + dz) for x in xs] for z, y in q]  # noqa: B023,E731
        mid = np.array([2.0, 1.75])
        if M.level == 0:
            # The edge of the door turns in, and a line of shadow lies below it.
            ends = []
            for x, e in ((xs[0], -1), (xs[-1], 1)):
                ends.append([[(x, y, z - taper(x)), (x - e * -0.0 + e * 0.004, y + (mid[1] - y) * 0.03, z - taper(x) + (mid[0] - z) * 0.03)] for z, y in door])
            M.grid(put(door), "bin", (0, -0.4, -1), 60)
            for e in ends:
                M.grid(e, "joint", None, both=True)
            lip = np.array([door[-1], door[-1] + [0.006, 0.006], low[0] + [0.012, 0.004], low[0] + [0.02, -0.011]])
            M.grid(put(lip), "joint", (0, -1, -0.3), 30)
            low2 = np.vstack([[low[0] + [0.02, -0.011]], low[1:]])
            M.grid(put(low2), "bin", (0, -1, -0.2), 60)
            # Latch: a shallow oval in the lower part of the door.
            for x in ((xs[0] + xs[-1]) / 2,):
                z, y = door[-3]
                z2, y2 = door[-2]
                t = np.array([z2 - z, y2 - y])
                t /= np.linalg.norm(t)
                o = np.array([t[1], -t[0]])
                ring = [(x + dx, y + t[1] * dy + o[1] * 0.0015, z - taper(x) + t[0] * dy + o[0] * 0.0015) for dx, dy in rounded_rect(0.13, 0.034, 0.017, 3)]
                M.add(ring, fan(len(ring)), "unit", facing=(0, -0.5, -1))
                ring = [(x + dx, y + t[1] * dy + o[1] * 0.0025, z - taper(x) + t[0] * dy + o[0] * 0.0025) for dx, dy in rounded_rect(0.08, 0.018, 0.009, 3)]
                M.add(ring, fan(len(ring)), "shell-dark", facing=(0, -0.5, -1))
        else:
            M.grid(put(np.vstack([door, low])), "bin", (0, -0.6, -1), 50)
        # Back, top and ends.
        zt = door[0, 0]
        back = [(zt, 1.95), (zt + 0.03, 2.0), (1.9, 2.02), (2.06, 1.93), (2.27, 1.7), (2.43, 1.45), (2.49, TOP_WALL)]
        if M.level == 2:
            back = [back[i] for i in (0, 2, 4, 6)]
        M.grid([[(x, y, min(z - taper(x), wall(x, y, 0.146))) for x in xs] for z, y in back], "bin-top", (0, 1, 0.8), 50)
        outline = np.vstack([door, low[1:], np.array(back)[::-1][1:-1]])
        for x, e in ((xs[0], 1), (xs[-1], -1)):
            ring = [(x, y, min(z - taper(x), wall(x, y, 0.146))) for z, y in outline]
            if k == L and k0 == L and e > 0 and M.level == 0:
                cut_bin(M, [(q[2], q[1]) for q in ring], x, SIDE_BAGS)
                continue
            polygon(M, ring, "bin", (e, 0, 0))
        if M.level == 0:
            for q in (0.2, 0.8):
                x = xs[0] + (xs[-1] - xs[0]) * q
                M.box(x - 0.012, x + 0.012, 2.0, 2.035, 1.72 - taper(x), 1.95 - taper(x), "aluminium", skip="b")


def polygon(M, ring, key, facing, uv=None):
    """Triangles of any outline."""
    import shapely

    ring = np.asarray(ring, float)
    d = np.abs(np.asarray(facing, float))
    plane = [1, 2] if d[0] >= max(d[1], d[2]) else [0, 2] if d[1] >= d[2] else [0, 1]
    p = ring[:, plane]
    index = {(round(a, 6), round(b, 6)): i for i, (a, b) in enumerate(p)}
    tris = shapely.constrained_delaunay_triangles(shapely.Polygon(p)).geoms
    M.add(ring, [tuple(index[round(a, 6), round(b, 6)] for a, b in g.exterior.coords[:3]) for g in tris], key, facing=facing, uv=uv)


def service_side(M, rows):
    """Service units below the side bins: one for every row of seats."""
    if M.level == 2:
        return
    _, low = bin_profile(0)
    for k in rows:
        x = row_x(k) + 0.22
        service(M, x, lambda z, x=x: (z - taper(x), float(np.interp(z, low[:, 0], low[:, 1]))), 1.92, 2.2)


def service(M, x, at, z0, z1, width=0.62):
    """Lights, air nozzles, signs without writing and a loudspeaker, in an oval panel."""
    (a, ya), (b, yb) = at(z0), at(z1)
    e = np.array([0, yb - ya, b - a])
    size = np.linalg.norm(e)
    e /= size
    n = np.cross(e, [1, 0, 0])
    n *= -np.sign(n[1])
    o = np.array([x, (ya + yb) / 2, (a + b) / 2]) + n * 0.004
    P = lambda u, v, h=0.0: o + np.array([u, 0, 0]) + e * v + n * h  # noqa: E731
    q = M.pick(4, 2)
    ring = rounded_rect(width, size * 0.92, size * 0.4, q)
    if M.level == 0:
        M.grid([[P(u, v, -0.006) for u, v in ring], [P(u, v) for u, v in inset(ring, 0.004)]], "joint", None, 30, wrap=True, both=True)
        ring = inset(ring, 0.004)
    pts = [P(u, v) for u, v in ring]
    M.add(pts, fan(len(pts)), "unit", facing=n)
    if M.level:
        return
    for i in range(3):
        u = -0.2 + i * 0.075
        far = np.linalg.det(M.m[:3, :3]) < 0  # port is far away in every view
        for v, rad, key, h in ((-0.03, 0.026, "cove", 0.004), (0.055, 0.017, "shell-dark", 0.012)):
            t = np.linspace(0, 2 * np.pi, 7 if far else 9)[:-1]
            c = [P(u + rad * np.cos(q), v + rad * np.sin(q), 0.001) for q in t]
            d = [P(u + rad * 0.72 * np.cos(q), v + rad * 0.72 * np.sin(q), h) for q in t]
            if not far:
                M.grid([c, d], "shell", n, 30, wrap=True)
            M.add(d, fan(len(t)), key, facing=n)
    for u, w, key in ((0.1, 0.13, "bezel"), (0.22, 0.07, "shell")):
        c = [P(u + p, q_, 0.0015) for p, q_ in rounded_rect(w, 0.07, 0.012, 2)]
        M.add(c, fan(len(c)), key, facing=n)


def centre_bins(M, k0, k1):
    half = section("centreBin", M.pick(13, 7, 4))
    for k in range(k0, k1, 2):
        x1, x0 = bay(k), bay(min(k + 2, k1))
        xs = np.array([x1 - 0.003, x0 + 0.003])
        line = np.vstack([half[::-1] * [-1, 1], half[1:]])
        M.grid([[(x, y, z) for x in xs] for z, y in line], "bin", (0, -1, 0), 50)
        top = [(-0.755, 2.12), (-0.72, 2.2), (-0.6, 2.23), (0.6, 2.23), (0.72, 2.2), (0.755, 2.12)]
        M.grid([[(x, y, z) for x in xs] for z, y in top], "bin-top", (0, 1, 0), 40)
        ring = np.vstack([line, np.array(top)[::-1][1:-1]])
        for x, e in ((xs[0], 1), (xs[-1], -1)):
            if k == L and k0 == L and e > 0 and M.level == 0:
                cut_bin(M, ring, x, CENTRE_BAGS)
                continue
            polygon(M, [(x, y, z) for z, y in ring], "bin", (e, 0, 0))
        if M.level == 0:
            xm = xs.mean()
            for side in (-1, 1):
                # Joint between door and underside, and the latch.
                for z, w, key in ((0.335, 0.004, "joint"),):
                    y = [float(np.interp(z + d, half[:, 0], half[:, 1])) - 0.0012 for d in (-w, w)]
                    M.grid([[(x, y[i], side * (z + d)) for x in xs] for i, d in enumerate((-w, w))], key, (0, -1, 0))
                z, dz = 0.45, 0.012
                y = lambda q: float(np.interp(q, half[:, 0], half[:, 1])) - 0.002  # noqa: E731
                ring = [(xm + dx, y(z + dy), side * (z + dy)) for dx, dy in rounded_rect(0.13, 2 * dz + 0.01, 0.016, 3)]
                M.add(ring, fan(len(ring)), "unit", facing=(0, -1, 0))
                ring = [(xm + dx, y(z + dy) - 0.001, side * (z + dy)) for dx, dy in rounded_rect(0.08, 0.018, 0.009, 3)]
                M.add(ring, fan(len(ring)), "shell-dark", facing=(0, -1, 0))
                for q in (0.2, 0.8):
                    x = xs[0] + (xs[1] - xs[0]) * q
                    M.box(x - 0.015, x + 0.015, 2.225, 2.26, side * 0.5 - 0.05, side * 0.5 + 0.05, "aluminium", skip="b")


def service_centre(M, rows):
    if M.level == 2:
        return
    half = section("centreBin", 13)
    for k in rows:
        for side in (-1, 1):
            service(M, row_x(k) + 0.22, lambda z: (z, float(np.interp(abs(z), half[:, 0], half[:, 1]))), side * 0.04, side * 0.3, 0.6)


def ceiling(M, k0, k1):
    """Panels above the starboard aisle with their coves of light."""
    n = M.pick(9, 5, 3)
    panel = section("aisleCeiling", n)
    inner = np.array([(z, y) for z, _, y in SHEET["section"]["centreCove"]["points"]])
    outer = np.array([(z, y) for z, _, y in SHEET["section"]["sideCove"]["points"]])
    for k in range(k0, k1, 2):
        x1, x0 = bay(k), bay(min(k + 2, k1))
        xs = along(M, x0 + 0.0025, x1 - 0.0025)
        # The inner edge stays, the outer one follows the bins.
        slide = lambda z, x: z - taper(x) * np.clip((z - 0.84) / 0.75, 0, 1)  # noqa: E731
        put = lambda q, dy=0.0: [[(x, y + dy, slide(z, x)) for x in xs] for z, y in q]  # noqa: B023,E731
        M.grid(put(panel), "ceiling", (0, -1, 0), 50)
        M.grid(put(inner), "cove", (0, 0, 1), 20)
        M.grid(put(outer), "cove", (0, 0, -1), 20)
        M.grid(put(panel[:: M.pick(2, 2, 1)], 0.012), "panel", (0, 1, 0), 50)
        if M.level < 2 and k + 2 < N:
            # What is seen in the joint to the next panel.
            x = xs[-1]
            line = np.vstack([inner[::-1] if abs(inner[0, 0] - panel[0, 0]) < abs(inner[-1, 0] - panel[0, 0]) else inner, panel, outer if abs(outer[0, 0] - panel[-1, 0]) < abs(outer[-1, 0] - panel[-1, 0]) else outer[::-1]])
            M.grid([[(x + dx, y + 0.005, slide(z, x)) for dx in (0.02, -0.024)] for z, y in line], "joint", (0, -1, 0), 50)
        if M.level < 2:
            for x, e in ((xs[0], 1), (xs[-1], -1)):
                M.grid([[(x, y, slide(z, x)), (x, y + 0.012, slide(z, x))] for z, y in panel[::2]], "honeycomb", (e, 0, 0))
        if M.level == 0:
            for z in (1.02, 1.5):
                y = float(np.interp(z, panel[:, 0], panel[:, 1])) + 0.012
                M.box(xs[-1] + 0.03, xs[0] - 0.03, y, y + 0.018, slide(z, xs[0]) - 0.01, slide(z, xs[0]) + 0.01, "panel", skip="blr")


# ── Structure and insulation ───────────────────────────────────────────────────
STRINGER = 0.25 / 2.94  # radians between stringers
UP = np.pi / 2


def rim(x, angle, depth):
    return s.skin(np.float64(x), np.float64(angle), -depth)


def angle_at(x, y, port=False):
    a = float(s.angle_at(np.float64(x), np.float64(y)))
    return np.pi - a if port else a


def stringers(a0, a1, windows=True):
    """Angles of the stringers between two angles. None crosses the windows."""
    out = []
    for j in range(-26, 26):
        a = UP + (j + 0.5) * STRINGER
        y = 3.01 * np.sin(a)
        if a0 + 0.02 < a < a1 - 0.02 and not (windows and 0.44 < y < 1.1 and a < UP):
            out.append(a)
    return out


def frame(M, x, a0, a1, flange=0.034):
    """One frame: a web with cut-outs for the stringers, a flange inside and feet on the skin."""
    if M.level == 2:
        a = steps(a0, a1, 0.16)
        M.grid([[rim(x, q, 0.02) for q in a], [rim(x, q, 0.114) for q in a]], "primer", None, 60, both=True)
        return
    if M.level == 1:
        at = lambda d, dx=0.0: [rim(x + dx, q, d) for q in steps(a0, a1, 0.1)]  # noqa: E731
        for e in (1, -1):
            M.grid([at(0.03, e * 0.0018), at(0.114, e * 0.0018)], "primer", (e, 0, 0), 60)
        for d, out in ((0.1175, False), (0.114, True)):
            M.grid([at(d), at(d, flange)], "primer", None, 60, outward=out)
        M.grid([at(0.03, -0.01), at(0.03, 0.01)], "primer", None, 60, outward=True)
        return
    cut = 0.046 / 2.94
    edges = [(a0, False)]
    for a in stringers(a0, a1, windows=False):
        if a - cut > a0 and a + cut < a1:
            edges += [(a - cut, True), (a + cut, False)]
    edges.append((a1, False))
    a = [e[0] for e in edges]
    at = lambda d, dx=0.0: [rim(x + dx, q, d) for q in a]  # noqa: E731
    w = 0.0018
    notch = lambda i, j: edges[j][1]  # noqa: E731
    for e in (1, -1):
        M.grid([at(0.048, e * w), at(0.114, e * w)], "primer", (e, 0, 0), 60)
        M.grid([at(0.012, e * w), at(0.048, e * w)], "primer", (e, 0, 0), 60, skip=notch)
    M.grid([at(0.1175, -w), at(0.1175, flange)], "primer", None, 60, outward=False)
    M.grid([at(0.114, -w), at(0.114, flange)], "primer", None, 60, outward=True)
    M.grid([at(0.0155, -0.026), at(0.0155, -w)], "primer", None, 60, skip=notch, outward=False)
    M.grid([at(0.012, -0.026), at(0.012, w)], "primer", None, 60, skip=notch, outward=True)
    if M.level == 0:
        M.grid([at(0.114, flange), at(0.1175, flange)], "primer-light", (1, 0, 0), 60)


# Frames from which access points and cables hang; they stay when all seats are shown.
CARRIERS = (2, 3, 4, 15, 16, 17)


def frames(M, which=CARRIERS):
    """Frames from the floor on starboard over the crown to the bins on port."""
    for k in which:
        x = bay(k)
        frame(M, x, angle_at(x, FLOOR - 0.2), angle_at(x, 1.3, True))


def frames_more(M):
    frames(M, [k for k in range(1, 20) if k not in CARRIERS])


def stringer(M, xs, a):
    if M.level == 2:
        return
    w = np.array([-0.036, -0.018, -0.012, 0.012, 0.018, 0.036]) / 2.94
    # The shell of the aircraft is a mesh: between its corners it lies up to 11 mm inside the true skin.
    d = np.array([0.015, 0.0165, 0.041, 0.041, 0.0165, 0.015])
    if M.level:
        w, d = w[[0, 2, 3, 5]], d[[0, 2, 3, 5]]
    for e, deeper in ((True, 0.0), (False, 0.002)):
        M.grid([[rim(x, a + p, q + deeper) for x in xs] for p, q in zip(w, d)], "primer-light", None, 25, outward=e)


def stations(k0, k1):
    """Few points where the fuselage is straight, one for each frame where it tapers."""
    keep = [k for k in range(k0, k1 + 1) if k in (k0, k1) or k >= 12]
    return [bay(k) for k in keep]


def pillow(x):
    """Depth of the outer face of a blanket, which swells between the frames."""
    u = ((FORE - x) / BAY) % 1
    u = 0.0 if u > 0.9999 else u
    return 0.088 - 0.044 * abs(np.sin(np.pi * u)) ** 0.55


def blankets_side(M, k0, k1):
    q = M.pick(4, 2, 1)
    across = np.array([0, 0.07, 0.2, 0.5, 0.8, 0.93, 1]) if M.level == 0 else np.array([0, 0.15, 0.5, 0.85, 1])
    for k in range(k0, k1):
        x1, x0 = bay(k) - 0.004, bay(k + 1) + 0.004
        xw = (x0 + x1) / 2

        def P(x, y, extra=0.0):
            p, n = skin_frame(x, y)
            return p - n * (pillow(x) + extra)

        ya, yb, top, low = 0.4, 1.1, AIR["opening"]["cuts"]["high"] - 0.01, AIR["opening"]["cuts"]["low"] + 0.01
        hole = reveal(xw, 0.4, 0.59, 0.19, 0.06, q)
        ring = []
        per, n = q + 1, 4 * (q + 1)
        corner = [(x1, ya), (x1, yb), (x0, yb), (x0, ya)]
        for i in range(n):
            for c in range(4):
                i0, i1 = c * per + q / 2, (c + 1) * per + q / 2
                for j in (i, i + n):
                    if i0 <= j <= i1:
                        t = (j - i0) / (i1 - i0)
                        p = np.array(corner[c]) * (1 - t) + np.array(corner[(c + 1) % 4]) * t
            ring.append(p)
        ring = np.array(ring)
        outer = np.array([P(*p) for p in ring])
        middle = np.array([P(p[0] * 0.5 + h[0] * 0.5, p[1] * 0.5 + h[1] * 0.5, -0.002) for p, h in zip(ring, hole)])
        rings = [outer, middle, hole, reveal(xw, 0.375, 0.565, 0.18, 0.1, q)] if M.level == 0 else [outer, hole, reveal(xw, 0.375, 0.565, 0.18, 0.1, q)]
        M.grid(rings, "foil", (0, 0, 1), 60, wrap=True)
        xs = x0 + (x1 - x0) * across
        for ys in (steps(low, ya, 0.22), steps(yb, top, 0.2)):
            M.grid([[P(x, y) for x in xs] for y in ys], "foil", (0, 0, 1), 60)
        if M.level == 0:
            for x in (x0 + 0.045, x1 - 0.045):
                for y in (-0.1, 0.24, 1.28):
                    stud(M, P(x, y, -0.003), skin_frame(x, y)[1])
    a0, a1 = angle_at(-8, low), angle_at(-8, top)
    for a in stringers(a0, a1):
        stringer(M, stations(k0, k1), a)


def stud(M, p, n):
    """Cap that holds a blanket."""
    a = np.cross(n, [1, 0, 0])
    a /= np.linalg.norm(a)
    ring = [p + 0.014 * (np.array([1, 0, 0]) * np.cos(t) + a * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 7)[:-1]]
    M.add([*ring, p + n * 0.005], [(i, (i + 1) % 6, 6) for i in range(6)], "white", 80, facing=n)


def blankets_crown(M, k0, k1):
    high = AIR["opening"]["cuts"]["high"] + 0.01
    across = np.array([0, 0.07, 0.2, 0.5, 0.8, 0.93, 1]) if M.level == 0 else np.array([0, 0.15, 0.5, 0.85, 1])
    for k in range(k0, k1):
        x1, x0 = bay(k) - 0.004, bay(k + 1) + 0.004
        xs = x0 + (x1 - x0) * across
        t = np.linspace(0, 1, M.pick(21, 12, 8))
        M.grid([[rim(x, (1 - q) * angle_at(x, high) + q * angle_at(x, high, True), pillow(x) + 0.006 * np.sin(q * 40)) for x in xs] for q in t], "foil", (0, 1, 0), 60)
        if M.level == 0:
            for x in (x0 + 0.045, x1 - 0.045):
                for q in np.linspace(0.06, 0.94, 8):
                    a = (1 - q) * angle_at(x, high) + q * angle_at(x, high, True)
                    p = rim(x, a, pillow(x) - 0.003)
                    stud(M, p, np.array([0, np.sin(a), np.cos(a)]))
    if k1 == 20 and k0:
        # The cut edge of the blankets that stay: glass fibre between two films.
        x = bay(k0) - 0.003
        a = np.linspace(angle_at(x, high), angle_at(x, high, True), 30)
        M.grid([[rim(x, q, d) for q in a] for d in (0.05, 0.118)], "fibre", (1, 0, 0))
    for a in stringers(angle_at(-8, high), angle_at(-8, high, True)):
        stringer(M, stations(k0, k1), a)


# ── Above the ceiling ──────────────────────────────────────────────────────────
def strut(M, a, b, w, t, key):
    """A flat bar between two points."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    u = np.cross(d, [0, 0, 1]) if abs(d[2]) < 0.9 else np.cross(d, [1, 0, 0])
    u /= np.linalg.norm(u)
    v = np.cross(d, u)
    M.loft([[p + u * i * w / 2 + v * j * t / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in (a, b)], key, angle=20)


def crown_y(x, z, depth=0.118):
    """Height of the inner edge of the frames above a point."""
    top, _, half, mid = (float(q) for q in s.outline(x))
    return mid + (top - mid - depth) * np.sqrt(1 - (z / (half - depth)) ** 2)


def bundle(M, z, y, radius, key, seed, x0=AFT + 0.05, x1=FORE - 0.02):
    """Wires along the fuselage, held by a clamp at every frame and sagging a little between them."""
    r_ = np.random.default_rng(seed)
    pts = []
    for k in range(0, 21):
        x = min(max(bay(k), x0), x1)
        pts.append((x, y, z))
        if M.level == 0 and k < 20:
            pts.append((bay(k) - BAY / 2, y - 0.009 - 0.008 * r_.random(), z + 0.01 * (r_.random() - 0.5)))
    M.tube(pts, radius, key, M.pick(7, 4, 3))
    if M.level == 0:
        for k in range(1, 20):
            x = bay(k)
            M.box(x - 0.008, x + 0.008, y - radius - 0.004, y + radius + 0.004, z - radius - 0.004, z + radius + 0.004, "clamp")
            strut(M, (x, y + radius, z), (x, crown_y(x, z), z), 0.016, 0.004, "aluminium")


def crown_systems(M):
    """Air ducts, wires, and the rails that carry access points and the power unit."""
    for side in (-1, 1):
        z, y, rad = side * 0.36, 2.5, 0.105
        n = M.pick(16, 8, 5)
        M.tube([(AFT + 0.03, y, z), (FORE - 0.03, y, z)], rad, "duct", n)
        if M.level == 0:
            for k in range(20):
                x = bay(k) - 0.02
                M.tube([(x - 0.02, y, z), (x + 0.02, y, z)], rad + 0.004, "unit", n)
                if 0 < k:
                    strut(M, (bay(k), y + rad, z), (bay(k), crown_y(bay(k), z), z), 0.02, 0.004, "aluminium")
            for k in (3, 8, 13, 18):
                # Branch to the side, between two frames.
                x = bay(k) - BAY / 2
                if side > 0 and k < 13:
                    continue
                ys = (2.55, 2.5, 2.3)
                pts = [(x, y, z + side * 0.06), (x, 2.56, side * 0.8), *[(x, q, side * (wall(x, q, 0.2) - 0.02)) for q in ys[2:]], (x, 2.0, side * (wall(x, 2.0, 0.19)))]
                M.tube(pts, 0.04, "duct", 10)
    bundle(M, -0.72, 2.68, 0.02, "wire", 1)
    bundle(M, -0.82, 2.64, 0.013, "wire-dark", 2)
    bundle(M, 0.66, 2.7, 0.016, "wire", 3)
    bundle(M, -1.32, 2.4, 0.016, "wire", 4)


def equipment_rails(M):
    """Rails that carry the access points and the power unit, and the rods that hold them."""
    for (x, y, z, _), (xa, xb) in zip(layout_places("access-point"), ((bay(2), bay(3)), (bay(15), bay(17)))):
        for dz in (-0.1, 0.1):
            zz = z + dz
            M.box(xb - 0.02, xa + 0.02, y + 0.045, y + 0.065, zz - 0.012, zz + 0.012, "aluminium")
            for xf in (xa, xb):
                M.tube([(xf, y + 0.065, zz), (xf, crown_y(xf, zz), zz)], 0.006, "steel", 6, False)
    x, y, z = POWER_UNIT
    for dz in (-0.1, 0.1):
        zz = z + dz
        M.box(bay(2) - 0.02, bay(1) + 0.02, y + 0.076, y + 0.094, zz - 0.012, zz + 0.012, "aluminium")
        for xf in (bay(1), bay(2)):
            M.tube([(xf, y + 0.09, zz), (xf, crown_y(xf, zz), zz)], 0.006, "steel", 6, False)


_layout = None


def layout_places(name):
    global _layout
    if _layout is None:
        _layout = json.loads(LAYOUT.read_text())
    return _layout["places"][name]


# ── Floor and lower deck ───────────────────────────────────────────────────────
TRACKS = (-2.41, -1.51, -0.45, 0.45, 1.51, 2.41)


def floor_piece(M, x0, x1, z0, z1, edges=""):
    """Floor panels with carpet. None as a side means the wall. `edges` f, a, i show the cut."""
    size = M.pick(0.31, 0.61, 1.3)
    xs = steps(x0, x1, size)
    lo = lambda x: -lining_z(x, FLOOR) if z0 is None else z0  # noqa: E731
    hi = lambda x: lining_z(x, FLOOR) if z1 is None else z1  # noqa: E731
    marks = [q for q in (-1.225, -0.765, 0.765, 1.225) if (z0 is None or q > z0 + 0.01) and (z1 is None or q < z1 - 0.01)]
    bounds = [None, *marks, None]
    for a, b in zip(bounds, bounds[1:]):
        za, zb = (lambda x, a=a: lo(x) if a is None else a), (lambda x, b=b: hi(x) if b is None else b)
        n = len(steps(za(-8), zb(-8), size)) - 1
        middle = (za(-8) + zb(-8)) / 2
        key = "cloth:aisle" if 0.765 < abs(middle) < 1.225 else "cloth:carpet"
        M.grid([[(x, FLOOR, za(x) + (zb(x) - za(x)) * k / n) for k in range(n + 1)] for x in xs], key, (0, 1, 0))
    for z in TRACKS:
        if (z0 is None or z > z0) and (z1 is None or z < z1) and M.level < 2:
            e = 0.0175
            M.grid([[(x, FLOOR + 0.002, z - e), (x, FLOOR + 0.002, z + e)] for x in (x0, x1)], "aluminium", (0, 1, 0))
    thick = 0.014
    M.grid([[(x, FLOOR - thick, lo(x)), (x, FLOOR - thick, hi(x))] for x in steps(x0, x1, 2)], "panel", (0, -1, 0))
    for name, x, e in (("f", x1, 1), ("a", x0, -1)):
        if name in edges:
            M.grid([[(x, y, lo(x)), (x, y, hi(x))] for y in (FLOOR, FLOOR - 0.003, FLOOR - thick)], ["cloth:aisle", "honeycomb"], (e, 0, 0))
    if "i" in edges:
        z, e = (z0, -1) if z0 is not None else (z1, 1)
        M.grid([[(x, y, z) for x in (x0, x1)] for y in (FLOOR, FLOOR - 0.003, FLOOR - thick)], ["cloth:aisle", "honeycomb"], (0, 0, e))


def floor(M):
    floor_piece(M, AFT, CUT_FLOOR, None, None, "f")
    floor_piece(M, CUT_FLOOR, FORE, None, FLOOR_INBOARD, "i")


def floor_hatch(M):
    floor_piece(M, CUT_FLOOR + 0.002, FORE, FLOOR_INBOARD + 0.002, None, "ai")


def beams(M, ks, z0, z1, tracks, posts):
    """Beams across the fuselage, rails under the seats and posts down to the lower frames."""
    top, low = FLOOR - 0.015, FLOOR - 0.225
    for k in ks:
        x = bay(k)
        wide = wall(x, -0.45, 0.1)
        za, zb = max(z0, -wide), min(z1, wide)
        n = max(1, round((zb - za) / M.pick(0.62, 1.3, 9)))
        zs = np.linspace(za, zb, n + 1)
        for a, b in zip(zs, zs[1:]):
            for e in (1, -1):
                xx = x + e * 0.0025
                M.quad((xx, low, a), (xx, low, b), (xx, top, b), (xx, top, a), "pic:beam" if M.level < 2 else "primer", (e, 0, 0))
        if M.level < 2:
            for y, e in ((top, -1), (low, 1)):
                M.grid([[(x - 0.035, y, q), (x + 0.035, y, q)] for q in (za, zb)], "primer-light", (0, -e, 0))
                M.grid([[(x - 0.035, y + e * 0.004, q), (x + 0.035, y + e * 0.004, q)] for q in (za, zb)], "primer", (0, e, 0))
            for z in posts if k <= 6 else ():
                M.tube([(x, low, z), (x, HOLD, z)], 0.02, "primer-light", M.pick(8, 5), False)
    if M.level < 2:
        for z, xa, xb in tracks:
            M.box(xa, xb, top - 0.04, top, z - 0.016, z + 0.016, "primer-light", skip="lr" if M.level else "")


HATCH = int(np.ceil((FORE - CUT_FLOOR) / BAY))  # number of the first beam that stays whole


def floor_beams(M):
    beams(M, range(HATCH, 20), -9, 9, [(z, AFT, CUT_FLOOR if z > FLOOR_INBOARD else FORE) for z in TRACKS], (-1.75, 1.75))
    beams(M, range(1, HATCH), -9, FLOOR_INBOARD, (), (-1.75,))


def floor_beams_hatch(M):
    beams(M, range(1, HATCH), FLOOR_INBOARD + 0.001, 9, [(z, CUT_FLOOR + 0.001, FORE) for z in TRACKS if z > FLOOR_INBOARD], (1.75,))


def lower_deck(M):
    """Equipment bay: floor, frames and blankets of the lower half, and walls at both ends."""
    k1 = 6
    xs = [bay(k) for k in range(k1 + 1)]
    M.grid([[(x, HOLD, z * wall(x, HOLD, 0.055)) for z in np.linspace(-1, 1, M.pick(11, 7, 3))] for x in xs], "panel", (0, 1, 0))
    for side in (1, -1):
        with M.at(np.diag([1.0, 1, side, 1])):
            y0, y1 = HOLD - 0.02, FLOOR - 0.02
            for k in range(1, k1):
                frame(M, bay(k), angle_at(bay(k), y0), angle_at(bay(k), y1))
            n = M.pick(10, 5, 3)
            across = np.array([0, 0.07, 0.2, 0.5, 0.8, 0.93, 1]) if M.level == 0 else np.array([0, 0.2, 0.8, 1])
            for k in range(k1):
                a, b = bay(k + 1) + 0.004, bay(k) - 0.004
                rows = []
                for y in np.linspace(y0 - 0.1, y1, n):
                    rows.append([rim(x, angle_at(x, y), 0.07 + 0.03 * np.sin(np.pi * (x - a) / (b - a))) for x in a + (b - a) * across])
                M.grid(rows, "foil", (0, 0, -1), 60)
    y0, y1 = HOLD, FLOOR - 0.015
    for x, e in ((FORE - 0.03, -1), (BAY_END, 1)):
        ys = np.linspace(y0, y1, M.pick(9, 6, 4))
        M.grid([[(x, y, z * wall(x, y, 0.1)) for z in np.linspace(-1, 1, M.pick(9, 5, 3))] for y in ys], "lining-low", (e, 0, 0))
        if M.level < 2:
            for z in (-1.9, -1.15, -0.4, 0.4, 1.15, 1.9):
                M.box(x, x + e * 0.02, y0, y1, z - 0.02, z + 0.02, "rib", skip="bt")
            for y in (-0.75, -1.35):
                M.box(x, x + e * 0.014, y - 0.02, y + 0.02, -wall(x, y, 0.1), wall(x, y, 0.1), "rib", skip="nf")


def vents(M, x0, x1, y0, y1, z, e):
    M.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), "pic:vent", (0, 0, e))


def unit_box(M, x, y, z, w, h, d, key, front=-1, lamps=True, plugs=(), story=True):
    """A box for the rack. `front` is the side along z on which the handle is."""
    x0, x1, y0, y1 = x - w / 2, x + w / 2, y - h / 2, y + h / 2
    zf, zr = z + front * d / 2, z - front * d / 2
    M.box(x0, x1, y0, y1, min(zf, zr), max(zf, zr), key, 0.004)
    if M.level == 2:
        return
    # Rows of holes for the air on top, and on both flanks.
    e = 0.0008
    M.quad((x0 + 0.012, y1 + e, z + 0.12), (x1 - 0.012, y1 + e, z + 0.12), (x1 - 0.012, y1 + e, z - 0.12), (x0 + 0.012, y1 + e, z - 0.12), "pic:vent", (0, 1, 0))
    for xx, f in ((x0 - e, -1), (x1 + e, 1)) if story else ():
        M.quad((xx, y0 + 0.03, z - 0.13), (xx, y0 + 0.03, z + 0.13), (xx, y1 - 0.03, z + 0.13), (xx, y1 - 0.03, z - 0.13), "pic:vent", (f, 0, 0))
    if M.level:
        return
    back = -front
    if not story:
        # Only the side that a view can see: plugs on starboard, handles on port.
        if front < 0:
            M.box(x - min(w * 0.32, 0.03), x + min(w * 0.32, 0.03), y - 0.055, y + 0.055, zr, zr + back * 0.02, "shell-dark")
            return
    # Front: frame, handle, hold-down knobs, lamps.
    M.box(x0 + 0.005, x1 - 0.005, y0 + 0.012, y1 - 0.005, zf, zf + front * 0.004, "shell" if story else "box" if key == "box-mid" else "box-mid", 0.002 if story else 0)
    hx = x1 - 0.02 if w > 0.08 else x
    grip = [(hx, y0 + 0.05, zf), (hx, y0 + 0.05, zf + front * 0.032), (hx, y1 - 0.04, zf + front * 0.032), (hx, y1 - 0.04, zf)]
    M.tube(grip, 0.0045, "aluminium", 5 if story else 3)
    for xx in (x0 + 0.018, x1 - 0.018) if w > 0.08 else (x,):
        M.tube([(xx, y0 - 0.004, zf), (xx, y0 - 0.004, zf + front * 0.028)], 0.009, "steel", 8 if story else 5)
    if lamps:
        for i, c in enumerate(("lamp-green", "lamp-green", "lamp-amber")[: 3 if w > 0.1 else 2]):
            M.box(x0 + 0.015, x0 + 0.023, y1 - 0.04 - i * 0.018, y1 - 0.033 - i * 0.018, zf + front * 0.004, zf + front * 0.006, c)
        if w > 0.1:
            M.box(x0 + 0.02, x0 + 0.058, y0 + 0.045, y0 + 0.06, zf + front * 0.004, zf + front * 0.0055, "bezel")
    # Rear: block of contacts, or the plugs of the story.
    if not story:
        return
    if not plugs:
        M.box(x - min(w * 0.32, 0.03), x + min(w * 0.32, 0.03), y - 0.055, y + 0.055, zr, zr + back * 0.02, "shell-dark", 0.003 if story else 0)
    for px, py, kind in plugs:
        with M.at(shift(px, py, zr) @ turn(90 * back, "x")):
            if kind == "coax":
                M.lathe([(0.011, 0), (0.011, 0.006), (0.0075, 0.007), (0.0075, 0.02), (0.0095, 0.021), (0.0095, 0.034), (0.0062, 0.037), (0.0062, 0.05)], "gold", 10)
            else:
                M.box(-0.011, 0.011, 0, 0.008, -0.009, 0.009, "steel", 0.001)
                M.box(-0.008, 0.008, 0.008, 0.032, -0.007, 0.007, "graphite", 0.002)
                M.tube([(0, 0.032, 0), (0, 0.054, 0)], 0.0055, "graphite", 8)


def rack_frame(M, x0, x1, z0, z1, shelves):
    """Posts, trays with their back plates, and diagonal bars."""
    y0, y1 = HOLD, RACK["at"][1] + RACK["size"][1] / 2
    w = 0.028
    for x in (x0, (x0 + x1) / 2, x1):
        for z in (z0, z1):
            M.box(x - w / 2, x + w / 2, y0, y1, z - w / 2, z + w / 2, "primer-light", 0.002, skip="b")
    for z in (z0, z1):
        M.box(x0, x1, y1 - w, y1, z - w / 2, z + w / 2, "primer-light", 0.002)
    for x in (x0, (x0 + x1) / 2, x1):
        M.box(x - w / 2, x + w / 2, y1 - w, y1, z0, z1, "primer-light", 0.002)
    for y in shelves:
        M.box(x0, x1, y - 0.016, y, z0, z1, "aluminium", 0.002)
        for z in (z0, z1):
            M.box(x0, x1, y - 0.03, y + 0.012, z - 0.004, z + 0.004, "primer-light")


SHELVES = (-1.807, -1.477, -1.147)


def racks(M):
    """Two racks with the aisle between them. Only two of the boxes have a part in the story."""
    (cx, _, cz), (w, _, d) = RACK["at"], RACK["size"]
    r_ = np.random.default_rng(4)
    for side in (1, -1):
        zc = cz if side > 0 else -0.98
        z0, z1 = zc - d / 2, zc + d / 2
        x0, x1 = cx - w / 2, cx + w / 2
        rack_frame(M, x0, x1, z0, z1, SHELVES)
        for j, y in enumerate(SHELVES):
            x = x1 - 0.03
            while x > x0 + 0.08:
                u = float(r_.choice([0.0575, 0.09, 0.124, 0.157, 0.19]))
                if x - u < x0 + 0.02:
                    break
                mid = x - u / 2
                story = side > 0 and j == 2
                clash = story and any(abs(mid - q[0]) < u / 2 + BOX[0] / 2 + 0.004 for q in (SERVER, MODEM))
                if clash:
                    x -= 0.01
                    continue
                if r_.random() < 0.1 and not story:
                    x -= u
                    continue
                h = 0.194
                key = ("box-mid", "box-dark", "box-mid")[int(r_.integers(3))]
                front = -side
                unit_box(M, mid, y + h / 2, zc + front * 0.02 * side * 0, u - 0.006, h, 0.318, key, front, story=False)
                if M.level == 0 and side > 0:
                    loom(M, mid, y + h / 2, zc - front * 0.16, side, r_)
                x -= u + 0.004
            # Wires along the back of the shelf.
            M.tube([(x0 + 0.02, y + 0.01, zc + side * 0.3), (x1 - 0.02, y + 0.01, zc + side * 0.3)], 0.016, "wire", M.pick(8, 5, 3))
        if M.level < 2:
            for k, (x, key, rad) in enumerate(((x0 + 0.05, "wire", 0.02), (x1 - 0.05, "wire", 0.018), (x1 - 0.09, "wire-dark", 0.011))):
                M.tube([(x, HOLD, zc + side * 0.33), (x, -0.72, zc + side * 0.33), (x, -0.64, zc + side * 0.42), (x, -0.64, side * 2.3), (x, -0.5, side * 2.62)], rad, key, M.pick(8, 5))
        # Cooling air: a flat duct on top with a round connection.
        M.box(x0 + 0.02, x1 - 0.02, -0.795, -0.72, zc - side * 0.08 - 0.06, zc - side * 0.08 + 0.06, "duct", 0.012)
        if M.level < 2:
            M.tube([(x0 - 0.02, -0.757, zc - side * 0.08), (x0 - 0.12, -0.757, zc - side * 0.08), (BAY_END + 0.01, -0.8, zc - side * 0.2)], 0.045, "duct", M.pick(12, 6))


def cable_trays(M):
    """Trays that carry the cables from the wall to the rack, hung below the floor."""
    for x, z0, w in ((-8.77, 1.16, 0.03), (-7.56, 1.46, 0.045)):
        y, z1 = TRAY_Y - 0.006, 2.64
        M.box(x - w, x + w, y - 0.002, y, z0, z1, "primer-light")
        if M.level == 2:
            continue
        for e in (-1, 1):
            M.box(x + e * w - 0.001, x + e * w + 0.001, y - 0.002, y + 0.02, z0, z1, "primer-light")
        for z in np.linspace(z0 + 0.1, z1 - 0.1, M.pick(4, 2)):
            M.box(x - w, x + w, y + 0.0105, y + 0.0125, z - 0.006, z + 0.006, "clamp")


def loom(M, x, y, z, side, r_):
    """Wires from the contacts of a box to the bundle below it."""
    for dx in (-0.012, 0.012):
        M.tube([(x + dx, y + 0.03 * r_.uniform(-1, 1), z + side * 0.018), (x + dx, y, z + side * 0.06), (x + dx * 2, y - 0.07, z + side * 0.1), (x + dx * 3 + 0.02, y - 0.088, z + side * 0.14)], 0.005, "wire" if r_.random() < 0.7 else "wire-dark", 4, False)


def network_server(M):
    unit_box(M, *SERVER, *BOX[:2], BOX[2], "box-light", -1, plugs=((SERVER[0], -1.0, "lan"), (SERVER[0], -1.1, "lan")))


def modem(M):
    unit_box(M, *MODEM, *BOX[:2], BOX[2], "box-light", -1, plugs=((MODEM[0], -1.0, "lan"), (MODEM[0] + 0.017, -1.09, "coax"), (MODEM[0] - 0.017, -1.12, "coax")))


def access_point(M):
    """Flat tray with a plastic cover, hung from rails by four lugs, its plug on a short side."""
    M.box(-0.1015, 0.1015, -0.012, 0.037, -0.127, 0.127, "box", 0.006)
    M.box(-0.098, 0.098, -0.037, -0.012, -0.1235, 0.1235, "white", 0.01)
    if M.level == 2:
        return
    for k in range(9):
        z = -0.1 + k * 0.025
        M.box(-0.085, 0.085, 0.037, 0.0445, z - 0.002, z + 0.002, "box", skip="b")
    for x in (-0.118, 0.118):
        for z in (-0.1, 0.1):
            M.box(min(x, x * 0.8), max(x, x * 0.8), 0.03, 0.034, z - 0.014, z + 0.014, "steel")
            M.tube([(x * 0.97, 0.034, z), (x * 0.97, 0.047, z)], 0.005, "steel", 6)
    M.box(-0.05, 0.05, -0.006, 0.032, 0.127, 0.131, "shell-dark")
    with M.at(shift(0, -0.01, 0.127) @ turn(90, "x")):
        M.lathe([(0.014, 0), (0.014, 0.004), (0.012, 0.005), (0.012, 0.013), (0.0075, 0.016), (0.0055, 0.024)], "steel", 12)
    for x, key in ((0.035, "lamp-green"), (0.046, "lamp-green")):
        M.box(x - 0.003, x + 0.003, 0.008, 0.014, 0.131, 0.133, key)


def antenna_power_unit(M):
    x, y, z = POWER_UNIT
    M.box(x - 0.2285, x + 0.2285, y - 0.055, y + 0.07, z - 0.095, z + 0.095, "box", 0.005)
    M.box(x - 0.2285, x + 0.2285, y + 0.064, y + 0.07, z - 0.1145, z + 0.1145, "aluminium", 0.001)
    for k in range(M.pick(13, 6, 0)):
        zz = -0.084 + k * 0.168 / (M.pick(13, 6, 1) - 1)
        M.box(x - 0.21, x + 0.21, y - 0.07, y - 0.055, z + zz - 0.0022, z + zz + 0.0022, "box", skip="t")
    if M.level:
        return
    for dz, dy, rad in ((0.05, 0.02, 0.017), (-0.05, 0.02, 0.019), (0.0, -0.02, 0.012)):
        with M.at(shift(x + 0.2285, y + dy, z + dz) @ turn(-90, "z")):
            M.lathe([(rad + 0.004, 0), (rad + 0.004, 0.003), (rad, 0.004), (rad, 0.016), (rad * 0.6, 0.02), (rad * 0.45, 0.03)], "steel", 12)
    for k in range(6):
        for e in (-1, 1):
            xx = x - 0.2 + k * 0.08
            M.tube([(xx, y + 0.058, z + e * 0.105), (xx, y + 0.064, z + e * 0.105)], 0.005, "steel", 6)


def cable(M, name):
    import build_devices as d
    import travel as t

    c = cables()[name]
    line = t.rounded(c["points"], c["bend"])
    line = d.thin(line, M.pick(0.0006, 0.004, 0.012), M.pick(0.5, 1.5, 4))
    key = {"Ethernet": "cable-lan", "coaxial": "cable-coax"}.get(c["kind"], "wire-dark")
    M.tube(line, c["diameter"] / 2, key, M.pick(10, 5, 3))
    if M.level == 0 and name != "lan-server-modem":
        # Clamps hold it about every half metre.
        at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
        for q in np.arange(0.3, at[-1] - 0.2, 0.47):
            i = int(np.searchsorted(at, q)) - 1
            p = line[i] + (line[i + 1] - line[i]) * (q - at[i]) / (at[i + 1] - at[i])
            e = (line[i + 1] - line[i]) / np.linalg.norm(line[i + 1] - line[i])
            M.tube([p - e * 0.005, p + e * 0.005], c["diameter"] / 2 + 0.0022, "clamp", 8)


# ── Seats ──────────────────────────────────────────────────────────────────────
LEAN = 17.0


def pad(M, outline, profile, keys, angle=60, low=True):
    """A cushion: an outline in the plane of the frame (x, z) that rises through (inset, height)."""
    rings = [np.column_stack([q[:, 0], np.full(len(q), h), q[:, 1]]) for q, h in ((shrink(outline, d), h) for d, h in profile)]
    if isinstance(keys, str):
        return M.loft(rings, keys, (low, True), angle)
    # Rings of one body in several colours: normals are kept by drawing it once for each colour.
    n = len(rings[0])
    v = np.vstack(rings)
    faces, names = [], []
    for i in range(len(rings) - 1):
        for j in range(n):
            faces.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
            names.append(keys[i])
    top = (len(rings) - 1) * n
    faces += [tuple(top + i for i in q) for q in fan(n)]
    names += [keys[-1]] * len(fan(n))
    if low:
        faces += [tuple(q[::-1]) for q in fan(n)]
        names += [keys[0]] * len(fan(n))
    M.add(v, faces, names, angle, facing="out")


def back_frame(dz):
    """Frame of a seat back: its x runs up the back, y out of the front, z to starboard."""
    a = np.radians(LEAN)
    m = np.eye(4)
    m[:3, 0] = (-np.sin(a), np.cos(a), 0)
    m[:3, 1] = (np.cos(a), np.sin(a), 0)
    m[:3, 2] = (0, 0, -1)
    m[:3, 3] = (0.035, 0.42, dz)
    return m


def plan(x0, x1, width, radius, q, dz=0.0):
    ring = rounded_rect(x1 - x0, width, radius, q)
    return ring + [(x0 + x1) / 2, dz]


def seat(M, dz, fine, table=True):
    q = M.pick(3, 2, 1) if not fine else 6
    # Cushion, a little higher in front.
    with M.at(shift(0.0, 0.0, dz) @ turn(3.5, "z")):
        outline = plan(0.0, 0.485, 0.452, 0.06, q)
        if fine:
            pad(M, outline, [(0.03, 0.325), (0.008, 0.333), (0, 0.35), (0, 0.395), (0.004, 0.412), (0.014, 0.424), (0.018, 0.4235), (0.022, 0.4265), (0.045, 0.433), (0.1, 0.439), (0.16, 0.441)], ["cloth:seat-side"] * 6 + ["cloth:seat"] * 5)
        elif M.level == 0:
            pad(M, outline, [(0.02, 0.33), (0, 0.35), (0, 0.4), (0.016, 0.424), (0.07, 0.437)], ["cloth:seat-side"] * 3 + ["cloth:seat"] * 2)
        else:
            pad(M, outline, [(0, 0.34), (0.0, 0.41), (0.03, 0.436)], "cloth:seat", low=False)
        if M.level < 2:
            M.box(0.02, 0.45, 0.3, 0.335, -0.2, 0.2, "graphite", skip="t")
    with M.at(back_frame(dz)):
        # Front: the cushion of the back with darker borders, then the head rest.
        outline = plan(-0.02, 0.805, 0.426, 0.085, q)
        if fine:
            pad(M, outline, [(0.012, -0.03), (0, -0.018), (0, 0.016), (0.005, 0.031), (0.016, 0.041), (0.021, 0.0405), (0.026, 0.0435), (0.05, 0.05), (0.1, 0.055), (0.15, 0.056)], ["cloth:seat-side"] * 5 + ["cloth:seat"] * 5)
        elif M.level == 0:
            pad(M, outline, [(0.008, -0.026), (0, -0.01), (0, 0.022), (0.02, 0.042), (0.08, 0.053)], ["cloth:seat-side"] * 3 + ["cloth:seat"] * 2)
        else:
            pad(M, outline, [(0, -0.026), (0, 0.02), (0.035, 0.05)], "cloth:seat", low=False)
        head(M, q, fine)
        if M.level == 2:
            with M.at(np.diag([1.0, -1, 1, 1])):
                pad(M, plan(0.0, 0.78, 0.405, 0.08, q), [(0, 0.02), (0.015, 0.052)], "shell", 50, False)
                M.box(0.5, 0.67, 0.052, 0.0535, -0.135, 0.135, "screen", skip="b")
            return
        rear(M, q, fine, table)


def head(M, q, fine):
    if not fine and M.level == 0:
        pad(M, plan(0.575, 0.803, 0.196, 0.016, 1), [(0, 0.004), (0, 0.07), (0.014, 0.088)], "leather", 70, False)
        for e in (-1, 1):
            with M.at(shift(0.69, 0.05, e * 0.1) @ turn(-e * 20, "x") @ shift(-0.69, -0.05, 0)):
                pad(M, plan(0.582, 0.797, 0.094, 0.038, 1, e * 0.049), [(0, 0.004), (0, 0.072), (0.016, 0.089)], "leather", 70, False)
        return
    if not fine:
        if M.level < 2:
            pad(M, plan(0.575, 0.8, 0.335, 0.05, 1), [(0, 0.004), (0.015, 0.085)], "leather", 70, False)
        return
    # The middle and two wings that are bent forward.
    profile = [(0.004, 0.004), (0, 0.052), (0, 0.072), (0.005, 0.082), (0.015, 0.089), (0.04, 0.093)]
    pad(M, plan(0.575, 0.805, 0.2, 0.02, 3), profile, "leather", 60, False)
    for e in (-1, 1):
        with M.at(shift(0.69, 0.05, e * 0.1) @ turn(-e * 20, "x") @ shift(-0.69, -0.05, 0)):
            pad(M, plan(0.582, 0.798, 0.1, 0.045, 5, e * 0.049), profile, "leather", 60, True)
    # Seams.
    for z in (-0.101, 0.101):
        M.box(0.59, 0.79, 0.086, 0.0885, z - 0.002, z + 0.002, "leather-grey")


def rear(M, q, fine, table):
    """Back of a seat: shell, screen, table, pocket. Mirrored, so that y points to the rear."""
    with M.at(np.diag([1.0, -1, 1, 1])):
        outline = plan(0.0, 0.775, 0.402, 0.075, q)
        if fine:
            pad(M, outline, [(0, 0.016), (0, 0.034), (0.004, 0.044), (0.012, 0.0505), (0.022, 0.053)], "shell", 50, False)
        else:
            pad(M, outline, [(0, 0.016), (0.002, 0.04), (0.02, 0.053)] if M.level == 0 else [(0, 0.016), (0.015, 0.053)], "shell", 50, False)
        # Screen in its dark frame.
        c = 2 if M.level == 0 else 1
        pad(M, plan(0.487, 0.683, 0.315, 0.016, c if not fine else 5), [(0, 0.0525), (0, 0.0565), (0.0025, 0.0585)] if fine else [(0, 0.052), (0.002, 0.0575)], "bezel", 40, False)
        ring = plan(0.502, 0.674, 0.285, 0.005, 1 if not fine else 3)
        y = 0.059 if fine else 0.0582
        M.add([(a, y, b) for a, b in ring], fan(len(ring)), "screen", facing=(0, 1, 0))
        if table:
            folded_table(M, q, fine)
        else:
            pad(M, plan(0.2, 0.425, 0.378, 0.02, 4), [(0, 0.0535), (0.004, 0.0505)], "shell-dark", 30, False)
        # Pocket for papers.
        outline = plan(0.015, 0.165, 0.36, 0.03, 2 if not fine else 5)
        pad(M, outline, [(0, 0.05), (0.004, 0.066), (0.03, 0.074)] if M.level == 0 else [(0, 0.05), (0.01, 0.07)], "cloth:seat-side", 60, False)
        if fine:
            M.box(0.1615, 0.168, 0.052, 0.07, -0.165, 0.165, "leather-grey", 0.0025)
            M.box(0.12, 0.2, 0.0555, 0.0585, -0.12, 0.03, "paper")
            M.box(0.12, 0.192, 0.0592, 0.0612, -0.06, 0.12, "print")
            # Below the screen: a ledge for a phone, sockets; above it a hook for a coat.
            M.box(0.452, 0.462, 0.0525, 0.07, -0.11, 0.11, "shell", 0.003)
            M.box(0.4625, 0.466, 0.066, 0.07, -0.11, 0.11, "shell", 0.0012)
            for z in (0.142, 0.16):
                M.box(0.455, 0.469, 0.053, 0.0542, z - 0.0035, z + 0.0035, "black")
            M.box(0.7, 0.716, 0.053, 0.055, 0.11, 0.126, "shell-dark", 0.0005)
            M.box(0.712, 0.718, 0.055, 0.073, 0.112, 0.124, "shell-dark", 0.002)


def folded_table(M, q, fine):
    outline = plan(0.2, 0.425, 0.382, 0.022, 4 if fine else 2 if M.level == 0 else 1)
    pad(M, outline, [(0, 0.053), (0, 0.064), (0.003, 0.0675)] if fine else [(0, 0.052), (0.003, 0.067)], "unit", 40, False)
    if M.level == 0:
        M.box(0.428, 0.452, 0.053, 0.0665, -0.018, 0.018, "shell-dark", 0.003 if fine else 0)
    if fine:
        ring = plan(0.212, 0.413, 0.358, 0.016, 4)
        M.grid([[(a, 0.0677, b) for a, b in ring], [(a, 0.0677, b) for a, b in inset(ring, 0.0016)]], "shell", (0, 1, 0), wrap=True)


def seat_group(M, fine=False, open_at=None):
    """Three seats on two legs. `fine` is for views from less than a metre."""
    for i, dz in enumerate((-SEAT, 0, SEAT)):
        seat(M, dz, fine, not (fine and i == 2))
    half = SEAT / 2
    if M.level == 2:
        M.box(-0.02, 0.44, 0.02, 0.3, -0.5, 0.5, "graphite", skip="b")
        for k in range(4):
            z = (-3 + 2 * k) * half
            M.box(0.0, 0.34, 0.59, 0.64, z - 0.022, z + 0.022, "leather-grey", skip="")
        return
    for k in range(4):
        z = (-3 + 2 * k) * half
        end = k in (0, 3)
        out = np.sign(z) if end else 0
        # Pad, then its carrier, which turns at the back of the seat.
        if fine:
            ring = plan(-0.02, 0.35, 0.046, 0.021, 5) + [0, z]
            M.slab(ring, 0.604, 0.64, "leather-grey", 0.009, 60)
            M.slab(inset(ring, 0.006), 0.585, 0.604, "shell-dark", 0)
            for x in (0.2, 0.23):
                M.box(x - 0.006, x + 0.006, 0.612, 0.622, z + 0.022, z + 0.0245, "shell", 0.001)
        else:
            M.box(-0.02, 0.35, 0.598, 0.64, z - 0.022, z + 0.022, "leather-grey", 0.011)
        if end:
            side = [(-0.05, 0.6), (0.33, 0.6), (0.345, 0.56), (0.3, 0.42), (0.36, 0.34), (0.33, 0.3), (0.02, 0.3), (-0.03, 0.42), (-0.06, 0.54)]
            if M.level:
                side = [side[i] for i in (0, 1, 3, 5, 6, 8)]
            za, zb = z - 0.014 * out, z + 0.016 * out
            M.loft([[(x, y, zz) for x, y in side] for zz in (za, zb)], "shell", angle=35)
        else:
            strut(M, (0.02, 0.595, z), (0.04, 0.4, z), 0.05, 0.024, "shell-dark")
    for x in (0.1, 0.4):
        M.tube([(x, 0.295, -0.73), (x, 0.295, 0.73)], 0.0225, "aluminium", M.pick(8, 4) if not fine else 14)
    for z in (-0.45, 0.45):
        bar = [((0.4, 0.29), (0.37, 0.03), 0.04), ((0.1, 0.29), (0.02, 0.03), 0.04), ((0.12, 0.27), (0.35, 0.035), 0.026)]
        for (xa, ya), (xb, yb), w in bar[: M.pick(3, 2)]:
            strut(M, (xa, ya, z), (xb, yb, z), w, 0.02, "aluminium")
        M.box(-0.02, 0.41, 0.002, 0.026, z - 0.019, z + 0.019, "shell-dark", 0.004 if fine else 0)
    if M.level == 0:
        M.box(0.14, 0.36, 0.22, 0.27, 0.12, 0.24, "box-dark", 0.004 if fine else 0)
        M.tube([(0.44, 0.06, -0.68), (0.44, 0.06, 0.68)], 0.007, "aluminium", 6 if not fine else 10)
    if fine:
        belts(M)


def belts(M):
    """Lap belts lying on the cushions, with a lifting buckle."""
    for i, dz in enumerate((-SEAT, 0, SEAT)):
        for e in (-1, 1):
            z0, z1 = dz + e * 0.215, dz + e * (0.03 if e > 0 else -0.015)
            pts = [(0.07, 0.4, z0), (0.1, 0.452, z0 - e * 0.02), (0.19, 0.4565, (z0 + z1) / 2 + 0.01), (0.22 + 0.01 * i, 0.459, z1)]
            p = curve(pts, 12)
            w = np.array([0.023, 0, -0.006])
            M.grid([p - w, p + w], "belt", (0, 1, 0), 60, both=True)
        with M.at(shift(0.22 + 0.01 * i, 0.457, dz + 0.02) @ turn(8)):
            M.box(-0.026, 0.026, 0, 0.011, -0.038, 0.038, "steel", 0.004)
            M.box(-0.02, 0.02, 0.011, 0.0135, -0.034, 0.016, "aluminium", 0.002)


# ── The place of the device ────────────────────────────────────────────────────
def table_open(M):
    """Table of the window seat, folded down, on two arms from the back in front of it."""
    tray = devices()["tray"]["at"]
    x, y, z = tray
    ring = plan(-0.13, 0.13, 0.42, 0.028, M.pick(6, 2, 1)) + [x, z]
    M.slab(ring, y - 0.016, y, "unit", 0.004, 50)
    if M.level == 0:
        # A finer top, half a millimetre higher, holds the shade of laptop and phone.
        a, b = np.linspace(x - 0.114, x + 0.114, 20), np.linspace(z - 0.194, z + 0.194, 34)
        M.grid([[(p, y + 0.0005, q) for q in b] for p in a], "unit", (0, 1, 0))
    if M.level == 0:
        # A shallow edge all around, and the round place for a cup.
        e = inset(ring, 0.012)
        M.grid([[(a, y + 0.0004, b) for a, b in e], [(a, y + 0.0004, b) for a, b in inset(e, 0.0018)]], "shell", (0, 1, 0), wrap=True)
    front = x + 0.345 - 0.1
    for e in (-1, 1):
        zz = z + e * 0.2
        strut(M, (x - 0.1, y - 0.022, zz), (front, y - 0.03, zz), 0.02, 0.012, "aluminium")
        if M.level < 2:
            M.tube([(front, y - 0.03, zz - 0.012), (front, y - 0.03, zz + 0.012)], 0.016, "shell-dark", M.pick(12, 6))


def table_closed(M):
    """The folded table of the window seat in the row of the story; seat-group-near leaves it out."""
    p = layout_places("seat-group-near")[1]
    with M.at(shift(*p[:3]) @ back_frame(SEAT) @ np.diag([1.0, -1, 1, 1])):
        folded_table(M, 6, M.level == 0)


def soft_ring(w, d, r_, q=5):
    return rounded_rect(w, d, r_, q)


def belongings(M):
    """A few things that passengers leave on seats and tables."""
    places = [p for p in _seats()]
    fine = M.level == 0

    def on(k, col, i, dx=0.0, dy=0.0, dz=0.0, deg=0.0):
        x, y, z, _ = places[3 * k + col]
        return shift(x + dx, y + dy, z + (-SEAT, 0, SEAT)[i] + dz) @ turn(deg)

    def cushion(m, key="cloth:pillow", w=0.36, h=0.26, t=0.1):
        with M.at(m):
            ring = soft_ring(w, h, 0.05, 3 if fine else 1)
            bulge = [(0.012, 0.35), (0, 0.5), (0.012, 0.65), (0.05, 0.9), (0.1, 1.0)]
            M.loft([np.column_stack([q[:, 0], np.full(len(q), b * t), q[:, 1]]) for q, b in ((shrink(ring, d), b) for d, b in ([(0.06, 0.06), *bulge] if fine else [(0.03, 0.1), (0, 0.5), (0.06, 1.0)]))], key, (True, True), 70)

    def blanket(m):
        with M.at(m):
            for k, (w, d) in enumerate(((0.3, 0.24), (0.296, 0.236), (0.292, 0.238))):
                M.box(-w / 2, w / 2, k * 0.022, k * 0.022 + 0.021, -d / 2, d / 2, "cloth:blanket", 0.009)

    def book(m, key="print", w=0.13, h=0.19, t=0.018):
        with M.at(m):
            M.box(-w / 2, w / 2, 0, 0.002, -h / 2, h / 2, key)
            M.box(-w / 2 + 0.002, w / 2 - 0.003, 0.002, t - 0.002, -h / 2 + 0.003, h / 2 - 0.003, "paper")
            M.box(-w / 2, w / 2, t - 0.002, t, -h / 2, h / 2, key)
            M.box(-w / 2 - 0.001, -w / 2 + 0.002, 0, t, -h / 2, h / 2, key)

    def bag(m):
        with M.at(m):
            ring = soft_ring(0.2, 0.32, 0.06, 4 if fine else 1)
            M.loft([np.column_stack([q[:, 0], np.full(len(q), h), q[:, 1]]) for q, h in ((shrink(ring, d), h) for d, h in ((0.01, 0), (0, 0.03), (0.004, 0.16), (0.02, 0.24), (0.05, 0.265)))], "cloth:bag", (True, True), 60)
            if fine:
                M.tube([(0, 0.25, -0.05), (0, 0.31, -0.04), (0, 0.31, 0.04), (0, 0.25, 0.05)], 0.008, "belt", 6)

    up = lambda deg: turn(deg, "z")  # noqa: E731
    # The row of the story and those around it.
    if M.level < 2:
        cushion(on(4, 2, 1, 0.06, 0.45, -0.02) @ up(68) @ shift(0.17, 0, 0))
        bag(on(4, 2, 1, 0.62, 0.002, 0.02, 4))
        bag(on(5, 2, 0, 0.6, 0.002, 0.0, -6))
        blanket(on(3, 2, 0, 0.24, 0.455, 0.0, 5))
        book(on(5, 2, 1, 0.26, 0.455, -0.02, 24))
        headphones(M, on(4, 2, 1, 0.3, 0.462, 0.04, 30))
    for k, col, i, what in ((0, 0, 1, "c"), (1, 0, 2, "k"), (2, 0, 0, "b"), (3, 1, 0, "c"), (4, 0, 2, "k"), (5, 1, 1, "c"), (6, 2, 2, "b"), (6, 0, 1, "c"), (7, 1, 0, "k"), (7, 2, 1, "c"), (8, 0, 0, "b"), (9, 1, 2, "c"), (9, 2, 0, "b"), (10, 0, 1, "c"), (11, 1, 1, "b")):
        if M.level == 2:
            break
        if what == "c":
            cushion(on(k, col, i, 0.07, 0.45, 0.02) @ up(68) @ shift(0.17, 0, 0))
        elif what == "b":
            blanket(on(k, col, i, 0.25, 0.45, 0.01, 8 - 3 * k))
        else:
            book(on(k, col, i, 0.25, 0.452, 0.0, 10 * k), "paper" if k % 2 else "print")


def headphones(M, m):
    if M.level:
        return
    with M.at(m):
        t = np.linspace(0, np.pi, 14)
        M.tube([(0.085 * np.cos(a), 0.012, -0.02 - 0.105 * np.sin(a)) for a in t], 0.0065, "graphite", 8)
        for e in (-1, 1):
            with M.at(shift(e * 0.085, 0.0, 0.012)):
                M.lathe([(0.033, 0.0), (0.036, 0.006), (0.036, 0.018), (0.03, 0.026)], "graphite", 18, (True, True))
                M.lathe([(0.026, 0.026), (0.024, 0.034), (0.014, 0.0335)], "leather-grey", 18, (False, True))


def _seats():
    return json.loads(LAYOUT.read_text())["seats"]["aircraft"]["aft"]["places"]


# ── Ends of the cabin ──────────────────────────────────────────────────────────
def curtain(M, x, z0, z1, y0, y1, folds, depth=0.035):
    n = M.pick(6, 3, 2) * folds
    z = np.linspace(z0, z1, n + 1)
    dx = depth / 2 * np.sin(np.linspace(0, folds * 2 * np.pi, n + 1))
    M.grid([[(x + d, y, q) for d, q in zip(dx, z)] for y in (y0, (y0 + y1) / 2, y1)], "cloth:curtain", None, 80, both=True)


def partition(M, x0, x1, face):
    """Walls across the cabin with a curtain in each aisle. `face` is the side seen from the seats."""
    for side in (-1, 1):
        with M.at(np.diag([1.0, 1, side, 1])):
            ys = steps(FLOOR, 1.24, M.pick(0.12, 0.4, 0.8))
            for x, e in ((x0, -1), (x1, 1)):
                M.grid([[(x, y, 1.24), (x, y, (1.24 + lining_z(x, y)) / 2), (x, y, lining_z(x, y) - 0.003)] for y in ys], "lining", (e, 0, 0))
            M.grid([[(x, y, 1.24) for x in (x0, x1)] for y in (FLOOR, 1.24)], "shell", (0, 0, -1))
            # Above, as far as the bins reach down.
            M.grid([[(x, y, 1.24) for y in (1.24, 1.98)] for x in (x0, x1)], "shell", (0, 0, -1))
            for x, e in ((x0, -1), (x1, 1)):
                polygon(M, [(x, 1.24, 1.24), (x, 1.98, 1.24), (x, 1.98, 1.62 - taper(x)), (x, 1.51, 1.86 - taper(x)), (x, 1.26, 2.36 - taper(x)), (x, 1.24, 2.4 - taper(x))], "lining", (e, 0, 0))
            curtain(M, (x0 + x1) / 2, 0.775, 1.235, FLOOR + 0.02, 2.06, 7)
            M.tube([((x0 + x1) / 2, 2.07, 0.76), ((x0 + x1) / 2, 2.07, 1.25)], 0.008, "aluminium", 6)
    for x, e in ((x0, -1), (x1, 1)):
        zs = steps(-0.755, 0.755, M.pick(0.25, 0.8, 1.6))
        M.grid([[(x, y, z) for z in zs] for y in steps(FLOOR, 1.6, M.pick(0.25, 1, 2))], "lining", (e, 0, 0))
        half = section("centreBin", 7)
        for e2 in (-1, 1):
            part = [(x, 1.6, e2 * 0.02), *[(x, y, e2 * z) for z, y in half[1:-1]], (x, 2.1, e2 * 0.752), (x, 1.6, e2 * 0.755)]
            polygon(M, part, "lining", (e, 0, 0))
    for e in (-1, 1):
        M.grid([[(x, y, e * 0.755) for x in (x0, x1)] for y in (FLOOR, 2.08)], "shell", (0, 0, e))
    if M.level < 2:
        x = x1 if face > 0 else x0
        # Framed panels, a wide dark screen and rails keep the wall from being a bare board.
        M.box(x, x + face * 0.012, FLOOR + 0.98, FLOOR + 1.5, -0.46, 0.46, "bezel", 0.004)
        M.box(x + face * 0.0122, x + face * 0.013, FLOOR + 1.0, FLOOR + 1.48, -0.44, 0.44, "screen")
        M.box(x, x + face * 0.008, FLOOR, FLOOR + 0.1, -0.755, 0.755, "shell-dark")
        for e in (-1, 1):
            M.box(x, x + face * 0.01, FLOOR + 0.55, FLOOR + 0.57, e * 0.03, e * 0.73, "aluminium")


def partition_fore(M):
    partition(M, FORE - 0.075, FORE - 0.03, -1)


def partition_aft(M):
    partition(M, AFT + 0.03, AFT + 0.62, 1)


def cabin_beyond(M):
    """Floor for the rows between the second and the third doors, for the scene with all seats."""
    xs = steps(FORE, 12.8, M.pick(0.61, 1.22, 4))
    for a, b, key in ((-2.74, -1.225, "cloth:carpet"), (-1.225, -0.765, "cloth:aisle"), (-0.765, 0.765, "cloth:carpet"), (0.765, 1.225, "cloth:aisle"), (1.225, 2.74, "cloth:carpet")):
        M.grid([[(x, FLOOR, a), (x, FLOOR, b)] for x in xs], key, (0, 1, 0))
    for e in (-1, 1):
        M.grid([[(x, y, e * z) for x in (xs[0], xs[-1])] for y, z in ((FLOOR, 2.74), (-0.1, 2.775))], "lining-low", (0, 0, -e))


# ── Pictures ───────────────────────────────────────────────────────────────────
class Atlas:
    """All plain finishes in one picture, with a few small drawings; cloth and film have their own."""

    SIZE = (512, 256)
    PICTURES = {"grille": (4, 40, 244, 40, 0.7), "beam": (4, 92, 240, 84, 0.6), "vent": (260, 40, 120, 120, 0.5)}

    def __init__(self):
        import forge as f
        from PIL import Image, ImageDraw

        self.names = list(PLAIN)
        w, h = self.SIZE
        base, orm = Image.new("RGB", (w, h), PLAIN["shell"][0]), Image.new("RGB", (w, h), (255, 128, 0))
        a, b = ImageDraw.Draw(base), ImageDraw.Draw(orm)
        assert len(self.names) <= 128
        for i, key in enumerate(self.names):
            colour, rough, metal = PLAIN[key]
            x, y = i % 64 * 8, i // 64 * 16
            a.rectangle((x, y, x + 7, y + 15), fill=colour)
            b.rectangle((x, y, x + 7, y + 15), fill=(255, round(rough * 255), round(metal * 255)))
        for name, (x, y, pw, ph, rough) in self.PICTURES.items():
            k = 5
            big = Image.new("RGB", (pw * k, ph * k))
            getattr(self, "draw_" + name)(ImageDraw.Draw(big), pw * k, ph * k)
            small = big.resize((pw, ph), Image.LANCZOS)
            for m in (3, 2, 1):
                base.paste(small.resize((pw + 2 * m, ph + 2 * m)), (x - m, y - m))
            base.paste(small, (x, y))
            b.rectangle((x - 3, y - 3, x + pw + 2, y + ph + 2), fill=(255, round(rough * 255), 0))
        plain = f.material("aircabin", base=f.image("aircabin-base", np.asarray(base)), orm=f.image("aircabin-orm", np.asarray(orm)))
        clear = f.material("aircabin-clear", (0.8, 0.84, 0.85), 0.08)
        next(n for n in clear.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Alpha"].default_value = 0.14
        clear.surface_render_method = "BLENDED"
        self.materials = {"plain": plain, "cloth": cloth_material(), "foil": foil_material(), "clear": clear}
        self.material = plain
        for m in self.materials.values():
            m.use_backface_culling = True

    def uv(self, key):
        i = self.names.index(key)
        return (i % 64 * 8 + 4) / self.SIZE[0], 1 - (i // 64 * 16 + 8) / self.SIZE[1]

    def within(self, key, u, v):
        x, y, w, h, _ = self.PICTURES[key.removeprefix("pic:")]
        return (x + 0.5 + u * (w - 1)) / self.SIZE[0], 1 - (y + 0.5 + (1 - v) * (h - 1)) / self.SIZE[1]

    @staticmethod
    def draw_grille(d, w, h):
        """Return air: slots in the lowest panel of the side wall."""
        d.rectangle((0, 0, w, h), fill=PLAIN["lining-low"][0])
        n = 34
        for k in range(n):
            x = w * (k + 0.5) / n
            if k % 17 in (0, 16):
                continue
            d.rounded_rectangle((x - w * 0.008, h * 0.22, x + w * 0.008, h * 0.78), w * 0.008, fill=(112, 107, 98))

    @staticmethod
    def draw_beam(d, w, h):
        """Web of a floor beam with round holes that save weight."""
        base = np.array(PLAIN["primer"][0])
        d.rectangle((0, 0, w, h), fill=tuple(base))
        for k in range(2):
            x, y, q = w * (0.25 + 0.5 * k), h * 0.5, h * 0.27
            d.ellipse((x - q * 1.16, y - q * 1.16, x + q * 1.16, y + q * 1.16), fill=tuple(np.int64(base * 1.1)))
            d.ellipse((x - q, y - q, x + q, y + q), fill=(64, 66, 58))
        for x in (0.0, 0.5, 1.0):
            d.line((w * x, 0, w * x, h), fill=tuple(np.int64(base * 0.86)), width=int(w * 0.012))

    @staticmethod
    def draw_vent(d, w, h):
        base = (182, 185, 185)
        d.rectangle((0, 0, w, h), fill=base)
        n = 11
        for i in range(n):
            for j in range(n):
                x, y = w * (i + 0.5 + 0.5 * (j % 2)) / (n + 0.5), h * (j + 0.5) / n
                q = w / n * 0.27
                d.ellipse((x - q, y - q, x + q, y + q), fill=(58, 60, 61))


def cloth_material():
    """A woven cloth of thick yarn, nearly white: the dye comes from the colours of the corners."""
    import forge as f

    px, n = 384, 40
    y, x = np.mgrid[0:px, 0:px] + 0.5
    u, v = x / px * n, y / px * n
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - i - 0.5, v - j - 0.5
    over = (i + j) % 2 == 0
    # Where warp lies above weft the thread is round across u, otherwise across v.
    across, length = np.where(over, fu, fv), np.where(over, fv, fu)
    height = np.sqrt(np.clip(1 - (across * 2.05) ** 2, 0, 1)) * (0.62 + 0.38 * np.cos(length * np.pi))
    r_ = np.random.default_rng(2)
    tone = r_.normal(0, 0.03, (n, n))[j % n, i % n] + r_.normal(0, 0.02, n)[i % n] * over + r_.normal(0, 0.02, n)[j % n] * ~over
    strand = 0.04 * np.sin((across * 9 + length * 5) * np.pi)
    base = 235 * np.clip(0.74 + 0.26 * height + tone + strand * height, 0, 1.06)
    mean = base.mean()
    base = np.clip(base * 222 / mean, 0, 255)
    dv, du = np.gradient(np.pad(height, 2, mode="wrap"))
    k = 2.6
    normal = f.normal_image(du[2:-2, 2:-2] * k, -dv[2:-2, 2:-2] * k)
    warm = np.dstack([base, base * 0.995, base * 0.985])
    return f.material("aircabin-cloth", rough=0.95, base=f.image("aircabin-cloth-base", np.uint8(warm)), normal=f.image("aircabin-cloth-normal", normal))


def foil_material():
    """Film around the blankets: dull silver, creased, with welded seams."""
    import forge as f

    px = 512
    r_ = np.random.default_rng(9)
    k = np.fft.fftfreq(px) * px
    kx, ky = np.meshgrid(k, k)
    h = np.zeros((px, px))
    for scale, weight in ((5, 1.0), (11, 0.6), (24, 0.3)):
        noise = np.real(np.fft.ifft2(np.fft.fft2(r_.normal(size=(px, px))) * np.exp(-((np.hypot(kx, ky) - scale) / (scale * 0.35)) ** 2)))
        noise /= noise.std()
        h += weight * (1 - np.abs(noise)) ** 1  # folds are sharp, fields between them smooth
    y, x = np.mgrid[0:px, 0:px] / px
    # Stitching in lozenges holds film and fibre together.
    a, b = (x * 4 + y * 4) % 1, (x * 4 - y * 4) % 1
    seam = np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b))
    quilt = np.sqrt(np.clip(seam / 0.5, 0, 1))
    height = h * 1.3 + quilt * 9
    dv, du = np.gradient(np.pad(height, 2, mode="wrap"))
    normal = f.normal_image(du[2:-2, 2:-2] * 0.42, -dv[2:-2, 2:-2] * 0.42)
    base = 235 * np.clip(0.9 + 0.035 * h / h.std() * 0.5 + 0.06 * np.clip(seam / 0.06, 0, 1), 0, 1.05)
    base = np.clip(base * 222 / base.mean(), 0, 255)
    return f.material("aircabin-foil", rough=0.42, metal=0.18, base=f.image("aircabin-foil-base", np.uint8(np.dstack([base] * 3))), normal=f.image("aircabin-foil-normal", normal))


# ── Assembly ───────────────────────────────────────────────────────────────────
B = int(round((FORE - CUT_BLANKET) / BAY))
ROWS_FORE = [k for k in range(ROWS) if row_x(k) + 0.55 > CUT_LINING]
ROWS_AFT = [k for k in range(ROWS) if k not in ROWS_FORE]


def port(draw):
    """The same on the other side."""

    def mirrored(M):
        with M.at(MIRROR):
            draw(M)

    return mirrored


def both(*draws):
    def all_of(M):
        for d in draws:
            d(M)

    return all_of


PARTS = {
    "lining-starboard": lambda M: lining(M, 0, L, True),
    "lining-starboard-aft": lambda M: lining(M, L, N, True),
    "lining-port": port(lambda M: lining(M, 0, N)),
    "bins-starboard": lambda M: (side_bins(M, 0, L), service_side(M, ROWS_FORE)),
    "bins-starboard-aft": lambda M: (side_bins(M, L, N), service_side(M, ROWS_AFT)),
    "bins-port": port(lambda M: (side_bins(M, 0, N), service_side(M, range(ROWS)))),
    "bins-centre": lambda M: (centre_bins(M, 0, L), service_centre(M, ROWS_FORE)),
    "bins-centre-aft": lambda M: (centre_bins(M, L, N), service_centre(M, ROWS_AFT)),
    "ceiling-starboard": lambda M: ceiling(M, 0, L),
    "ceiling-starboard-aft": lambda M: ceiling(M, L, N),
    "ceiling-port": port(lambda M: ceiling(M, 0, N)),
    "insulation-starboard": lambda M: blankets_side(M, 0, B),
    "insulation-starboard-aft": lambda M: blankets_side(M, B, N),
    "insulation-crown": lambda M: blankets_crown(M, 0, B),
    "insulation-crown-aft": lambda M: blankets_crown(M, B, N),
    "frames": frames,
    "frames-more": frames_more,
    "equipment-rails": equipment_rails,
    "crown-systems": crown_systems,
    "floor": floor,
    "floor-hatch": floor_hatch,
    "floor-beams": floor_beams,
    "floor-beams-hatch": floor_beams_hatch,
    "cable-trays": cable_trays,
    "lower-deck": lower_deck,
    "racks": racks,
    "network-server": network_server,
    "modem": modem,
    "access-point": access_point,
    "antenna-power-unit": antenna_power_unit,
    **{name: (lambda M, name=name: cable(M, name)) for name in ("lan-access-point", "lan-server-modem", "coax-transmit", "coax-receive", "antenna-power", "antenna-control")},
    "seat-group": seat_group,
    "seat-group-near": lambda M: seat_group(M, True),
    "table-open": table_open,
    "table-closed": table_closed,
    "belongings": belongings,
    "partition-fore": partition_fore,
    "partition-aft": partition_aft,
    "cabin-beyond": cabin_beyond,
}
REPEATED = ("access-point", "seat-group", "seat-group-near")
ONE_LEVEL = ("seat-group-near", "lan-server-modem", "table-closed")

# What casts shade on what. The cabin is measured closed, what lies behind it open: that is how
# each of them is seen.
INSIDE = ("lining-", "bins-", "ceiling-", "floor", "seat-", "table-", "belongings", "partition-", "cabin-beyond", "laptop", "phone")
CROWN = ("frames", "crown-systems", "equipment-rails", "insulation-", "access-point", "antenna-", "lan-access-point", "coax-")
BELOW = ("lower-deck", "cable-trays", "racks", "network-server", "modem", "floor-beams", "lan-server-modem")


def family(name):
    if name.startswith(BELOW):
        return BELOW, 0.5, 0.62
    if name.startswith(CROWN):
        return CROWN, 0.35, 0.6
    return INSIDE, 0.5, 0.6


def measure(M, around, distance, samples):
    """Light that reaches the corners of a model, 0 to 1, between the things around it."""
    import bpy

    import travel as t

    for o in bpy.context.scene.objects:
        o.hide_render = o not in around
    ob, keys = M.probe()
    t.shade([ob], distance, 1.0, samples)
    layer = ob.data.color_attributes["shade"]
    c = np.empty(len(layer.data) * 4, np.float32)
    layer.data.foreach_get("color", c)
    c = c.reshape(-1, 4)[:, 0]
    _, index = np.unique(np.array(keys), axis=0, return_inverse=True)
    index = index.ravel()
    mean = np.bincount(index, c) / np.bincount(index)
    bpy.data.objects.remove(ob)
    return mean[index]


def stand_ins():
    """Plain bodies in place of laptop and phone, for the shade on the table."""
    d = devices()
    M = Mesh("devices-solid", 0)
    (x, y, z), (px, py, pz) = d["laptop"]["at"], d["phone"]["at"]
    M.box(x - 0.11, x + 0.11, y + 0.002, y + 0.015, z - 0.152, z + 0.152, "box")
    with M.at(shift(x + 0.11, y + 0.013, z) @ turn(-(d["laptop"]["open"] - 90), "z")):
        M.box(-0.003, 0.003, 0, 0.215, -0.152, 0.152, "box")
    M.box(px - 0.074, px + 0.074, py + 0.001, py + 0.008, pz - 0.036, pz + 0.036, "box")
    return M.build("")


def small_devices(atlas, samples):
    """Phone and laptop of build_devices.py at their new place. Returns objects and triangles."""
    import build_devices as d
    import travel as t

    import forge as f

    data = devices()

    def place(name):
        q = data[name]
        x, y, z = q["at"]
        return d.T(x, -z, y) @ d.turn(q["turn"]) @ np.diag([0.001, 0.001, 0.001, 1])

    d.device = place
    d.LAPTOP["open"] = data["laptop"]["open"]
    glass = f.material("aircabin-display", tuple(linear(PLAIN["screen"][0])), PLAIN["screen"][1])
    glass.use_backface_culling = True
    out, count = [], {}
    for low in (False, True):
        parts = {n: d.Part(n, low) for n in ("laptop", "laptop-screen", "phone", "phone-screen")}
        d.laptop(parts["laptop"], parts["laptop-screen"])
        d.phone(parts["phone"], parts["phone-screen"])
        for n, p in parts.items():
            if low and n != "laptop":
                continue
            missing = {k for k in p.k if k not in PLAIN}
            assert not missing, missing
            ob = p.build(atlas, glass if n.endswith("phone-screen") else None)
            if low:
                ob.name = "laptop-mid"
            if n.endswith("screen"):
                d.plain(ob)
            else:
                t.shade([ob], 0.2, 0.8, samples)
                d.even_out(ob, p)
            out.append(ob)
            count[ob.name] = p.triangles()
    return out, count


def main():
    import bpy

    import forge as f
    import travel as t

    draft = "--draft" in sys.argv
    data = layout()
    f.reset()
    names = list(PARTS)
    models = {}
    for name in names:
        for level in range(1 if name in ONE_LEVEL else 3):
            M = Mesh(name, level)
            PARTS[name](M)
            if M.f:
                models[name, level] = M
    # A level that saves little is left out; the viewer then takes the next finer one.
    for name in names:
        last = models[name, 0].triangles
        for level in (1, 2):
            if (name, level) in models:
                if last < 300 or models[name, level].triangles > 0.62 * last:
                    del models[name, level]
                else:
                    last = models[name, level].triangles
    atlas = Atlas()
    used = {k for M in models.values() for k in M.key}
    unknown = {k for k in used if not k.startswith(("cloth:", "pic:")) and k not in ("foil", "clear") and k not in PLAIN}
    assert not unknown, unknown

    solid = {name: [models[name, 0].build("-solid", clear=False)] for name in names}
    for name in REPEATED:
        first = solid[name][0]
        for i, (x, y, z, deg) in enumerate(data["places"][name]):
            ob = first if i == 0 else bpy.data.objects.new(f"{name}-copy", first.data)
            if i:
                bpy.context.scene.collection.objects.link(ob)
                solid[name].append(ob)
            ob.location = (x, -z, y)
            ob.rotation_euler = (0, 0, np.radians(deg))
    origin = {n: data["places"][n][len(data["places"][n]) // 2] if n == "seat-group" else data["places"][n][0] for n in REPEATED}

    on_table = stand_ins()
    out, samples = [], 6 if draft else 64
    for (name, level), M in models.items():
        kin, distance, strength = family(name)
        around = [o for n in names if n.startswith(kin) and n != name for o in solid[n]]
        if kin is BELOW:
            around = [o for n in names if (n.startswith(BELOW) or n.startswith(("coax-", "lan-"))) and n != name for o in solid[n]]
        # What is drawn at several places is measured at one of them, between its neighbours.
        if name == "table-open":
            around.append(on_table)
            distance = 0.16
        own = solid[name] if level == 0 else [M.build("-own", clear=False)]
        if name in REPEATED:
            x, y, z, deg = origin[name]
            M.m = np.eye(4)
            move, spin = np.array([x, y, z]), turn(deg)[:3, :3]
            rest = [v.copy() for v in M.v]
            M.v = [v @ spin.T + move for v in M.v]
            if level:
                own[0].location = (x, -z, y)
                own[0].rotation_euler = (0, 0, np.radians(deg))
                others = [o for o in solid[name] if np.hypot(o.location[0] - x, -o.location[1] - z) > 0.05]
                own = own + others
        light = 1 - strength * (1 - measure(M, around + own, distance, samples))
        light = np.round(light * 24) / 24
        if (level == 2 and name.startswith("floor")) or (level and name == "cabin-beyond"):
            light[:] = light.mean()  # too few corners: the shade of the seats would become blotches
        if name in REPEATED:
            M.v = rest
        if level:
            bpy.data.objects.remove([o for o in own if o.name.endswith("-own")][0])
        out.append(M.dress(M.build(("", "-mid", "-low")[level]), atlas, light))
    for o in bpy.context.scene.objects:
        o.hide_render = o.name.endswith("-solid") and o.name.startswith(("lining", "bins", "ceiling")) or o is on_table
    extra, count = small_devices(atlas, 16 if draft else 128)
    out += extra
    t.export("aircabin", out)

    print(f"{'part':28}{'full':>8}{'mid':>8}{'low':>8}")
    total = np.zeros(3)
    for name in names:
        row = [models[name, k].triangles if (name, k) in models else None for k in range(3)]
        for k in (1, 2):
            row[k] = row[k - 1] if row[k] is None else row[k]
        n = len(data["places"].get(name, [0]))
        total += np.array(row) * n
        print(f"{name:28}{row[0]:8}{row[1]:8}{row[2]:8}   x {n}")
    for name, n in count.items():
        print(f"{name:28}{n:8}")
    mid = count.get("laptop-mid", 0)
    rest = sum(count.values()) - mid
    total += [rest, rest - count["laptop"] + mid, rest - count["laptop"] + mid]
    print("everything at once:", *(int(q) for q in total))


if __name__ == "__main__":
    if "--layout" in sys.argv:
        layout()
    else:
        main()
