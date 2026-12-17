"""The place where the cable across the sea begins: an invented station behind the beach of Toucheng.

Station, yard, lane, ducts, beach manhole, beach and the first 500 m of sea floor. It stands on the
land of build_coast.py and is drawn in the same frame: metres around 24.86 N, 121.83 E, x east,
y up, z south, 0 at sea level. The station is nobody's: its plan, its equipment and its place are
made up. Choices and what was left out: research/cable-construction/modelling-landing.md.

Run after build_coast.py:
  .venv/bin/python scripts/assets/build_landing.py --layout   writes src/lib/ocean/layout/landing.json
  .venv/bin/python scripts/assets/build_landing.py            the same, and the model
  node scripts/assets/optimize.mjs landing

Inside this script everything is placed along the cable: u runs out to sea with the bearing 77°,
0 at the waterline, and v to the right of it, so that the side that opens is +v.
"""

import json
import math
import pathlib
import random
import struct
import sys

import bpy
import numpy as np
import shapely
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw
from mathutils.geometry import delaunay_2d_cdt
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import forge as f  # noqa: E402
import travel as t  # noqa: E402
from build_cell import Kit, basis, condenser, even, ladder, louvre, unit  # noqa: E402
from build_exchange import cabinet, rack_closed, rack_open  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/ocean/layout/landing.json"
LEVELS = ("", "-mid", "-low")

# ── Where it is ───────────────────────────────────────────────────────────────
BEARING = 77.0
TURN = 90 - BEARING  # of everything that stands along the cable, like `turn` in the other layouts
ORIGIN = np.array([141.2, 771.4])  # x, z of the waterline on the axis of the cable
_a = math.radians(BEARING)
ALONG = np.array([math.sin(_a), -math.cos(_a)])
RIGHT = np.array([math.cos(_a), math.sin(_a)])


def xz(u, v=0.0):
    """Along and across the cable to x and z of the coast."""
    return ORIGIN + np.multiply.outer(u, ALONG) + np.multiply.outer(v, RIGHT)


def world(u, y, v=0.0):
    x, z = xz(u, v)
    return [round(float(x), 3), round(float(y), 3), round(float(z), 3)]


def step(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def inland(u, v):
    """Metres from the waterline, positive on land. Here the shore is nearly a straight line."""
    return -(0.85 * (np.asarray(u, float) + 2) + 0.527 * np.asarray(v, float))


# The ground that is drawn here instead of that of the coast.
PATCH = dict(u=(-306.0, 8.0), v=(-46.0, 46.0))
OVERLAP = 2.0  # it goes on below the other ground by this much

YARD = dict(u=(-294.0, -222.0), v=(-21.0, 22.0), y=6.7)
MAIN = dict(u=(-278.0, -264.0), v=(-8.0, 5.5), roof=15.1, storey=10.7)  # two storeys
HALL = dict(u=(-264.0, -246.0), v=(-8.0, 5.5), floor=6.85, ceiling=11.1, roof=11.7)  # one, towards the sea
LANE = dict(u=-200.0, width=4.6)  # crosses the axis here and follows the shore
HOLE = dict(u=(-80.0, -76.4), v=(-0.95, 0.95), deep=2.35)  # beach manhole, inside
JOINT = -0.66  # v of the joint of the two cables in it
DUCT = 1.25  # depth of the cable under yard, lane and dune
SLOT = dict(v=(-0.62, 3.3), deep=2.0, u=(-246.0, -33.0))  # the opened ground
TABLE = (0.35, 0.0045)  # water in the ground: height at the shore, and rise per metre inland
# Pieces of ground above the cable, from the station to the sea.
PIECES = {
    "cut-yard": (-246.0, -221.0),
    "cut-lane": (-221.0, -190.0),
    "cut-wood": (-190.0, -142.0),
    "cut-dune": (-142.0, -82.4),
    "cut-manhole": (-82.4, -74.0),
    "cut-beach": (-74.0, -52.0),
    "cut-sand": (-52.0, -33.0),
}
MODELLED = 128.0  # u at which the modelled cable ends
ROW = 0.55  # v of the fronts of the first row
TERMINATION = -252.0
LINE = -254.7  # the rack in which the fibers of the cable begin


# ── Ground ────────────────────────────────────────────────────────────────────
def read_glb(path):
    """Positions and colours of the meshes of the plain glTF file that build_coast.py wrote."""
    b = path.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    head, blob = json.loads(b[20 : 20 + n]), b[28 + n :]
    out = {}
    for m in head["meshes"]:
        pair = []
        for key, kind, width in (("POSITION", "<f4", 3), ("COLOR_0", "u1", 4)):
            a = head["accessors"][m["primitives"][0]["attributes"][key]]
            at = head["bufferViews"][a["bufferView"]]["byteOffset"]
            pair.append(np.frombuffer(blob, kind, a["count"] * width, at).reshape(-1, width))
        out[m["name"]] = pair
    return out


class Ground:
    """Heights of the land as drawn by the coast, of the sea floor, and of what is built here."""

    CELL = 1.0

    def __init__(self):
        coast = read_glb(ROOT / ".work/assets/coast.glb")
        self.coast = [LinearNDInterpolator(p[:, [0, 2]], p[:, 1]) for p, _ in (coast[f"beach{s}"] for s in LEVELS)]
        p, c = coast["beach"]
        self.tint = LinearNDInterpolator(p[:, [0, 2]], c[:, :3] / 255)
        (u0, u1), (v0, v1) = PATCH["u"], PATCH["v"]
        self.u = np.arange(u0 - 30, u1 + 30, self.CELL)
        self.v = np.arange(v0 - 30, v1 + 30, self.CELL)
        U, V = np.meshgrid(self.u, self.v, indexing="ij")
        self.even = gaussian_filter(np.nan_to_num(self.coast[0](xz(U, V)), nan=-0.8), 5)
        depth = json.loads((ROOT / "data/processed/ocean/landing.json").read_text())
        self.sea = np.load(ROOT / "data/processed/ocean/landing.npz")["height"] * depth["scale"]
        self.box = depth["x"][0], depth["z"][0], depth["cell"]

    def of_coast(self, u, v, level=0):
        """The surface of the package `coast`, to the corner."""
        return self.coast[level](xz(np.asarray(u, float), np.asarray(v, float)))

    def floor_at(self, p):
        """Height of the sea floor at x, z: the model of the depths, joined to this shore."""
        p = np.asarray(p, float)
        x0, z0, cell = self.box
        if p.ndim == 1:
            return self.floor_at(p[None])[0]
        h = map_coordinates(self.sea, [(p[..., 1] - z0) / cell, (p[..., 0] - x0) / cell], order=1, mode="nearest")
        q = p - ORIGIN
        out = -inland(q @ ALONG, q @ RIGHT)
        return h + 0.47 * (1 - step(0, 150, out))

    def at(self, u, v, built=True):
        """Height of the ground."""
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        if u.ndim == 0:
            return self.at(u[None], v[None], built)[0]
        shape = [(u - self.u[0]) / self.CELL, (v - self.v[0]) / self.CELL]
        h = map_coordinates(self.even, shape, order=1, mode="nearest")
        d = inland(u, v)
        # From the beach into the water the ground is that of the coast itself, so the line of the water goes on.
        near = d <= 40
        if near.any():
            shore = self.of_coast(u, v, 0)
            deep = self.floor_at(xz_each(u, v))
            shore = np.where(np.isnan(shore), deep, shore)
            shore = shore + (deep - shore) * (1 - step(-16, -6, d))
            s = step(24, 40, d)
            h = np.where(near, shore * (1 - s) + h * s, h)
        # A ridge of sand behind the beach, a hollow behind it, and soft mounds. None of it at the edge,
        # where the ground of the coast goes on.
        side = np.minimum(np.abs(v - PATCH["v"][0]), np.abs(PATCH["v"][1] - v))
        free = step(1, 16, side)
        path = 1 - 0.75 * np.exp(-((across_path(u, v) / 3.2) ** 2))
        ridge = 1.35 * np.exp(-(((d - 89 - 4 * np.sin(v / 13 + 1)) / 8.5) ** 2)) * (0.8 + 0.2 * np.sin(v / 7.0 + u / 19))
        hollow = -0.55 * np.exp(-(((d - 113) / 9) ** 2))
        mounds = 0.2 * np.sin(u / 6.1 + 1.7 * np.sin(v / 9)) * np.sin(v / 7.3 + 0.8) * step(66, 80, d) * (1 - step(118, 140, d))
        mounds += 0.05 * np.sin(u / 4.3 + v / 3.1) * np.sin(v / 5.7 - u / 8.0) * step(14, 40, d) * (1 - step(70, 90, d))
        h = h + free * path * (ridge + hollow + mounds)
        return self.built(u, v, h) if built else h

    def top(self, u, v, level=0):
        """The surface as it is drawn: it meets the land of the coast at the edge and ends below it."""
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        h = self.at(u, v)
        (u0, u1), (v0, v1) = PATCH["u"], PATCH["v"]
        side = np.minimum.reduce([u - u0, v - v0, v1 - v])
        near = side < 8
        if near.any():
            other = self.of_coast(u, v, level)
            s = step(0, 8, side)
            keep = np.isnan(other)
            h = np.where(near & ~keep, other * (1 - s) + h * s, h)
        return h - np.clip(-side, 0, None) * 0.05 - 0.02 * (side <= 0)

    def built(self, u, v, h):
        """The level yard and the lane, with their slopes."""
        out = np.maximum.reduce([YARD["u"][0] - u, u - YARD["u"][1], YARD["v"][0] - v, v - YARD["v"][1]])
        h = h + (YARD["y"] - h) * (1 - step(0.4, 7.0, out))
        off = np.abs(across_lane(u, v))
        lane = self.lane_height(v)
        h = h + (lane - h) * (1 - step(LANE["width"] / 2 + 0.6, LANE["width"] / 2 + 4.5, off))
        # The way from the gate to the lane.
        g = gate_way(u, v)
        s = np.clip((u - YARD["u"][1]) / (lane_u(GATE) - YARD["u"][1]), 0, 1)
        return np.where(g > 0, h + (YARD["y"] + (self.lane_height(GATE) - YARD["y"]) * step(0, 1, s) - h) * g, h)

    def lane_height(self, v):
        v = np.atleast_1d(np.asarray(v, float))
        u = LANE["u"] - 0.62 * v
        return map_coordinates(self.even, [(u - self.u[0]) / self.CELL, (v - self.v[0]) / self.CELL], order=1, mode="nearest")


def xz_each(u, v):
    return ORIGIN + u[..., None] * ALONG + v[..., None] * RIGHT


GATE = -13.5  # v of the middle of the gate


def lane_u(v):
    return LANE["u"] - 0.62 * np.asarray(v, float)


def across_lane(u, v):
    """Metres to the seaward side of the middle of the lane."""
    return (np.asarray(u, float) - lane_u(v)) * 0.85


def gate_way(u, v):
    """1 on the short way between the gate and the lane, 0 away from it."""
    u, v = np.asarray(u, float), np.asarray(v, float)
    return (1 - step(2.6, 6.0, np.abs(v - GATE))) * step(YARD["u"][1] - 2, YARD["u"][1], u) * (1 - step(-1, 1, across_lane(u, v) + LANE["width"] / 2))


PATH_V = 11.0


def across_path(u, v):
    """The footpath from the lane to the beach: metres from its middle."""
    u, v = np.asarray(u, float), np.asarray(v, float)
    return v - (PATH_V + 1.6 * np.sin((u + 150) / 17.0))


def table(u, v=0.0):
    """Height of the water in the ground."""
    return TABLE[0] + TABLE[1] * np.maximum(inland(u, v), 0)


# ── Course of the cable ───────────────────────────────────────────────────────
def rounded(points, bend, corner=6):
    """Corners as curves of at most `bend` metres, like `rounded` in travel.py."""
    p = [np.asarray(q, float) for q in points]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        before, after = a - b, c - b
        s = b + before * min(0.5, bend / np.linalg.norm(before))
        e = b + after * min(0.5, bend / np.linalg.norm(after))
        for k in range(corner + 1):
            t = k / corner
            out.append(s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t)
    out.append(p[-1])
    keep = [out[0]]
    for q in out[1:]:
        if np.linalg.norm(q - keep[-1]) > 1e-4:
            keep.append(q)
    return np.array(keep)


def hole_y(g):
    """Height of the sand around the manhole."""
    return float(g.at(np.mean(HOLE["u"]), 0.0))


def course(g):
    """The way of the cable as pieces of one line: u, y, v for each point."""
    floor = HALL["floor"]
    t, y0 = TERMINATION, floor
    # Fibers: from a port of the line equipment over the ladder into the splice tray.
    fiber = rounded(
        [(LINE + 0.12, y0 + 1.52, ROW + 0.02), (LINE + 0.12, y0 + 1.52, ROW + 0.09), (LINE + 0.26, y0 + 1.5, ROW + 0.09), (LINE + 0.26, y0 + 2.78, ROW - 0.06), (t - 0.36, y0 + 2.78, ROW - 0.06), (t - 0.36, y0 + 1.5, ROW - 0.06), (t - 0.17, y0 + 1.44, ROW - 0.05)],
        0.09,
    )
    # Land cable: from the splice tray down through the floor, through the wall and into the duct.
    duct = YARD["y"] - DUCT
    hy, (h0, h1) = hole_y(g), HOLE["u"]
    joint = (np.mean(HOLE["u"]), hy - 1.2, JOINT)
    us = np.arange(HALL["u"][1] + 2.5, h0 - 1.4, 6.0)
    under = np.minimum(smoothed(g, us, 14) - DUCT, g.at(us, 0 * us) - 1.05)
    under[0] = duct
    land = [(t + 0.02, y0 + 1.3, ROW - 0.1), (t + 0.02, y0 + 0.2, ROW - 0.1), (t + 0.02, duct + 0.05, ROW - 0.15), (t + 1.6, duct, 0.0), (HALL["u"][1] - 0.4, duct, 0.0)]
    land += [(u, y, 0.0) for u, y in zip(us, under)]
    land += [(h0 - 0.2, hy - 1.42, 0.0), (h0 + 0.12, hy - 1.42, 0.0), (h0 + 0.55, hy - 1.75, -0.2), (h0 + 0.95, joint[1], joint[2]), (joint[0] - 0.36, joint[1], joint[2])]
    land = rounded(land, 0.45)
    # Sea cable: from the joint through the anchor into the sand, and along it under the waves.
    out = h1 + 0.2
    sea = [(joint[0] + 0.36, joint[1], joint[2]), (h1 - 0.95, joint[1], joint[2]), (h1 - 0.6, hy - 1.75, -0.2), (h1 - 0.15, hy - 1.5, 0.0), (out, hy - 1.5, 0.0)]
    u = np.arange(h1 + 4, 121.0, 4.0)
    bed = np.where(u < 4, smoothed(g, u, 8), g.floor_at(xz(u)))
    sea += [(a, b - buried(a, b), 0.0) for a, b in zip(u, bed)]
    sea = rounded(sea, 0.45)
    # Beyond the surf it turns gently towards deeper water.
    p, head, deep = np.array(xz(120.0)), BEARING, []
    while True:
        s = len(deep) * 10.0
        head = BEARING + 28 * float(step(0, 200, s))
        p = p + 10 * np.array([math.sin(math.radians(head)), -math.cos(math.radians(head))])
        y = float(g.floor_at(p))
        q = p - ORIGIN
        deep.append((q @ ALONG, y - buried(200, y), q @ RIGHT))
        if y < -18:
            break
    return dict(fiber=fiber, land=land, armored=np.vstack([sea, deep]))


def smoothed(g, u, reach):
    """The ground along the axis without its small forms: no cable follows those."""
    n = np.linspace(-1, 1, 9)
    return np.mean([g.at(u + reach * k, np.zeros_like(u)) for k in n], axis=0)


def buried(u, bed):
    """Metres from the bed down to the axis. It comes out of the sand where the sea is 1 to 2.6 m deep."""
    covered = 1.45 - 0.25 * step(HOLE["u"][1], -20, u)
    return covered + (-0.6 * 0.023 - covered) * step(0.9, 2.6, -bed)


# ── The layout file ───────────────────────────────────────────────────────────
def lane_line():
    """The lane beyond this ground, in x and z: a loop from the main road and back to it."""
    v0, v1 = PATCH["v"]
    north, south = xz(lane_u(v0 + 3), v0 + 3), xz(lane_u(v1 - 3), v1 - 3)
    return {
        "lane-north": [north, tuple(xz(lane_u(v0 - 20), v0 - 20)), (-5, 672), (9, 626), (4, 600), (-30, 588), (-100, 590), (-163, 596)],
        "lane-south": [south, tuple(xz(lane_u(v1 + 18), v1 + 18)), (-92, 915), (-104, 950), (-125, 966), (-170, 969), (-240, 968), (-303, 962)],
    }


def ring(u0, u1, v0, v1):
    return [[round(float(c), 2) for c in xz(u, v)] for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]


def write_layout(g, places=None):
    c = course(g)
    (pu0, pu1), (pv0, pv1) = PATCH["u"], PATCH["v"]
    hy = hole_y(g)
    pieces, at = [], 0.0
    about = {
        "fiber": ("Fibers inside the station, on the ladder over the racks", 0.003),
        "land": ("Land cable with one layer of armor; in a duct between the station and the manhole", 0.031),
        "armored": ("Sea cable with two layers of armor, as in subsea.json", 0.046),
    }
    for kind, line in c.items():
        p = np.array([world(*q) for q in line])
        length = float(np.linalg.norm(np.diff(p, axis=0), axis=1).sum())
        piece = {"kind": kind, "what": about[kind][0], "diameter": about[kind][1], "from": round(at, 1), "to": round(at + length, 1)}
        if kind == "land":
            piece["duct"] = {"between": [world(HALL["u"][1], YARD["y"] - DUCT), world(HOLE["u"][0], hy - 1.42)], "diameter": 0.11}
        if kind == "armored":
            q = line[:, 1] - np.array([float(g.at(u, v)) if u < 4 else float(g.floor_at(xz(u, v))) for u, _, v in line])
            first = int(np.argmax((q > -0.1) & (line[:, 0] > 4)))
            piece["modelled"] = {"to": world(*line[int(np.argmax(line[:, 0] > MODELLED))]), "note": "The last part, cable-sea-2, ends here. From here on draw the cable along the points; here or earlier src/lib/ocean/way.ts takes over."}
            piece["outOfTheSand"] = world(*line[first])
        piece["points"] = np.round(p, 3).tolist()
        pieces.append(piece)
        at += length
    step_ = 1 / (len(PIECES) + 1)
    cuts = {
        "cut-roof": {"by": "hall", "move": [0, 5.5, 0], "from": 0, "to": 0.7, "fade": [0.3, 0.75]},
        "cut-wall": {"by": "hall", "move": [round(float(RIGHT[0]) * 4, 3), 0, round(float(RIGHT[1]) * 4, 3)], "from": 0.25, "to": 1, "fade": [0.5, 0.95]},
    }
    for i, name in enumerate(PIECES):
        cuts[name] = {"by": "ground", "move": [0, 2.4, 0], "from": round(i * step_, 3), "to": round((i + 2) * step_, 3), "fade": [round((i + 0.6) * step_, 3), round((i + 1.7) * step_, 3)]}
    cuts["cut-cover"] = {"by": "ground", "move": [0, 1.1, 0], "from": cuts["cut-manhole"]["from"], "to": cuts["cut-manhole"]["to"]}
    mid = float(np.mean(HOLE["u"]))

    def view(what, at, look, down, distance, **more):
        return {"what": what, "at": at, "look": look, "down": down, "distance": distance, **more}

    beach_eye = (-62.0, 5.6)
    data = {
        "note": "Written by scripts/assets/build_landing.py. Metres in the frame of travel-coast.json: x east, y up, z south, origin 24.86 N, 121.83 E at sea level. The station, its plan, its equipment and its place are invented; nothing here is the layout or the position of a real one.",
        "axis": {
            "what": "Everything is built along one straight line, the cable. `along` is the bearing in which it leaves the land, `turn` the turn of the buildings as in other layouts. u runs seawards from `waterline`, v to the right; x = waterline.x + u sin(along) + v cos(along), z = waterline.z - u cos(along) + v sin(along).",
            "along": BEARING,
            "turn": TURN,
            "waterline": world(0, 0),
            "way": "src/lib/ocean/way.ts begins at its own waterline with the same bearing: put its origin on `waterline`.",
        },
        "replaces": {
            "what": "Leave out the ground of the coast (parts beach*) inside this rectangle, and its trees inside the rings of `clear`. The parts ground-* fill it and go on below the other ground by 2 m, 0.05 to 0.12 m lower, so nothing has to fit exactly.",
            "u": [pu0, pu1],
            "v": [pv0, pv1],
            "ring": ring(pu0, pu1, pv0, pv1),
            "clear": [ring(pu0, pu1 + 10, pv0, pv1)] + [np.round(r, 1).tolist() for r in lane_rings()],
        },
        "building": {
            "what": "Two storeys towards the land, one low hall towards the sea.",
            "at": world(-262, YARD["y"], -1.25),
            "turn": TURN,
            "main": {"u": MAIN["u"], "v": MAIN["v"], "roof": MAIN["roof"]},
            "hall": {"u": HALL["u"], "v": HALL["v"], "floor": HALL["floor"], "ceiling": HALL["ceiling"], "roof": HALL["roof"]},
            "yard": {"u": YARD["u"], "v": YARD["v"], "y": YARD["y"], "ring": ring(*YARD["u"], *YARD["v"])},
            "opens": "towards +v, the south-south-east",
        },
        "manhole": {
            "at": world(mid, hy - HOLE["deep"]),
            "ground": round(hy, 2),
            "turn": TURN,
            "inside": {"u": HOLE["u"], "v": HOLE["v"], "deep": HOLE["deep"]},
            "joint": world(mid, hy - 1.2, JOINT),
            "anchor": world(HOLE["u"][1] - 0.1, hy - 1.5),
        },
        "section": {
            "what": "The opened ground: a slot with a clean face on its far side (v = -0.62), seen from +v.",
            "u": SLOT["u"],
            "v": SLOT["v"],
            "deep": SLOT["deep"],
            "water": {"what": "Height of the water in the ground at the shore, and its rise inland in metres per metre. Chosen.", "atShore": TABLE[0], "rise": TABLE[1]},
        },
        "course": {
            "what": "One line from the rack to a depth of 18 m. `from` and `to` are metres along it. A signal runs along the pieces in this order.",
            "length": round(at, 1),
            "pieces": pieces,
        },
        "parts": {
            "what": "Every part exists in full, as -mid and as -low; `yard` has no -low. Names that begin with `in-` or `rack-` are seen only through an opening. Six materials, one-sided: landing (swatches), landing-ground, landing-turf, landing-sand, landing-wet (tiled textures, their colour is in the corners, as linear light) and landing-rope.",
            "station": ["station", "cut-roof", "cut-wall", "yard", "fence", "gate", "plant", "van", "condenser", "in-hall", "in-termination", "in-ladders", "rack-line", "rack-open", "rack-closed", "rack-power"],
            "ground": ["ground-yard", "ground-dune", "ground-beach", "lane-north", "lane-south", "edge", "drift", "seafloor"],
            "plants": ["tree-broad", "tree-pine", "shrub", "grass-a", "grass-b"],
            "section": ["in-trench-yard", "in-trench-dune", "in-trench-beach", "in-ducts-yard", "in-ducts-wood", "in-ducts-dune", "in-manhole", "cut-cover"],
            "cable": ["in-cable-yard", "in-cable-lane", "in-cable-wood-1", "in-cable-wood-2", "in-cable-dune-1", "in-cable-dune-2", "in-cable-hole", "in-cable-beach", "cable-sea-1", "cable-sea-2"],
        },
        "openings": {
            "what": "Two numbers from 0 to 1. `hall` opens the building, `ground` the ground from the station to the sea, piece by piece; the manhole opens with it. `cuts` says what each part does, as in the other layouts, and by which number.",
            "order": ["hall", "ground"],
            "grounds": {name: {"u": list(q), "from": round(i * step_, 3), "to": round((i + 2) * step_, 3)} for i, (name, q) in enumerate(PIECES.items())},
        },
        "cuts": cuts,
        "views": {
            "what": "Good directions. `at` is what the camera looks at, `look` the compass bearing in which it looks, `down` degrees below the horizon, `distance` metres. Field of view 28 degrees, wide window.",
            "coast": view("Hills behind, station and beach small, the sea to the right", world(-140, 5), 38, 30, 2000),
            "station": view("Station, dune and beach", world(-180, 5, 4), 48, 25, 260),
            "cutaway": view("The opened building, three quarters on, with the first metres of open ground", world(-250, YARD["y"] + 1.6), 22, 27, 45),
            "racks": view("In front of the racks: line equipment, ladder, termination rack", world(-253.9, HALL["floor"] + 1.3, ROW), 352, 7, 8),
            "trench": view("Along the opened ground; `at` moves along `course`", world(-120, float(g.at(-120, 0)) - 1), 8, 27, 12),
            "manhole": view("The beach manhole, open", world(mid, hy - 0.9), 6, 30, 7),
            "beach": view("From the beach to the sea; Turtle Island stands at the bearing of 94.5 degrees, 11.7 km away", world(-28, 1.3, 6.4), 78, 2, 34, eye=world(beach_eye[0], float(g.at(*beach_eye)) + 1.9, beach_eye[1])),
        },
        "lowest": {
            "what": "The camera must not come closer than this, in metres above the ground or floor at its place. Nearer, the surfaces lose their detail.",
            "yard": 1.5,
            "hall": 1.2,
            "trench": 1.0,
            "manhole": 0.8,
            "beach": 1.4,
            "overTrees": 14,
        },
        "places": places or {},
    }
    LAYOUT.write_text(dumps(data) + "\n")
    print(f"{LAYOUT.name}: course of {at:.0f} m, {LAYOUT.stat().st_size / 1024:.0f} kB")
    return data


def lane_rings():
    out = []
    for line in lane_line().values():
        out.append(np.array(shapely.LineString(line).buffer(5, 3).exterior.simplify(0.8).coords)[:-1])
    return out


def dumps(value, depth=0):
    """JSON with short lists in one line."""
    flat = json.dumps(value, ensure_ascii=False)
    if len(flat) + depth * 2 < 110 or not isinstance(value, (dict, list)):
        return flat
    tab, end = "\t" * (depth + 1), "\t" * depth
    if isinstance(value, dict):
        rows = [f"{tab}{json.dumps(k)}: {dumps(v, depth + 1)}" for k, v in value.items()]
        return "{\n" + ",\n".join(rows) + f"\n{end}}}"
    if all(not isinstance(v, (dict, list)) or len(json.dumps(v)) < 40 for v in value):
        rows, row = [], ""
        for v in value:
            s = json.dumps(v)
            if row and len(row) + len(s) > 100:
                rows.append(row)
                row = ""
            row += (", " if row else "") + s
        rows.append(row)
        return "[\n" + ",\n".join(tab + r for r in rows) + f"\n{end}]"
    return "[\n" + ",\n".join(tab + dumps(v, depth + 1) for v in value) + f"\n{end}]"


# ── Finishes ──────────────────────────────────────────────────────────────────
SWATCHES = [
    "concrete", "concrete-dark", "section", "plaster", "ceiling", "tile-grey", "marking", "kerb", "white", "white-matte",
    "grey", "graphite", "black", "screen", "glass", "aluminium", "steel", "stainless", "galvanised", "copper", "duct",
    "duct-grey", "cable-grey", "cable-black", "fiber-yellow", "fiber-white", "connector-green", "lamp-green", "marking-red",
    "leaf", "leaf-dark", "bark",
]  # fmt: skip
OWN = {
    "leaf-dry": ((190, 186, 148), 0.95, 0),
    "leaf-light": ((172, 183, 148), 0.95, 0),
    "needle": ((126, 142, 120), 0.95, 0),
    "tape": ((206, 174, 104), 0.8, 0),
    "iron": ((132, 112, 98), 0.8, 0.25),
    "cast": ((104, 105, 104), 0.62, 0.5),
    "wood": ((176, 166, 152), 0.95, 0),
    "stone": ((156, 154, 148), 0.92, 0),
    "stone-dark": ((122, 121, 118), 0.9, 0),
    "core": ((233, 226, 208), 0.45, 0),  # polyethylene of the core, as in the package `subsea`
}
# Surfaces with grain. Their colour (as seen, 0 to 1) is in the corners, the texture only varies it.
TINT = {
    "~concrete": (0.795, 0.785, 0.755), "~wall": (0.835, 0.825, 0.795), "~dark": (0.64, 0.635, 0.61),
    "~paving": (0.80, 0.788, 0.75), "~asphalt": (0.62, 0.625, 0.62), "~scar": (0.575, 0.58, 0.575),
    "~humus": (0.545, 0.475, 0.395), "~loam": (0.70, 0.625, 0.53), "~fill": (0.745, 0.69, 0.605), "~gravel": (0.71, 0.695, 0.655),
    "~bedding": (0.875, 0.84, 0.75), "~native": (0.735, 0.69, 0.615), "~sand": (0.80, 0.765, 0.705), "~dry": (0.85, 0.82, 0.77),
    "~lamina": (0.60, 0.575, 0.54),
}  # fmt: skip
TILES = {"~": ("landing-ground", 2.0), "^": ("landing-sand", 2.4), "%": ("landing-turf", 2.0), "=": ("landing-wet", 2.4), "@": ("landing-rope", 0.1)}
GREY = {"~": 0.80, "%": 0.84, "^": 0.83, "=": 0.83, "@": 1.0}  # mean of the textures, in light


class Swatches(f.Palette):
    """Swatches in rows of eight. A longer strip would be packed with loss, which tints the greys."""

    ROW = 8

    def __init__(self, name, swatches):
        self.names = list(swatches)
        self.rows = math.ceil(len(self.names) / self.ROW)
        base, orm = np.zeros((2, self.rows * 4, self.ROW * 4, 3), np.uint8)
        for i, (color, rough, metal) in enumerate(swatches.values()):
            y, x = i // self.ROW * 4, i % self.ROW * 4
            base[y : y + 4, x : x + 4] = color
            orm[y : y + 4, x : x + 4] = (255, round(rough * 255), round(metal * 255))
        self.material = f.material(name, base=f.image(f"{name}-base", base), orm=f.image(f"{name}-orm", orm))

    def uv(self, key):
        i = self.names.index(key)
        return (i % self.ROW + 0.5) / self.ROW, 1 - (i // self.ROW + 0.5) / self.rows


def light(tint):
    return np.clip(np.asarray(tint, float), 0, 1) ** 2.2


class K(Kit):
    """Adds surfaces with a tiled texture: their colour is in the corners. Points are (u, y, v)."""

    def __init__(self, lod=0, placed=False):
        super().__init__(lod)
        self.colours, self.uvs, self.placed = [], [], placed
        if not placed:
            self.frame = Kit().at(ORIGIN[0], 0, ORIGIN[1], TURN).__enter__().frame

    def add(self, points, faces, finish, normals=None, both=False, colours=None, uvs=None, tones=None):
        super().add(points, faces, finish, normals, both)
        for face in faces[: len(self.faces) - len(self.colours)]:
            own = None
            if colours is not None:
                own = np.asarray(colours, float)[list(face)]
            elif finish[0] in TILES:
                own = np.tile(light(TINT.get(finish, (1, 1, 1))) / GREY[finish[0]], (len(face), 1))
            if tones is not None:
                tone = np.asarray(tones, float)[list(face)][:, None]
                own = tone * (np.ones(3) if own is None else own)
            self.colours.append(own)
            self.uvs.append(None if uvs is None else np.asarray(uvs, float)[list(face)])

    def build(self, name, palette, tiled):
        points = np.array(self.points)
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in np.column_stack([points[:, 0], -points[:, 2], points[:, 1]])], [], self.faces)
        used = [palette.material] + [tiled[c] for c in TILES if any(q[0] == c for q in self.finishes)]
        if all(q[0] in TILES for q in self.finishes):
            used = used[1:]
        for m in used:
            me.materials.append(m)
        local = points
        if not self.placed:
            q = points[:, [0, 2]] - ORIGIN
            local = np.column_stack([q @ ALONG, points[:, 1], q @ RIGHT])
        uv, slots = [], []
        for face, finish, own, normal in zip(self.faces, self.finishes, self.uvs, self.normals):
            if finish[0] not in TILES:
                uv.append(np.tile(palette.uv(finish), (len(face), 1)))
                slots.append(0)
                continue
            material, size = tiled[finish[0]], TILES[finish[0]][1]
            slots.append(used.index(material))
            if own is None:
                n = np.mean(normal, 0)
                if not self.placed:
                    n = np.array([n[[0, 2]] @ ALONG, n[1], n[[0, 2]] @ RIGHT])
                a = int(np.argmax(np.abs(n)))
                own = local[list(face)][:, {0: [2, 1], 1: [0, 2], 2: [0, 1]}[a]] / size
            uv.append(own)
        # Rounded to the pixel of a texture: shorter numbers pack better.
        uv = [np.round(q * 512) / 512 if finish[0] in TILES and finish[0] != "@" else q for q, finish in zip(uv, self.finishes)]
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.vstack(uv).ravel())
        me.polygons.foreach_set("material_index", slots)
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.normals_split_custom_set([(n[0], -n[2], n[1]) for face in self.normals for n in face])
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        tint = [np.ones((len(q), 3)) if c is None else c for q, c in zip(self.faces, self.colours)]
        return ob, np.vstack(tint)


def noise(shape, px, seed, high=0):
    """Even noise that repeats at its edges, with a spread of one."""
    n = np.random.default_rng(seed).standard_normal(shape)
    out = gaussian_filter(n, px, mode="wrap")
    if high:
        out -= gaussian_filter(n, high, mode="wrap")
    return out / out.std()


def textures():
    """Grain of soil and concrete; wind ripples of sand; the yarn round the cable."""

    def relief(h, size):
        """Heights in metres over a tile of `size` metres as a normal map."""
        k = h.shape[0] / size
        dv, du = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k / 2, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k / 2
        return f.normal_image(du, -dv)

    def grey(a, mean, spread):
        v = np.clip(mean * (1 + spread * a / max(a.std(), 1e-9)), 0, 1)
        v *= mean / v.mean()
        return np.repeat(np.uint8(np.clip(np.clip(v, 0, 1) ** (1 / 2.2) * 255, 0, 255))[..., None], 3, 2)

    n = 512
    s = (n, n)
    grain = noise(s, 0.6, 1)
    crumb = noise(s, 1.8, 2, 6)
    patch = noise(s, 14, 3)
    pits = np.clip(noise(s, 1.3, 4) - 1.9, 0, None)
    soil = 0.0009 * crumb + 0.00022 * grain + 0.0006 * patch - 0.0016 * pits
    ground = f.image("landing-ground-base", grey(0.5 * crumb + 0.6 * grain + 0.22 * patch - 1.3 * pits, GREY["~"], 0.052))
    out = {"~": f.material("landing-ground", rough=0.94, base=ground, normal=f.image("landing-ground-normal", relief(soil, TILES["~"][1])))}
    # Short grass and litter: thousands of strokes one over the other, light above dark.
    n = 512
    s = (n, n)
    page, high = Image.new("L", s, 105), Image.new("L", s, 60)
    pen, rise = ImageDraw.Draw(page), ImageDraw.Draw(high)
    r = random.Random(4)
    total = 14000
    for i in range(total):
        x, y, a, long = r.uniform(0, n), r.uniform(0, n), r.gauss(-1.2, 1.1), r.uniform(5, 15)
        up = i / total
        tone = int(np.clip(r.gauss(112 + 78 * up, 20), 50, 255))
        dx, dy = math.cos(a) * long, math.sin(a) * long
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                if -40 < x + ox < n + 40 and -40 < y + oy < n + 40:
                    line = [(x + ox, y + oy), (x + ox + dx * 0.55 + dy * 0.08, y + oy + dy * 0.55 - dx * 0.08), (x + ox + dx, y + oy + dy)]
                    pen.line(line, tone, 2)
                    rise.line(line, int(60 + 150 * up), 2)
    blades = gaussian_filter(np.asarray(page, float), 0.6, mode="wrap")
    rise_ = gaussian_filter(np.asarray(high, float), 0.9, mode="wrap") / 255
    look = (blades - blades.mean()) / blades.std() + 0.4 * noise(s, 45, 21)
    out["%"] = f.material("landing-turf", rough=0.96, base=f.image("landing-turf-base", grey(look, GREY["%"], 0.062)), normal=f.image("landing-turf-normal", relief(0.005 * rise_, TILES["%"][1])))
    n = 768
    s = (n, n)
    y, x = np.mgrid[0:n, 0:n] / n
    # Ripples: 20 over the tile, bent by slow noise, so that crests fork and end.
    bend = 0.4 * noise(s, (98, 45), 5) + 0.07 * noise(s, (30, 16), 6)
    phase = 2 * np.pi * (21 * x + bend)
    wave = np.sin(phase) + 0.28 * np.sin(2 * phase + 0.9)
    strong = np.clip(0.62 + 0.34 * noise(s, 45, 7), 0.12, 1.2)
    grain, crumb = noise(s, 0.6, 8), noise(s, 1.7, 9, 7)
    sand = 0.0029 * wave * strong + 0.00042 * crumb + 0.00016 * grain
    look = 0.42 * wave * strong + 0.34 * grain + 0.3 * crumb + 0.35 * noise(s, 30, 10)
    out["^"] = f.material("landing-sand", rough=0.96, base=f.image("landing-sand-base", grey(look, GREY["^"], 0.05)), normal=f.image("landing-sand-normal", relief(sand, TILES["^"][1])))
    # Wet sand is smooth: long, low forms left by the water running off.
    n = 512
    s = (n, n)
    run = noise(s, 18, 11) + 0.4 * noise(s, 5, 12)
    flat = 0.0011 * run + 0.00012 * noise(s, 0.8, 13)
    out["="] = f.material("landing-wet", rough=0.3, base=f.image("landing-wet-base", grey(0.6 * run + 0.6 * noise(s, 0.7, 14), GREY["="], 0.035)), normal=f.image("landing-wet-normal", relief(flat, TILES["="][1])))
    # Yarn, wound round the cable at a steep angle. The tile is 100 mm long and goes once round.
    y, x = np.mgrid[0:128, 0:256] / np.array([[[128]], [[256]]])
    turn = 2 * np.pi * (16 * x + 3 * y)
    yarn = np.abs(np.sin(turn / 2)) ** 0.6 + 0.12 * noise((128, 256), 0.8, 15)
    tone = np.clip(0.030 * (0.45 + 0.75 * yarn), 0.004, 0.06)
    out["@"] = f.material("landing-rope", rough=0.72, base=f.image("landing-rope-base", np.repeat(np.uint8(255 * tone[..., None] ** (1 / 2.2)), 3, 2)), normal=f.image("landing-rope-normal", f.normal_image(np.gradient(yarn, axis=1) * 1.6, np.zeros_like(yarn))))
    for m in out.values():
        m.use_backface_culling = True
    return out


# ── Surfaces over the plan ────────────────────────────────────────────────────
def flats(region, least=1e-3):
    return [g for g in shapely.get_parts(region) if g.geom_type == "Polygon" and g.area > least]


def fill(region, points, edge):
    """Triangles over regions of the plan: corners at their edges and at `points`."""
    region = shapely.unary_union(flats(region))
    if region.is_empty:
        return np.zeros((0, 2)), np.zeros((0, 3), int)
    region = shapely.segmentize(region, edge)
    verts, edges = [], []
    for g in flats(region):
        for ring_ in (g.exterior, *g.interiors):
            c = np.asarray(ring_.coords)[:-1]
            n = len(verts)
            verts += [Vector(q) for q in c]
            edges += [(n + i, n + (i + 1) % len(c)) for i in range(len(c))]
    points = np.asarray(points, float).reshape(-1, 2)
    inner = region.buffer(-edge * 0.3)
    keep = shapely.contains_xy(inner, points[:, 0], points[:, 1]) if len(points) else []
    verts += [Vector(q) for q in points[keep]] if len(points) else []
    co, _, faces, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-5)
    p = np.array([c[:] for c in co])
    tris = np.array([q[:] for q in faces if len(q) == 3])
    c = p[tris].mean(1)
    return p, f.orient(tris[shapely.contains_xy(region, c[:, 0], c[:, 1])], p)


def grid(box, spacing, jitter=0.16, seed=1):
    """Points as on a honeycomb, a little displaced."""
    u0, v0, u1, v1 = box
    rows = np.arange(v0, v1 + spacing, spacing * 0.866)
    out = [np.column_stack([np.arange(u0 + (j % 2) * spacing / 2, u1 + spacing, spacing), np.full(len(np.arange(u0 + (j % 2) * spacing / 2, u1 + spacing, spacing)), v)]) for j, v in enumerate(rows)]
    p = np.vstack(out)
    return p + np.random.default_rng(seed).uniform(-jitter, jitter, p.shape) * spacing


def skin(k, g, region, paint, finish, points, edge, lift=0.0, flat=None):
    """The surface of the ground over a region. `paint` gives its colour as seen."""
    p, tris = fill(region, points, edge)
    if not len(tris):
        return
    u, v = p.T
    h = g.top(u, v, k.lod) if flat is None else np.full(len(u), float(flat))
    e = 0.3
    n = np.column_stack([g.at(u - e, v) - g.at(u + e, v), np.full(len(u), 2 * e), g.at(u, v - e) - g.at(u, v + e)])
    if flat is not None:
        n = np.tile([0, 1.0, 0], (len(u), 1))
    n /= np.linalg.norm(n, axis=1)[:, None]
    size = TILES[finish[0]][1]
    if finish[0] in "~%":
        uv = p / size
    else:
        # Crests of the ripples run along the shore.
        uv = np.column_stack([0.85 * u + 0.527 * v, -0.527 * u + 0.85 * v]) / size
    # Plan seen from above: u to the right, v down, so the triangles turn the other way.
    k.add(np.column_stack([u, h + lift, v]), [tuple(q[::-1]) for q in tris], finish, n, colours=light(paint(u, v)) / GREY[finish[0]], uvs=uv)
    if not lift:
        return
    # What lies on the ground has an edge, or one could look under it.
    sides = {}
    for q in tris:
        for i in range(3):
            edge_ = int(q[2 - i]), int(q[(4 - i) % 3])
            sides[edge_] = sides.get(edge_, 0) + 1
    rim = [e_ for e_ in sides if e_[::-1] not in sides]
    tone = light(paint(u, v) * 0.93) / GREY[finish[0]]
    pts = [(u[i], h[i] + y, v[i]) for a_, b_ in rim for i, y in ((a_, -0.06), (b_, -0.06), (b_, lift), (a_, lift))]
    faces = [(i, i + 1, i + 2, i + 3) for i in range(0, len(pts), 4)]
    at = [i for a_, b_ in rim for i in (a_, b_, b_, a_)]
    k.add(pts, faces, finish, colours=tone[at], uvs=[((x + z) / size, y / size) for x, y, z in pts])


_fields = {}


def patches(u, v, size, seed):
    """Slow irregular variation between about -1 and 1 at points of the plan."""
    if (size, seed) not in _fields:
        a = np.random.default_rng(seed).standard_normal((256, 256))
        a = gaussian_filter(a, 1.6, mode="wrap")
        _fields[size, seed] = a / a.std() / 1.6
    a = _fields[size, seed]
    return map_coordinates(a, [np.asarray(u, float) / size * 2 + 37, np.asarray(v, float) / size * 2 + 11], order=1, mode="wrap")


def mixed(a, b, t):
    return a + (np.asarray(b) - a) * np.asarray(t)[..., None]


def wet_edge(v):
    """Metres inland to which the last waves ran up."""
    return 14.0 + 2.6 * np.sin(np.asarray(v) / 8.0) + 1.2 * np.sin(np.asarray(v) / 3.1)


class Paint:
    """Colours of the ground as they are seen, joined to those of the coast at the edge."""

    def __init__(self, g):
        self.g = g

    def green(self, u, v):
        """How much grows here, 0 to 1: on the ridge in patches, behind it everywhere."""
        d = inland(u, v)
        n = patches(u, v, 7, 1) + 0.6 * patches(u, v, 2.6, 2)
        grown = step(68, 104, d + 9 * n) * (0.62 + 0.38 * step(100, 118, d))
        bare = np.exp(-((across_path(u, v) / 2.2) ** 2)) * (d > 60) * 0.85
        return np.clip(grown - bare, 0, 1)

    def land(self, u, v):
        d = inland(u, v)
        a, b = patches(u, v, 9, 3), patches(u, v, 3.2, 4)
        other = self.g.tint(xz_each(np.atleast_1d(u), np.atleast_1d(v)))
        known = ~np.isnan(other[:, :1])
        around = np.where(known, other, np.array([0.895, 0.872, 0.82]))
        dry = mixed(around, np.array([0.862, 0.834, 0.784]), 0.5 + 0 * a) + (0.018 * a + 0.012 * b)[..., None]
        c = mixed(dry, np.array([0.795, 0.764, 0.712]), 0.6 * (1 - step(20, 40, d + 4 * a)))
        c = mixed(c, np.array([0.665, 0.645, 0.61]), 1 - step(-1.5, 9, d - wet_edge(v) + 1.2 * a))
        # A broken dark line of what the last high water left.
        c = mixed(c, np.array([0.68, 0.64, 0.58]), np.clip(0.28 + 0.3 * b, 0, 0.6) * np.exp(-(((d - 27 - 2.2 * a) / 0.7) ** 2)))
        # Grass: the colour of the land around it, somewhat fuller, dry in places, with litter under the trees.
        turf = around * np.array([0.955, 0.966, 0.92]) + (0.024 * a + 0.02 * b)[..., None]
        turf = mixed(turf, around * np.array([0.965, 0.95, 0.895]), np.clip(0.3 + 0.5 * patches(u, v, 12, 5), 0, 0.75))
        turf = mixed(turf, np.array([0.70, 0.69, 0.60]) + (0.03 * a)[..., None], np.exp(-(((d - 124) / 15) ** 2)) * 0.55)
        c = mixed(c, turf, self.green(u, v))
        # Sand on the sea floor, darker and cooler.
        c = mixed(c, np.array([0.70, 0.69, 0.645]), step(2, 14, -d))
        near = np.minimum.reduce([u - PATCH["u"][0], v - PATCH["v"][0], PATCH["v"][1] - v])
        return mixed(c, np.where(known, other, c), 1 - step(0, 20, near))

    def wet(self, u, v):
        c = self.land(u, v)
        d = inland(u, v)
        return mixed(c, np.array([0.56, 0.55, 0.535]), step(-1.5, 5, wet_edge(v) - d) * (d > -3) * 0.9 * step(0, 16, PATCH["v"][1] - np.abs(v)))

    @staticmethod
    def even(key, spread=0.02, size=6):
        def paint(u, v):
            return np.array(TINT[key]) + (spread * patches(u, v, size, 6) + spread * 0.6 * patches(u, v, size / 3, 7))[..., None]

        return paint


# Regions of the plan, in u and v.
BOX = shapely.box
OUTER = BOX(PATCH["u"][0] - OVERLAP, PATCH["v"][0] - OVERLAP, PATCH["u"][1], PATCH["v"][1] + OVERLAP)
HOUSE = BOX(MAIN["u"][0], MAIN["v"][0], HALL["u"][1], HALL["v"][1])
YARDS = BOX(YARD["u"][0], YARD["v"][0], YARD["u"][1], YARD["v"][1])
_v = np.arange(PATCH["v"][0] - OVERLAP, PATCH["v"][1] + OVERLAP + 0.1, 2.0)
LANES = shapely.LineString(np.column_stack([lane_u(_v), _v])).buffer(LANE["width"] / 2, cap_style="flat").intersection(OUTER)
_g = BOX(YARD["u"][1], GATE - 2.4, float(lane_u(GATE)), GATE + 2.4)
GATES = shapely.unary_union([_g, LANES]).buffer(3.5, 6).buffer(-3.5, 6).intersection(BOX(YARD["u"][1], GATE - 14, -150, GATE + 14)).difference(LANES)
GATES = max(flats(GATES), key=lambda q: q.area)
_u = np.arange(-190.0, -70.0, 1.5)
_c = PATH_V + 1.6 * np.sin((_u + 150) / 17.0)
PATHS = shapely.LineString(np.column_stack([_u, _c])).buffer(1.1, cap_style="flat").difference(LANES.buffer(0.02))
PATHS = PATHS.intersection(shapely.Polygon([(-300, -60), (-300, 60), (-2 - (64 + 0.527 * 60) / 0.85, 60), (-2 - (64 - 0.527 * 60) / 0.85, -60)]))
SLOTS = BOX(SLOT["u"][0], SLOT["v"][0], SLOT["u"][1], SLOT["v"][1])
MADE = shapely.unary_union([YARDS, LANES, GATES, PATHS])
_t = np.arange(PATCH["v"][0] - 8, PATCH["v"][1] + 8, 1.5)
WETS = shapely.Polygon([(-2 - (float(wet_edge(q)) + 0.527 * q) / 0.85, q) for q in _t] + [(60, _t[-1]), (60, _t[0])])

GROWN = shapely.Polygon([(-2 - (88 + 4.5 * math.sin(q / 5.3 + 1) + 2 * math.sin(q / 2.1) + 0.527 * q) / 0.85, q) for q in _t] + [(-400, _t[-1]), (-400, _t[0])])


def span(u0, u1):
    return BOX(u0, PATCH["v"][0] - 20, u1, PATCH["v"][1] + 20)


def ground_points(lod, u0, u1):
    """Corners of the land: dense near the cable, wider apart towards the edge."""
    a, b = ((1.35, 2.5), (2.6, 4.6), (5.0, 9.0))[lod]
    wide = grid((u0, PATCH["v"][0] - 2, u1, PATCH["v"][1] + 2), b, seed=2)
    near = grid((u0, -11, u1, 14), a, seed=3)
    return np.vstack([wide[(wide[:, 1] < -11) | (wide[:, 1] > 14)], near])


def cover(k, g, paint, region, u0, u1, edge, cut=False):
    """Everything that lies open in a region: land, yard, lane, path."""
    pts = ground_points(k.lod, u0, u1)
    e = edge * k.pick(1, 1.8, 3.2)
    natural = region.difference(MADE)
    skin(k, g, natural.intersection(GROWN), paint.land, "%", pts, e)
    skin(k, g, natural.difference(GROWN).difference(WETS), paint.land, "^", pts, e)
    skin(k, g, natural.intersection(WETS), paint.wet, "=", pts, e)
    yard_ = region.intersection(YARDS.difference(HOUSE))
    if not yard_.is_empty:
        ring_ = []
        for far in k.pick((0.3, 0.9, 2.0), (0.8,), ()):
            q = HOUSE.buffer(far, join_style="mitre").exterior
            ring_ += [q.interpolate(s).coords[0] for s in np.arange(0, q.length, 1.6)]
        beds = region.intersection(BEDS)
        skin(k, g, yard_.difference(BEDS), paint.even("~paving", 0.012), "~", np.vstack([grid((*YARDS.bounds,), k.pick(3.0, 5.0, 12.0)), np.array(ring_).reshape(-1, 2)]), e * 1.5, flat=YARD["y"])
        skin(k, g, beds, lambda u, v: np.array([0.745, 0.77, 0.675]) + 0.03 * patches(u, v, 3, 8)[..., None], "%", grid((*YARDS.bounds,), k.pick(1.6, 4.0, 12.0)), e * 1.5, flat=YARD["y"] + 0.06)
    road = paint.even("~scar" if cut else "~asphalt", 0.012)
    skin(k, g, region.intersection(LANES), road, "~", grid((*LANES.bounds,), k.pick(1.8, 4, 9)), e)
    skin(k, g, region.intersection(GATES), paint.even("~asphalt", 0.012), "~", grid((*GATES.bounds,), k.pick(1.8, 4, 9)), e)
    way = region.intersection(PATHS)
    skin(k, g, way, paint.even("~concrete", 0.018, 3), "~", grid((*PATHS.bounds,), k.pick(1.5, 3, 8)), e, lift=k.pick(0.05, 0, 0))


BEDS = shapely.unary_union(
    [
        BOX(YARD["u"][0] + 0.35, 19.6, YARD["u"][1] - 0.35, 21.7),
        BOX(YARD["u"][1] - 2.4, 4.5, YARD["u"][1] - 0.35, 19.6),
        BOX(YARD["u"][1] - 2.4, -9.8, YARD["u"][1] - 0.35, -2.2),
        BOX(YARD["u"][0] + 0.35, 8.0, YARD["u"][0] + 2.6, 19.6),
        BOX(-262.0, 6.4, -250.0, 7.6),
    ]
)


def ground_part(u0, u1):
    def make(k, g, paint):
        region = OUTER.intersection(span(u0, u1)).difference(SLOTS)
        cover(k, g, paint, region, u0, u1, 1.3)

    return make


def lane_strip(name):
    """The lane beyond this ground, laid over the land of the coast."""

    def make(k, g, paint):
        line = shapely.LineString(lane_line()[name]).simplify(0.1)
        line = shapely.LineString(rounded([np.array(q) for q in line.coords], 14, 5))
        s = np.linspace(0, line.length, math.ceil(line.length / k.pick(5, 10, 24)) + 1)
        p = np.array([line.interpolate(q).coords[0] for q in s])
        d = np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        side = np.column_stack([-d[:, 1], d[:, 0]])
        rows = []
        w = LANE["width"] / 2
        far = step(3, 18, s)
        for off, lift in ((-w - 1.3 * far, -0.35), (0 * far - w, 0.13), (0 * far + w, 0.13), (w + 1.3 * far, -0.35)):
            q = p + side * off[:, None]
            rows.append(np.column_stack([q[:, 0], g.coast[k.lod](q) + np.where(lift < 0, 0.02 - 0.37 * far, 0.02 + 0.14 * far), q[:, 1]]))
        before, k.frame = k.frame, np.eye(4)
        n = len(p)
        for a, b, key in ((0, 1, "~gravel"), (1, 2, "~asphalt"), (2, 3, "~gravel")):
            pts = np.vstack([rows[a], rows[b]])
            ok = ~np.isnan(pts[:, 1])
            faces = [(i, i + n, i + n + 1, i + 1) for i in range(n - 1) if ok[[i, i + n, i + n + 1, i + 1]].all()]
            up = np.tile([0, 1.0, 0], (len(pts), 1))
            q = np.nan_to_num(pts)
            if faces and np.cross(q[faces[0][1]] - q[faces[0][0]], q[faces[0][2]] - q[faces[0][0]])[1] < 0:
                faces = [c[::-1] for c in faces]
            k.add(q, faces, key, up, uvs=q[:, [0, 2]] / 2.0)
        k.frame = before

    return make


def seafloor(k, g, paint):
    """Sand along the course, from the surf to a depth of 18 m."""
    line = np.array(course(g)["armored"])
    line = line[line[:, 0] > PATCH["u"][1] - 4]
    p = line[:, [0, 2]]
    s = np.r_[0, np.linalg.norm(np.diff(p, axis=0), axis=1).cumsum()]
    at = np.unique(np.r_[np.arange(0, 60, k.pick(3, 8, 20)), np.arange(60, s[-1], k.pick(7, 16, 40)), s[-1]])
    p = np.column_stack([np.interp(at, s, p[:, 0]), np.interp(at, s, p[:, 1])])
    d = gaussian_filter(np.gradient(p, axis=0), (2, 0), mode="nearest")
    d /= np.linalg.norm(d, axis=1)[:, None]
    across = np.array(k.pick((-26, -15, -8, -3.5, -1.2, 0, 1.2, 3.5, 8, 15, 26), (-26, -10, 0, 10, 26), (-26, 0, 26)), float)
    q = p[:, None] + np.column_stack([-d[:, 1], d[:, 0]])[:, None] * across[None, :, None]
    u, v = q[..., 0], q[..., 1]
    h = g.floor_at(xz_each(u, v)) - 0.03
    h = h + 0.05 * patches(u, v, 11, 21) * step(0, 20, -inland(u, v))
    m, n = u.shape
    e = 0.5
    normal = np.stack([g.floor_at(xz_each(u - e, v)) - g.floor_at(xz_each(u + e, v)), np.full(u.shape, 2 * e), g.floor_at(xz_each(u, v - e)) - g.floor_at(xz_each(u, v + e))], -1)
    normal /= np.linalg.norm(normal, axis=-1)[..., None]
    faces = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(m - 1) for j in range(n - 1)]
    tint = np.array([0.70, 0.69, 0.645]) + 0.02 * patches(u, v, 9, 22)[..., None]
    uv = np.stack([0.85 * u + 0.527 * v, -0.527 * u + 0.85 * v], -1) / 3.1
    k.add(np.stack([u, h, v], -1).reshape(-1, 3), faces, "^", normal.reshape(-1, 3), colours=light(tint).reshape(-1, 3) / GREY["^"], uvs=uv.reshape(-1, 2))


# ── The opened ground ─────────────────────────────────────────────────────────
class Way:
    """Height of the cable over u, where it runs along the axis."""

    def __init__(self, g):
        c = course(g)
        a = c["land"][(c["land"][:, 0] > HALL["u"][1] - 0.5) & (c["land"][:, 0] < HOLE["u"][0] - 0.1)]
        b = c["armored"][c["armored"][:, 0] > HOLE["u"][1] + 0.19]
        self.u, self.y = np.r_[a[:, 0], b[:, 0]], np.r_[a[:, 1], b[:, 1]]

    def __call__(self, u):
        return np.interp(u, self.u, self.y)


def strata(u, zone, g, way, v):
    """Edges (heights, from the top down) and colours of the layers of a vertical cut at v."""
    u = np.asarray(u, float)
    top = g.top(u, np.full_like(u, v))
    cable = way(u)
    bed = np.minimum(cable + 0.3, top - 0.15)
    sandy = step(-160, -100, u)
    one = lambda key: np.tile(TINT[key], (len(u), 1))  # noqa: E731
    wave = 0.045 * np.sin(u / 2.3) + 0.035 * np.sin(u / 0.9 + 2)
    fill_ = mixed(np.array(TINT["~fill"]), np.array(TINT["~sand"]), sandy)
    native = mixed(np.array(TINT["~native"]), np.array(TINT["~sand"]) * 0.955, sandy)
    if zone == "yard":
        rows = [(top - 0.15, one("~paving") * 1.02), (top - 0.42, one("~gravel"))]
    elif zone == "lane":
        hard = step(-0.2, 0.2, LANE["width"] / 2 + 0.2 - np.abs(across_lane(u, v)))
        rows = [(top - 0.12, mixed(one("~humus"), np.array(TINT["~asphalt"]) * 0.82, hard)), (top - 0.46 + 0.1 * (1 - hard), mixed(one("~loam"), np.array(TINT["~gravel"]), hard))]
    elif zone == "wood":
        rows = [(top - 0.26 - wave, one("~humus")), (top - 0.62 + wave, mixed(np.array(TINT["~loam"]), np.array(TINT["~sand"]) * 0.96, sandy))]
    elif zone == "dune":
        rows = [(top - 0.13 - wave * 0.6, mixed(np.array(TINT["~humus"]), np.array(TINT["~dry"]), step(-118, -92, u)))]
        rows += laminae(u, top, (0.42, 0.8))
    else:
        rows = [(top - 0.16 - wave * 0.4, one("~dry"))] + laminae(u, top, (0.36, 0.66, 0.9))
    edges, tones = [top], []
    for edge, tone in rows:
        edges.append(np.clip(edge, bed, edges[-1]))
        tones.append(tone)
    return edges, tones, fill_, native, bed


def laminae(u, top, depths):
    """Sand of a beach is layered: thin dark seams of heavy grains."""
    out = []
    for i, d in enumerate(depths):
        y = top - d - 0.06 * np.sin(u / (5.1 + i) + i * 1.9) - 0.03 * np.sin(u / 1.7 + i)
        out += [(y, np.tile(TINT["~sand"], (len(u), 1))), (y - 0.022 - 0.012 * np.sin(u / 3.3 + i * 2), np.tile(TINT["~lamina"], (len(u), 1)))]
    return out


def band(k, u, high, low, tone, v, wetted=True):
    """One layer of a cut that faces +v, darker where it lies below the water in the ground."""
    t = table(u, v)
    parts = [(high, np.maximum(low, np.minimum(t, high)), 1.0), (np.minimum(high, np.maximum(t, low)), low, None)] if wetted else [(high, low, 1.0)]
    for a, b, dry in parts:
        a = np.maximum(a, b)
        n = len(u)
        faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1) if max(a[i] - b[i], a[i + 1] - b[i + 1]) > 2e-3]
        if not faces:
            continue
        c = np.asarray(tone, float) * (1 if dry else WET)
        k.add(np.vstack([np.column_stack([u, b, np.full(n, v)]), np.column_stack([u, a, np.full(n, v)])]), faces, "~", colours=np.vstack([light(c)] * 2) / GREY["~"])


def bottom(u, g):
    """Floor of the slot: two metres down, but never below the level of the sea."""
    u = np.asarray(u, float)
    top = g.top(u, np.zeros_like(u))
    return np.maximum(top - SLOT["deep"], 0.06 + np.minimum(top - 0.06, 0) + 0.25 * step(-38, SLOT["u"][1], u))


BENCH = 0.34
WET = np.array([0.80, 0.81, 0.82])  # soil below the water in the ground


def trench(k, g, u0, u1, zone, way):
    """The far face of the slot with its layers, the bench on which the ducts lie, the floor, the near side."""
    n = max(2, math.ceil((u1 - u0) / k.pick(0.8, 2.5, 7)) + 1)
    u = np.linspace(u0, u1, n)
    if k.lod < 2 and u0 < HOLE["u"][0] and u1 > HOLE["u"][0] - 1:
        u = np.r_[u[u < u1 - 5], np.arange(u1 - 5, u1, k.pick(0.3, 0.8)), u1]  # the ducts go down to the manhole
        n = len(u)
    floor = bottom(u, g)
    v0, v1 = SLOT["v"]
    edges, tones, fill_, native, bed = strata(u, zone, g, way, v0)
    seat = np.maximum(way(u) - 0.02, floor)
    low = [np.maximum(e, seat) for e in edges]
    for a, b, c in zip(low, low[1:], tones):
        band(k, u, a, b, c, v0)
    bed = np.clip(bed, seat, low[-1])
    band(k, u, low[-1], bed, fill_, v0)
    tape = bed + 0.13
    bedding = np.tile(TINT["~bedding"], (n, 1))
    band(k, u, bed, seat, bedding, v0)
    # The bench, and below it the ground that was never dug.
    paint = lambda c, y: light(np.where((y < table(u))[:, None], c * WET, c)) / GREY["~"]  # noqa: E731
    k.add(np.vstack([np.column_stack([u, seat, np.full(n, v0)]), np.column_stack([u, seat, np.full(n, BENCH)])]), [(i, n + i, n + i + 1, i + 1) for i in range(n - 1)], "~", colours=np.vstack([paint(bedding * 1.02, seat)] * 2))
    under = np.maximum(seat - 0.26, floor)
    band(k, u, seat, under, bedding, BENCH)
    band(k, u, under, floor, native, BENCH)
    k.add(np.vstack([np.column_stack([u, floor, np.full(n, BENCH)]), np.column_stack([u, floor, np.full(n, v1)])]), [(i, n + i, n + i + 1, i + 1) for i in range(n - 1)], "~", colours=np.vstack([paint(native * 0.98, floor)] * 2))
    # The near side, seen only from the north: turned round, with two layers.
    top = g.top(u, np.full(n, v1))
    back = u[::-1]
    for a, b, c in ((top, np.maximum(top - 0.4, floor), tones[0]), (np.maximum(top - 0.4, floor), floor, native)):
        a, b, c = a[::-1], np.minimum(b, a)[::-1], np.asarray(c)[::-1]
        k.add(np.vstack([np.column_stack([back, b, np.full(n, v1)]), np.column_stack([back, a, np.full(n, v1)])]), [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], "~", colours=np.vstack([light(c)] * 2) / GREY["~"])
    if k.lod == 0:
        inclusions(k, g, u0, u1, zone, way)
    if zone in ("yard", "lane", "wood") and k.lod < 2:
        # The tape that warns whoever digs here.
        m = slice(None, None, 2 if k.lod == 0 else 1)
        q, y = u[m], tape[m]
        k.add(np.vstack([np.column_stack([q, y + 0.05, np.full(len(q), v0 + 0.006)]), np.column_stack([q, y, np.full(len(q), v0 + 0.02)])]), [(i, len(q) + i, len(q) + i + 1, i + 1) for i in range(len(q) - 1)], "tape")


def inclusions(k, g, u0, u1, zone, way):
    """What sticks out of the cut: stones in made ground, roots under the trees, a few shells of stone in sand."""
    r = random.Random(int(-u0))
    v = SLOT["v"][0]
    length = u1 - u0
    for _ in range(int(length * {"yard": 1.1, "lane": 1.1, "wood": 0.5, "dune": 0.12, "beach": 0.12}[zone])):
        u = r.uniform(u0 + 0.2, u1 - 0.2)
        top = float(g.top(u, v))
        y = r.uniform(float(way(u)) + 0.35, top - (0.48 if zone in ("yard", "lane") else 0.6))
        stone(k, r, (u, y, v), r.choice((0.025, 0.035, 0.05, 0.07)), r.choice(("stone", "stone-dark", "stone")))
    if zone not in ("wood", "dune"):
        return
    for _ in range(int(length * (0.75 if zone == "wood" else 0.5))):
        u = r.uniform(u0 + 0.3, u1 - 0.3)
        if u > -100:
            continue
        top = float(g.top(u, v))
        y, along_ = top - r.uniform(0.1, 0.5), r.choice((-1, 1)) * r.uniform(0.15, 0.6)
        thick = r.choice((0.006, 0.009, 0.014))
        k.tube([(u, y, v - 0.01), (u + along_ * 0.4, y - 0.06, v + 0.05), (u + along_, y - r.uniform(0.12, 0.45), v + r.uniform(-0.01, 0.06))], thick, "bark", 4, "", thick * 0.3)


ZONES = {"cut-yard": "yard", "cut-lane": "lane", "cut-wood": "wood", "cut-dune": "dune", "cut-manhole": "beach", "cut-beach": "beach", "cut-sand": "beach"}


def trench_part(*names):
    def make(k, g, paint):
        way = Way(g)
        for name in names:
            u0, u1 = PIECES[name]
            if name == "cut-dune":
                u1 = HOLE["u"][0] - 0.2
            if name == "cut-beach":
                u0 = HOLE["u"][1] + 0.2
            trench(k, g, u0, u1, ZONES[name], way)
        if "cut-sand" in names:
            # The end towards the sea, in the same layers.
            u1 = SLOT["u"][1]
            v = np.linspace(*SLOT["v"], k.pick(5, 3, 2))
            top, low = g.top(np.full(len(v), u1), v), np.full(len(v), float(bottom(np.array([u1]), g)[0]))
            for a, b, c in ((top, np.maximum(top - 0.18, low), "~dry"), (np.maximum(top - 0.18, low), low, "~sand")):
                k.add(np.vstack([np.column_stack([np.full(len(v), u1), b, v]), np.column_stack([np.full(len(v), u1), a, v])]), [(len(v) + i, i, i + 1, len(v) + i + 1) for i in range(len(v) - 1)], c, uvs=np.vstack([np.column_stack([v, b]), np.column_stack([v, a])]) / 2)
        if "cut-yard" in names:
            # The wall of the building under the ground, where the ducts go in.
            u = SLOT["u"][0] + 0.01
            y = YARD["y"]
            k.add([(u, y - 2.0, SLOT["v"][0]), (u, y - 2.0, SLOT["v"][1]), (u, y, SLOT["v"][1]), (u, y, SLOT["v"][0])], [(1, 0, 3, 2)], "~dark")

    return make


def cut_part(name):
    """A block of ground that rises and dissolves."""

    def make(k, g, paint):
        way = Way(g)
        u0, u1 = PIECES[name]
        region = SLOTS.intersection(span(u0, u1))
        if name == "cut-yard":
            # The fence goes with the ground on which it stands.
            for i in range(17):
                v = YARD["v"][0] + (i + 0.5) * (YARD["v"][1] - YARD["v"][0]) / 17
                if over_slot(v):
                    with k.at(YARD["u"][1], YARD["y"], v, 90):
                        fence(k, g, paint)
        cover(k, g, paint, region, u0, u1, 0.7, cut=True)
        v0, v1 = SLOT["v"]
        n = max(2, math.ceil((u1 - u0) / k.pick(1.6, 5, 12)) + 1)
        u = np.linspace(u0, u1, n)
        edges, tones, fill_, native, bed = strata(u, ZONES[name], g, way, v1)
        low = np.maximum(way(u) + 0.12, bottom(u, g))
        edges = [np.maximum(e, low) for e in edges]
        for a, b, c in zip(edges, edges[1:], tones):
            band(k, u, a, b, c, v1)
        band(k, u, edges[-1], low, fill_, v1)
        for e, s in ((0, 1), (-1, -1)):
            x, a, b = u[e], float(edges[0][e]), float(low[e])
            if a - b > 0.02:
                q = [(x, b, v0), (x, b, v1), (x, a, v1), (x, a, v0)]
                k.add(q, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "~", colours=np.tile(light(fill_[e]) / GREY["~"], (4, 1)))

    return make


def along(line, u0, u1, spacing, off=0.003):
    """Points of the course between two places: wide apart where it is straight, close where it bends."""
    p = np.asarray(line, float)
    s = np.r_[0, np.linalg.norm(np.diff(p, axis=0), axis=1).cumsum()]
    a, b = np.interp([u0, u1], p[:, 0], s)
    n = max(2, math.ceil((b - a) / min(spacing, 0.25)) + 1)
    q = np.linspace(a, b, n)
    q = np.column_stack([np.interp(q, s, p[:, i]) for i in range(3)])
    if not off:
        return q
    most = max(1, round(spacing / ((b - a) / (n - 1))))
    keep, i = [0], 0
    while i < n - 1:
        j = i + 1
        while j < n - 1 and j - i < most:
            t_ = np.linspace(0, 1, j + 2 - i)[:, None]
            if np.abs(q[i] + (q[j + 1] - q[i]) * t_ - q[i : j + 2]).max() > off:
                break
            j += 1
        keep.append(j)
        i = j
    return q[keep]


def rope(k, line, r, sides=10, caps=""):
    """A cable covered with yarn."""
    p = np.asarray(line, float)
    keep = np.r_[True, np.linalg.norm(np.diff(p, axis=0), axis=1) > 1e-4]
    p = p[keep]
    if k.lod == 2:
        k.tube(p, r, "cable-black", 4, "")
        return
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    n, _ = basis(d[0])
    s = np.r_[0, np.linalg.norm(np.diff(p, axis=0), axis=1).cumsum()]
    points, normals, uv = [], [], []
    for i in range(len(p)):
        n = unit(n - d[i] * (n @ d[i]))
        b = np.cross(d[i], n)
        for j in range(sides + 1):
            a = 2 * math.pi * j / sides
            m = math.cos(a) * n + math.sin(a) * b
            points.append(p[i] + r * m)
            normals.append(m)
            uv.append((s[i] / TILES["@"][1], j / sides))
    w = sides + 1
    faces = [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(len(p) - 1) for j in range(sides)]
    k.add(points, faces, "@", normals, uvs=uv)
    for end, i in (("p", 0), ("q", len(p) - 1)):
        if end in caps:
            q = [points[i * w + j] for j in range(sides)]
            k.add(q, [tuple(range(sides))[::-1] if end == "p" else tuple(range(sides))], "cable-black")


def half_pipe(k, p, r, finish, sides=8):
    """A duct whose upper half was cut away, along a bent line."""
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    side = np.cross(d, (0, 1, 0))
    side /= np.linalg.norm(side, axis=1)[:, None]
    up = np.cross(side, d)
    arc = np.linspace(math.pi, 2 * math.pi, sides + 1)
    w = sides + 1
    for radius, sign in ((r, 1), (r * 0.86, -1)):
        m = side[:, None] * np.cos(arc)[None, :, None] + up[:, None] * np.sin(arc)[None, :, None]
        q = (p[:, None] + m * radius).reshape(-1, 3)
        faces = [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j)[::-sign] for i in range(len(p) - 1) for j in range(sides)]
        k.add(q, faces, finish, (m * sign).reshape(-1, 3))
    for c in (-1, 1):
        a, b = p + side * c * r, p + side * c * r * 0.86
        n = len(p)
        faces = [(i, n + i, n + i + 1, i + 1)[:: -c] for i in range(n - 1)]
        k.add(np.vstack([a, b]), faces, "white-matte", np.tile([0, 1.0, 0], (2 * n, 1)))


def ducts_part(u0, u1):
    """Three ducts side by side; that of the cable is cut open between the spacers."""

    def make(k, g, paint):
        line = along(course(g)["land"], u0, u1, k.pick(3.6, 8, 20), k.pick(0.004, 0.02, 0.1))
        r = 0.055
        for off in (-0.165, -0.33)[: k.pick(2, 2, 1)]:
            k.tube(line + (0, -0.005, off), r, "duct", k.pick(9, 6, 4), "pq")
        if k.lod == 2:
            return
        half_pipe(k, line, r, "duct", k.pick(8, 5))
        for q in along(course(g)["land"], u0 + 1.2, u1 - 1.2, k.pick(4.2, 12), 9):
            with k.at(*q):
                k.box((-0.05, -0.1, -0.42), (0.05, -0.012, 0.075), "~concrete", "b")
                k.rod((-0.06, 0, 0), (0.06, 0, 0), 0.062, "duct", k.pick(10, 6), "pq")

    return make


def cable_part(kind, u0, u1, r, spacing):
    def make(k, g, paint):
        rope(k, along(course(g)[kind], u0, u1, spacing * k.pick(1, 2, 4), k.pick(0.003, 0.02, 0.1)), r, k.pick(10, 6))

    return make


PIPED = -55.0  # u at which the iron pipe round the cable ends


def cable_beach(k, g, paint):
    """The sea cable in the sand: first in a jointed iron pipe, then by itself."""
    line = course(g)["armored"]
    rope(k, along(line, HOLE["u"][1] + 0.2, SLOT["u"][1] + 0.5, k.pick(1.2, 3, 8)), 0.023, k.pick(10, 6))
    pieces = along(line, HOLE["u"][1] + 0.35, PIPED, 0.5, 0)[::2]
    if k.lod == 2:
        k.tube(pieces[::6], 0.055, "iron", 4, "")
        return
    n = k.pick(8, 6)
    for a, b in zip(pieces, pieces[1:]):
        d = b - a
        # Each length is two half shells with a collar that holds the next one.
        k.rod(a, b, 0.048, "iron", n, "")
        k.rod(a - d * 0.02, a + d * 0.11, 0.064, "iron", n, "pq")
        if k.lod == 0:
            k.rod(a + d * 0.11, a + d * 0.17, 0.064, "iron", n, "", 0.048)


# ── Beach manhole ─────────────────────────────────────────────────────────────
def manhole(k, g, paint):
    """The chamber at the top of the beach, its south side taken away."""
    (u0, u1), (v0, v1), deep = HOLE["u"], HOLE["v"], HOLE["deep"]
    hy = hole_y(g)
    q, floor, s = 0.2, hy - deep, "section"
    low, roof = floor - 0.22, hy - 0.45
    st = k.pick(0.45, 1.5, None)
    cut = SLOT["v"][0]
    cap = float(g.top(np.array([u0 - q, u0 - q, u1 + q, u1 + q]), np.array([v0, cut, v0, cut])).min()) - 0.04
    with k.at(0, 0, v0):
        k.wall(u0, floor, u1, roof, "~concrete", step=st)
    k.floor(u0, v0, u1, v1, floor, "~concrete", st)
    for x, turn in ((u0, 90), (u1, 270)):
        with k.at(x, 0, 0, turn):
            k.wall(-v1, floor, -v0, cap, "~concrete", step=st) if turn == 90 else k.wall(v0, floor, v1, cap, "~concrete", step=st)
    # What was cut: walls, floor plate, the rest of the roof with sand on it.
    with k.at(0, 0, v1):
        for a, b in ((u0 - q, u0), (u1, u1 + q)):
            k.wall(a, low, b, cap, s)
        k.wall(u0, low, u1, floor, s)
    for x, n in ((u0 - q, 1), (u1 + q, -1)):
        # Outer sides of the end walls, towards the slot.
        y0 = float(bottom(np.array([x]), g)[0])
        face = [(x, y0, cut), (x, y0, v1), (x, cap, v1), (x, cap, cut)]
        k.add(face, [(0, 1, 2, 3) if n < 0 else (3, 2, 1, 0)][::-1], "~dark", both=True)
    for a, b in ((u0 - q, u0), (u1, u1 + q)):
        k.quad((a, cap, v1), (b, cap, v1), (b, cap, cut), (a, cap, cut), s)
    k.add([(u0, roof, cut), (u1, roof, cut), (u1, roof, v0), (u0, roof, v0)], [(3, 2, 1, 0)], "~dark")
    with k.at(0, 0, cut):
        k.wall(u0, roof, u1, cap - 0.12, s)
    w = np.linspace(u0 - q, u1 + q, k.pick(8, 3, 2))
    top = g.top(w, np.full(len(w), cut))
    band(k, w, top, np.full(len(w), cap - 0.12), np.tile(TINT["~sand"], (len(w), 1)), cut)
    # Floor of the slot in front of the chamber, a little lower than its own.
    for a, b, c in ((SLOT["v"][1], v1, low),):
        k.floor(u0 - q, b, u1 + q, a, c, "~native", k.pick(1, None))
        for x, n in ((u0 - q, 1), (u1 + q, -1)):
            y1 = float(bottom(np.array([x]), g)[0])
            face = [(x, c, b), (x, c, a), (x, y1, a), (x, y1, b)]
            k.add(face, [(3, 2, 1, 0) if n > 0 else (0, 1, 2, 3)], "~native", both=True)
    if k.lod == 2:
        # Without them the cables would end in the air.
        x, y = (u0 + u1) / 2, hy - 1.2
        k.rod((x - 0.5, y, JOINT), (x + 0.5, y, JOINT), 0.08, "graphite", 6, "pq")
        k.box((u1 - 0.03, hy - 1.76, -0.26), (u1, hy - 1.24, 0.26), "galvanised", "e")
        k.rod((u1 - 0.16, hy - 1.5, 0), (u1 - 0.03, hy - 1.5, 0), 0.105, "stainless", 6, "p")
        return
    # Rungs, a sump, arms that carry the cables.
    n = k.pick(8, 4)
    if k.lod == 0:
        for i in range(6):
            y = floor + 0.35 + 0.3 * i
            k.cable([(u0, y, 0.45), (u0 + 0.14, y, 0.45), (u0 + 0.14, y, 0.8), (u0, y, 0.8)], 0.04, 0.011, "galvanised", 6, 2, "")
        k.box((u0 + 1.5, floor, 0.45), (u0 + 1.9, floor + 0.015, 0.85), "cast", "b")
        for i in range(5):
            k.box((u0 + 1.54 + 0.07 * i, floor + 0.015, 0.49), (u0 + 1.57 + 0.07 * i, floor + 0.017, 0.81), "black", "b")
    jy = hy - 1.2
    for x in (-0.95, -0.28, 0.28, 0.95):
        x += (u0 + u1) / 2
        k.box((x - 0.025, jy - 0.55, v0), (x + 0.025, jy + 0.3, v0 + 0.03), "galvanised", "n")
        k.box((x - 0.02, jy - 0.14, v0 + 0.03), (x + 0.02, jy - 0.1, v0 + 0.42), "galvanised", "n")
    joint(k, (u0 + u1) / 2, jy, JOINT)
    anchor(k, u1, hy - 1.5)
    # Where the land cable comes in: the mouths of three ducts.
    for off in (0, -0.165, -0.33):
        k.rod((u0 - 0.01, hy - 1.42, off), (u0 + 0.05, hy - 1.42, off), 0.062, "duct", k.pick(12, 6), "q")
        if off:
            k.rod((u0 + 0.05, hy - 1.42, off), (u0 + 0.07, hy - 1.42, off), 0.05, "graphite", k.pick(12, 6), "q")


def joint(k, x, y, v):
    """The box in which the fibers of both cables are joined."""
    n = k.pick(20, 8)
    k.rod((x - 0.3, y, v), (x + 0.3, y, v), 0.088, "graphite", n, "")
    for s in (-1, 1):
        k.rod((x + s * 0.3, y, v), (x + s * 0.4, y, v), 0.088, "graphite", n, "", 0.034)
        k.rod((x + s * 0.4, y, v), (x + s * 0.52, y, v), 0.034, "black", n, "q", 0.026)
        k.rod((x + s * 0.27, y, v), (x + s * 0.31, y, v), 0.1, "stainless", n, "pq")
        if k.lod == 0:
            for i in range(8):
                a = 2 * math.pi * i / 8
                c = (x + s * 0.31, y + 0.094 * math.sin(a), v + 0.094 * math.cos(a))
                k.rod(c, (c[0] + s * 0.012, c[1], c[2]), 0.007, "steel", 6, "pq")


def anchor(k, u1, y):
    """The sea cable is held at the wall by its armor: wires bent outwards between two rings."""
    n = k.pick(20, 8)
    k.box((u1 - 0.03, y - 0.26, -0.26), (u1, y + 0.26, 0.26), "galvanised", "e", k.pick(0.004, 0))
    if k.lod == 0:
        for a in (-0.2, 0.2):
            for b in (-0.2, 0.2):
                k.rod((u1 - 0.065, y + a, b), (u1 - 0.03, y + a, b), 0.016, "steel", 6, "p")
    for x, r in ((-0.03, 0.12), (-0.075, 0.105), (-0.125, 0.105)):
        k.rod((u1 + x - 0.035, y, 0), (u1 + x, y, 0), r, "stainless" if r < 0.12 else "galvanised", n, "pq")
    if k.lod == 0:
        for i in range(8):
            a = 2 * math.pi * (i + 0.5) / 8
            c = (y + 0.085 * math.sin(a), 0.085 * math.cos(a))
            k.rod((u1 - 0.185, *c), (u1 - 0.16, *c), 0.011, "steel", 6, "p")
            k.rod((u1 - 0.112, *c), (u1 - 0.108, *c), 0.006, "steel", 4, "")
        for i in range(15):
            a = 2 * math.pi * i / 15
            m, w = math.sin(a), math.cos(a)
            k.tube([(u1 - 0.115, y + 0.1 * m, 0.1 * w), (u1 - 0.118, y + 0.108 * m, 0.108 * w), (u1 - 0.16, y + 0.112 * m, 0.112 * w)], 0.0034, "steel", 4, "q")
        # The earth of the armor: a copper braid to a bar on the wall.
        k.box((u1 - 0.75, y + 0.42, HOLE["v"][0]), (u1 - 0.35, y + 0.47, HOLE["v"][0] + 0.012), "copper", "n")
        k.cable([(u1 - 0.14, y + 0.1, -0.03), (u1 - 0.2, y + 0.3, -0.3), (u1 - 0.5, y + 0.44, HOLE["v"][0] + 0.03)], 0.2, 0.006, "copper", 5, 4, "")


def cable_hole(k, g, paint):
    """The cables in the manhole: the armored one up to the anchor, its core to the joint, the land cable."""
    c = course(g)
    u0, u1 = HOLE["u"]
    n = k.pick(1, 2, 3)
    sea, land = c["armored"], c["land"]
    i = int(np.argmin(np.abs(sea[:, 0] - (u1 - 0.17))[: len(sea) // 4]))
    inside = sea[: i + 1]
    k.tube(inside[:: n], 0.0085, "core", k.pick(10, 6, 3), "")
    rope(k, np.vstack([sea[i], sea[i + 1 : int(np.argmax(sea[:, 0] > u1 + 0.21)) + 1]]) if sea[i, 0] < u1 + 0.2 else sea[i : i + 2], 0.023, k.pick(12, 6))
    j = int(np.argmax(land[:, 0] > u0 - 0.2))
    rope(k, land[j::n] if (len(land) - j) % n == 1 or n == 1 else np.vstack([land[j::n], land[-1]]), 0.0155, k.pick(10, 6))


def cut_cover(k, g, paint):
    """Cover of the manhole in its concrete collar. It stays, and shows where the way down is."""
    hy, x = hole_y(g), float(np.mean(HOLE["u"]))
    n = k.pick(26, 14, 8)
    with k.at(x, hy - 0.16, 0.25):
        k.lathe([(0.56, 0), (0.6, 0.03), (0.6, 0.19), (0.575, 0.215), (0.4, 0.215), (0.39, 0.2), (0.39, 0.19)], "concrete", n)
        k.lathe([(0.385, 0.16), (0.385, 0.2), (0.0, 0.2)], "cast", n)
        if k.lod == 0:
            for r in (0.12, 0.2, 0.28, 0.345):
                k.lathe([(r, 0.2), (r, 0.206), (r - 0.022, 0.206), (r - 0.022, 0.2)], "cast", n)
            for a in range(8):
                with k.at(turn=45 * a + 12):
                    k.box((0.13, 0.2, -0.011), (0.33, 0.206, 0.011), "cast", "b")
            for s in (-1, 1):
                k.box((s * 0.06 - 0.03, 0.2, -0.015), (s * 0.06 + 0.03, 0.2065, 0.015), "black", "b")
        k.lathe([(0.0, 0.0), (0.56, 0.0)], "section", n)


# ── The building ──────────────────────────────────────────────────────────────
Y = YARD["y"]
WALLS = "~wall"


def opening(k, kind, x0, y0, x1, y1):
    """A window, louvre or door in a wall that faces +z of the present frame."""
    if k.lod == 2:
        k.quad((x0, y0, 0.03), (x1, y0, 0.03), (x1, y1, 0.03), (x0, y1, 0.03), {"window": "glass", "louvre": "grey"}.get(kind, "duct-grey"))
        return
    deep = {"window": 0.24, "louvre": 0.12, "door": 0.2}[kind]
    k.reveal(x0, y0, x1, y1, deep, "~concrete")
    b = 0.05
    if kind == "window":
        k.quad((x0, y0, -deep), (x1, y0, -deep), (x1, y1, -deep), (x0, y1, -deep), "glass")
        n = max(1, round((x1 - x0) / 1.15))
        for i in range(n + 1):
            x = x0 + (x1 - x0 - b) * i / n
            k.box((x, y0, -deep), (x + b, y1, -deep + 0.06), "graphite", "ntb")
        for y in (y0, y1 - b):
            k.box((x0, y, -deep), (x1, y + b, -deep + 0.062), "graphite", "new")
        k.box((x0 - 0.05, y0 - 0.07, 0), (x1 + 0.05, y0, 0.07), "~concrete", "n")
    elif kind == "louvre":
        with k.at(0, 0, -deep):
            louvre(k, x0, y0, x1, y1, max(3, round((y1 - y0) / k.pick(0.17, 0.5))), 0.1, "duct-grey")
            if k.lod == 0:
                m = max(1, round((x1 - x0) / 1.2))
                for i in range(m + 1):
                    x = x0 + (x1 - x0 - b) * i / m
                    k.box((x, y0, 0.02), (x + b, y1, 0.11), "duct-grey", "ntb")
    else:
        k.quad((x0, y0, -deep), (x1, y0, -deep), (x1, y1, -deep), (x0, y1, -deep), "duct-grey")
        if k.lod == 0:
            m = max(1, round((x1 - x0) / 1.1))
            w = (x1 - x0) / m
            for i in range(m):
                a = x0 + w * i
                k.box((a + 0.03, y0 + 0.02, -deep), (a + w - 0.03, y1 - 0.04, -deep + 0.025), "duct-grey", "n")
                h = a + (w - 0.14 if i % 2 == 0 else 0.1)
                k.box((h, y0 + 0.95, -deep + 0.025), (h + 0.04, y0 + 1.15, -deep + 0.07), "stainless", "n")


def facade(k, x0, x1, y0, y1, holes=(), joints=()):
    """A concrete wall in the plane z = 0 with openings (kind, x0, y0, x1, y1) and its open joints."""
    if k.lod == 2:
        k.wall(x0, y0, x1, y1, WALLS)
    else:
        k.wall(x0, y0, x1, y1, WALLS, [h[1:] for h in holes], k.pick(1.5, None))
    for h in holes:
        opening(k, *h)
    if k.lod == 0:
        for axis, at in joints:
            # Joints of the formwork: narrow dark lines beside the openings.
            if axis == "x":
                spans = [(y0, y1)]
                for h in holes:
                    if h[1] - 0.08 < at < h[3] + 0.08:
                        spans = [s for a, b in spans for s in ((a, min(b, h[2] - 0.08)), (max(a, h[4] + 0.02), b)) if s[1] - s[0] > 0.05]
                for a, b in spans:
                    k.box((at - 0.011, a, -0.001), (at + 0.011, b, 0.0025), "concrete-dark", "ntb")
            else:
                spans = [(x0, x1)]
                for h in holes:
                    if h[2] - 0.08 < at < h[4] + 0.02:
                        spans = [s for a, b in spans for s in ((a, min(b, h[1] - 0.06)), (max(a, h[3] + 0.06), b)) if s[1] - s[0] > 0.05]
                for a, b in spans:
                    k.box((a, at - 0.011, -0.001), (b, at + 0.011, 0.0025), "concrete-dark", "new")


THICK = 0.3


def coping(k, u0, u1, v0, v1, y0, y1, sides="nsew"):
    """A parapet with its cap round a roof, its floor is drawn elsewhere."""
    q = 0.22
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    for key, x, z, turn, w in (("s", cu, v1, 0, u1 - u0), ("e", u1, cv, 90, v1 - v0), ("n", cu, v0, 180, u1 - u0), ("w", u0, cv, 270, v1 - v0)):
        if key not in sides:
            continue
        with k.at(x, 0, z, turn):
            k.wall(-w / 2, y0, w / 2, y1, WALLS)
            with k.at(0, 0, -q, 180):
                k.wall(-w / 2 + q, y0, w / 2 - q, y1, "~concrete")
            k.box((-w / 2 - 0.04, y1, -q - 0.04), (w / 2 + 0.04, y1 + 0.07, 0.05), "concrete", "b" if turn % 180 == 0 else "ewb", k.pick(0.012, 0, 0) if turn % 180 == 0 else 0)


def station(k, g, paint):
    """The building without what opens: the part of two storeys, and three walls of the hall."""
    (a, b), (n, s) = MAIN["u"], MAIN["v"]
    cu, cv, w, d = (a + b) / 2, (n + s) / 2, b - a, s - n
    roof, floor2 = MAIN["roof"] - 0.8, MAIN["storey"]
    W = w / 2
    # South: the entrance, a band of windows under a canopy, the louvres of the plant room.
    with k.at(cu, 0, s):
        facade(k, -W, W, Y, floor2, [("door", -W + 1.3, Y + 0.17, -W + 3.2, Y + 2.5), ("window", -W + 4.9, Y + 1.5, W - 5.2, Y + 2.5), ("louvre", W - 4.0, Y + 0.5, W - 0.9, Y + 2.9)], [("x", -W + 4.2), ("x", W - 4.6), ("y", Y + 3.1)])
        facade(k, -W, W, floor2, roof, [("window", -W + 1.1, floor2 + 1.2, -W + 5.0, floor2 + 2.45), ("window", -W + 5.6, floor2 + 1.2, W - 1.1, floor2 + 2.45)], [("x", -W + 5.3), ("y", floor2 + 2.95)])
        if k.lod < 2:
            k.box((-W + 0.7, Y + 2.85, 0), (-W + 4.0, Y + 3.0, 1.5), "~concrete", "n", k.pick(0.015, 0))
            k.box((-W + 0.9, Y, 0), (-W + 3.6, Y + 0.17, 1.5), "~concrete", "nb")
            # A blade of concrete over the windows keeps the sun out.
            k.box((-W + 0.8, floor2 + 2.5, 0), (W - 0.8, floor2 + 2.62, 0.75), "~concrete", "n", k.pick(0.012, 0))
        if k.lod == 0:
            for x in (-W + 0.45, W - 0.35):
                k.rod((x, Y, 0.07), (x, roof + 0.2, 0.07), 0.05, "duct-grey", 8, "")
    with k.at(a, 0, cv, 270):
        D = d / 2
        facade(k, -D, D, Y, floor2, [("louvre", -D + 1.0, Y + 0.12, -D + 4.4, Y + 3.0), ("door", D - 3.0, Y + 0.12, D - 1.9, Y + 2.3)], [("x", -D + 5.2), ("x", 1.9), ("y", Y + 3.15)])
        facade(k, -D, D, floor2, roof, [("window", -D + 1.0, floor2 + 1.2, -D + 4.4, floor2 + 2.45), ("window", D - 4.4, floor2 + 1.2, D - 1.0, floor2 + 2.45)], [("x", -D + 5.2), ("x", 1.9), ("y", floor2 + 2.95)])
    with k.at(cu, 0, n, 180):
        facade(k, -W, W, Y, floor2, [("louvre", 1.0, Y + 0.4, 5.6, Y + 3.0)], [("x", -2.4), ("x", 0.0), ("y", Y + 3.15)])
        facade(k, -W, W, floor2, roof, [("window", -W + 1.1, floor2 + 1.2, -0.6, floor2 + 2.45), ("window", 0.6, floor2 + 1.2, W - 1.1, floor2 + 2.45)], [("x", 0.0), ("y", floor2 + 2.95)])
    # East: above the roof of the hall.
    with k.at(b, 0, cv, 90):
        D = d / 2
        facade(k, -D, D, HALL["roof"] - 0.62, roof, [("window", -D + 1.2, floor2 + 1.75, D - 1.2, floor2 + 2.55)] if k.lod < 2 else (), [("x", 0.0)])
        # The wall between the two parts, seen from the hall.
        k.wall(-D + THICK, HALL["floor"], D - THICK, HALL["roof"] - 0.62, "plaster", [(-1.6, HALL["floor"], -0.2, HALL["floor"] + 2.25)] if k.lod < 2 else [], k.pick(1.2, 3, None))
        if k.lod < 2:
            with k.at(0, 0, 0):
                k.reveal(-1.6, HALL["floor"], -0.2, HALL["floor"] + 2.25, 0.1, "grey", "b")
                k.quad((-1.6, HALL["floor"], -0.1), (-0.2, HALL["floor"], -0.1), (-0.2, HALL["floor"] + 2.25, -0.1), (-1.6, HALL["floor"] + 2.25, -0.1), "duct-grey")
    # Edge of the upper floor, roof and parapet.
    for x, z, turn, half in ((cu, s, 0, W), (a, cv, 270, d / 2), (cu, n, 180, W)):
        with k.at(x, 0, z, turn):
            k.box((-half - (0.05 if turn % 180 == 0 else 0), floor2 - 0.16, 0), (half + (0.05 if turn == 180 else 0), floor2 + 0.16, 0.05), "~concrete", "n")
    k.floor(a + 0.22, n + 0.22, b - 0.22, s - 0.22, roof, "~gravel", k.pick(2, 5, None))
    coping(k, a, b, n, s, roof, MAIN["roof"])
    rooftop(k, a, b, n, s, roof)
    hall_walls(k)


def rooftop(k, a, b, n, s, roof):
    """On the upper roof: the way up, the exhaust of the generator, air conditioning."""
    u0, u1, v0, v1, h = a + 1.0, a + 4.4, n + 1.0, n + 4.0, 2.5
    for x, z, turn, w in (((u0 + u1) / 2, v1, 0, u1 - u0), (u1, (v0 + v1) / 2, 90, v1 - v0), ((u0 + u1) / 2, v0, 180, u1 - u0), (u0, (v0 + v1) / 2, 270, v1 - v0)):
        with k.at(x, roof, z, turn):
            k.wall(-w / 2, 0, w / 2, h, WALLS, [(-0.5, 0.12, 0.45, 2.1)] if turn == 0 and k.lod < 2 else [])
            if turn == 0 and k.lod < 2:
                opening(k, "door", -0.5, 0.12, 0.45, 2.1)
    k.box((u0 - 0.12, roof + h, v0 - 0.12), (u1 + 0.12, roof + h + 0.16, v1 + 0.12), "~concrete", "", k.pick(0.015, 0, 0))
    # Exhaust: a silencer on two stands and a pipe with a flap.
    m, y, z = k.pick(18, 8, 5), roof + 0.85, s - 2.0
    x0 = b - 5.2
    k.rod((x0, y, z), (x0 + 2.1, y, z), 0.33, "galvanised", m, "pq")
    if k.lod < 2:
        for x in (x0 + 0.35, x0 + 1.75):
            k.box((x - 0.05, roof, z - 0.3), (x + 0.05, y - 0.2, z + 0.3), "galvanised", "b")
            k.rod((x - 0.03, y, z), (x + 0.03, y, z), 0.345, "steel", m, "pq")
        k.rod((x0 - 0.5, roof, z), (x0 - 0.5, y + 0.0, z), 0.12, "galvanised", k.pick(10, 6), "")
        k.rod((x0 - 0.5, y, z), (x0, y, z), 0.12, "galvanised", k.pick(10, 6), "p", 0.16)
    k.cable([(x0 + 2.1, y, z), (x0 + 2.75, y, z), (x0 + 2.75, roof + 3.3, z)], 0.3, 0.12, "galvanised", k.pick(12, 6, 4), k.pick(5, 2, 1), "q")
    if k.lod == 0:
        k.rod((x0 + 2.75, roof + 3.2, z), (x0 + 2.75, roof + 3.36, z), 0.135, "steel", 12, "pq")
        with k.at(x0 + 2.75, roof + 3.4, z, 0, -38):
            k.box((-0.15, 0, -0.15), (0.15, 0.014, 0.15), "steel")
        for x in (a + 5.6, a + 9.6):
            with k.at(x, roof, z + 0.6):
                k.lathe([(0.07, 0), (0.07, 0.5), (0.13, 0.54), (0.13, 0.6), (0, 0.66)], "duct-grey", 9)


def hall_walls(k):
    """North and east wall of the hall, inside and outside, and its plinth to the south."""
    (a, b), (n, s) = HALL["u"], HALL["v"]
    top, floor, q = HALL["roof"] - 0.62, HALL["floor"], THICK
    W, D, cu, cv = (b - a) / 2, (s - n) / 2, (a + b) / 2, (n + s) / 2
    with k.at(cu, 0, n, 180):
        facade(k, -W, W, Y, top, [("louvre", W - 4.4, Y + 1.0, W - 1.2, Y + 3.0), ("louvre", -W + 1.2, Y + 1.0, -W + 4.4, Y + 3.0)], [("x", -3.0), ("x", 3.0), ("y", Y + 3.35)])
    with k.at(b, 0, cv, 90):
        facade(k, -D, D, Y, top, [("window", -D + 1.6, Y + 2.9, D - 1.6, Y + 3.7)], [("x", -2.2), ("x", 2.2), ("y", Y + 2.5)])
    for x, z, turn, w in ((cu, n + q, 0, 2 * W - 2 * q), (b - q, cv, 270, 2 * D - 2 * q)):
        with k.at(x, 0, z, turn):
            hole = [(-w / 2 + 1.3, Y + 2.9, w / 2 - 1.3, Y + 3.7)] if turn == 270 and k.lod < 2 else []
            k.wall(-w / 2, floor, w / 2, top, "plaster", hole, k.pick(1.2, 3, None))
            if hole:
                k.reveal(*hole[0], 0.045, "plaster")
                x0, y0, x1, y1 = hole[0]
                k.quad((x0, y0, -0.045), (x1, y0, -0.045), (x1, y1, -0.045), (x0, y1, -0.045), "glass")
    # What the cut lays bare: the ends of both walls, their tops under the roof, and the floor plate.
    with k.at(0, 0, s - 0.015):
        k.wall(b - q, floor, b, top, "section")  # a little behind the face of the closed wall
    with k.at(0, 0, s):
        k.wall(a, Y - 0.02, b, floor, "~concrete")
        k.quad((a, floor, 0), (b, floor, 0), (b, floor, -q), (a, floor, -q), "section")
    for u0, v0, u1, v1 in ((a, n, b, n + q), (b - q, n + q, b, s)):
        k.floor(u0, v0, u1, v1, top, "section")


def cut_wall(k, g, paint):
    """The south wall of the hall."""
    (a, b), s, q = HALL["u"], HALL["v"][1], THICK
    top, floor, W, cu = HALL["roof"] - 0.62, HALL["floor"], (b - a) / 2, (a + b) / 2
    holes = [("window", -W + 1.4, Y + 2.7, -W + 5.4, Y + 3.6), ("window", -W + 7.0, Y + 2.7, W - 7.0, Y + 3.6), ("window", W - 5.4, Y + 2.7, W - 1.4, Y + 3.6)]
    with k.at(cu, 0, s):
        facade(k, -W, W, floor, top, holes, [("x", -W + 6.2), ("x", W - 6.2), ("y", Y + 2.3)])
        with k.at(0, 0, -q, 180):
            k.wall(-W, floor, W - 0.0, top, "plaster", [(-h[3], h[2], -h[1], h[4]) for h in holes] if k.lod < 2 else [], k.pick(2, None))
            if k.lod < 2:
                for h in holes:
                    k.reveal(-h[3], h[2], -h[1], h[4], 0.045, "plaster")
                    k.quad((-h[3], h[2], -0.045), (-h[1], h[2], -0.045), (-h[1], h[4], -0.045), (-h[3], h[4], -0.045), "glass")
        k.quad((-W, top, 0), (W, top, 0), (W, top, -q), (-W, top, -q), "section")
        k.quad((-W, floor, -q), (W, floor, -q), (W, floor, 0), (-W, floor, 0), "section")
        for x, t_ in ((-W, 1), (W, -1)):
            face = [(x, floor, 0), (x, floor, -q), (x, top, -q), (x, top, 0)]
            k.add(face, [(3, 2, 1, 0) if t_ > 0 else (0, 1, 2, 3)], "section")


def cut_roof(k, g, paint):
    """The roof of the hall with its beams, and the air conditioning on it."""
    (a, b), (n, s) = HALL["u"], HALL["v"]
    under, roof = HALL["roof"] - 0.62, HALL["roof"] - 0.4
    coping(k, a, b, n, s, under, HALL["roof"] + 0.1, "nse")
    k.floor(a, n + 0.22, b - 0.22, s - 0.22, roof, "~gravel", k.pick(2, 5, None))
    k.floor(a, n, b, s, under, "ceiling", k.pick(2, 5, None), down=True)
    with k.at(a, 0, (n + s) / 2, 270):
        k.wall(-(s - n) / 2, under, (s - n) / 2, roof, "section")
    if k.lod == 2:
        return
    for i in range(1, 4):
        x = a + (b - a) * i / 4
        k.box((x - 0.15, HALL["ceiling"] - 0.42, n + THICK), (x + 0.15, under, s - THICK), "ceiling", "tns")
    # Two flat units side by side, joined by a duct.
    for x in (b - 5.4, b - 9.8):
        unit_on_roof(k, x, roof, n + 4.2)
    k.box((b - 12.4, roof + 0.35, n + 6.6), (b - 4.0, roof + 0.95, n + 7.4), "galvanised", "", k.pick(0.01, 0))
    if k.lod == 0:
        for i in range(6):
            x = b - 12.2 + 1.6 * i
            k.box((x - 0.02, roof + 0.33, n + 6.58), (x + 0.02, roof + 0.97, n + 7.42), "steel")
            k.box((x + 0.5, roof, n + 6.7), (x + 0.56, roof + 0.35, n + 7.3), "galvanised", "tb")


def unit_on_roof(k, x, y, z):
    """A closed air handler with two fans on top."""
    w, d, h = 1.7, 1.1, 1.35
    k.box((x - w, y + 0.18, z - d), (x + w, y + h, z + d), "white-matte", "b", k.pick(0.02, 0))
    for s in (-1, 1):
        k.box((x + s * (w - 0.25) - 0.06, y, z - d + 0.05), (x + s * (w - 0.25) + 0.06, y + 0.18, z + d - 0.05), "galvanised", "tb")
    for turn, across, out in ((0, w, d), (180, w, d), (90, d, w), (270, d, w)):
        off = {0: (0, d), 180: (0, -d), 90: (w, 0), 270: (-w, 0)}[turn]
        with k.at(x + off[0], y, z + off[1], turn):
            louvre(k, -across + 0.15, 0.32, across - 0.15, h - 0.18, k.pick(8, 3), 0.02, "grey")
    for s in (-0.82, 0.82):
        with k.at(x + s, y + h, z):
            k.lathe([(0.62, 0), (0.58, 0.14), (0.56, 0.04), (0, 0.04)], "graphite", k.pick(16, 8))
            if k.lod == 0:
                for r in (0.2, 0.36, 0.5):
                    k.lathe([(r, 0.12), (r - 0.012, 0.13), (r - 0.024, 0.12)], "grey", 14)
                for a in range(3):
                    with k.at(turn=60 * a):
                        k.box((-0.57, 0.112, -0.008), (0.57, 0.12, 0.008), "grey", "bew")


# ── Yard ──────────────────────────────────────────────────────────────────────
def yard(k, g, paint):
    """What lies on the yard: edges, joints, a gutter, the bays for cars."""
    if k.lod == 2:
        return
    for x0, z0, x1, z1 in (q.bounds for q in BEDS.geoms):
        b = 0.1
        for lo, hi in (((x0 - b, z0 - b), (x1 + b, z0)), ((x0 - b, z1), (x1 + b, z1 + b)), ((x0 - b, z0), (x0, z1)), ((x1, z0), (x1 + b, z1))):
            k.box((lo[0], Y, lo[1]), (hi[0], Y + 0.12, hi[1]), "~concrete", "b", 0)
    house = HOUSE.buffer(0.5)
    if k.lod == 0:
        lines = [((x, YARD["v"][0] + 0.4), (x, 19.4)) for x in np.arange(YARD["u"][0] + 4.5, YARD["u"][1] - 2.6, 4.5)]
        lines += [((YARD["u"][0] + 0.4, z), (YARD["u"][1] - 2.6, z)) for z in (-16.5, -12.0, 10.4, 14.9)]
        free = YARDS.buffer(-0.3).difference(shapely.unary_union([house, BEDS.buffer(0.12), SLOTS.buffer(0.05)]))
        for p, q in lines:
            for s in shapely.get_parts(shapely.LineString([p, q]).intersection(free)):
                if s.geom_type == "LineString" and s.length > 0.5:
                    (xa, za), (xb, zb) = s.coords[0], s.coords[-1]
                    k.box((min(xa, xb) - 0.01, Y, min(za, zb) - 0.01), (max(xa, xb) + 0.01, Y + 0.004, max(za, zb) + 0.01), "concrete-dark", "bnsew")
        for i in range(5):
            x = -245.0 + 2.7 * i
            k.box((x - 0.06, Y, -20.4), (x + 0.06, Y + 0.005, -15.4), "marking", "bnsew")
        k.box((-282.0, Y, 7.9), (-264.5, Y + 0.008, 8.2), "cast", "b")
    # A step of concrete along the foot of the building.
    for lo, hi in (((MAIN["u"][0] - 0.5, MAIN["v"][1]), (HALL["u"][1] - 18.2, MAIN["v"][1] + 0.5)), ((MAIN["u"][0] - 0.5, MAIN["v"][0] - 0.5), (HALL["u"][1], MAIN["v"][0]))):
        k.box((lo[0], Y, lo[1]), (hi[0], Y + 0.05, hi[1]), "~concrete", "b")


PANEL_W = 2.56


def fence(k, g, paint):
    """A panel of the fence: two posts' distance of plain upright bars. Origin: middle of its foot."""
    w, h = PANEL_W / 2, 1.5
    if k.lod == 2:
        for y in (0.1, h - 0.04):
            k.box((-w, y - 0.03, -0.02), (w, y + 0.03, 0.02), "duct-grey", "ew")
        k.box((-w - 0.03, 0, -0.03), (-w + 0.03, h, 0.03), "duct-grey", "b")
        return
    k.box((-w - 0.035, -0.1, -0.035), (-w + 0.035, h + 0.04, 0.035), "duct-grey", "b", k.pick(0.005, 0))
    for y in (0.12, h - 0.06):
        k.box((-w, y - 0.02, -0.014), (w, y + 0.02, 0.014), "duct-grey", "ewb" if y < 1 else "ew")
    n = k.pick(14, 8)
    for i in range(1, n):
        x = -w + PANEL_W * i / n
        s = k.pick(0.008, 0.011)
        k.box((x - s, 0.14, -s), (x + s, h - 0.08, s), "duct-grey", "tb")
    k.box((-w, -0.1, -0.1), (w, 0.04, 0.1), "~concrete", "bew")


def over_slot(v):
    return SLOT["v"][0] - PANEL_W / 2 < v < SLOT["v"][1] + PANEL_W / 2


def gate(k, g, paint):
    """The gate stands open."""
    x = YARD["u"][1]
    for z in (GATE - 2.6, GATE + 2.6):
        k.box((x - 0.16, Y - 0.1, z - 0.16), (x + 0.16, Y + 1.75, z + 0.16), "~concrete", "b", k.pick(0.012, 0, 0))
        k.box((x - 0.19, Y + 1.75, z - 0.19), (x + 0.19, Y + 1.81, z + 0.19), "concrete", "b", 0)
    # A leaf that was pushed aside along the fence.
    z0, z1, x = GATE + 2.9, GATE + 7.9, x - 0.3
    for y in (0.16, 1.44):
        k.box((x - 0.025, Y + y - 0.035, z0), (x + 0.025, Y + y + 0.035, z1), "duct-grey")
    n = k.pick(30, 12, 3)
    for i in range(n + 1):
        z = z0 + (z1 - z0) * i / n
        s = 0.03 if i in (0, n) else 0.009
        k.box((x - s, Y + 0.16, z - s), (x + s, Y + 1.44, z + s), "duct-grey", "tb")
    if k.lod == 0:
        k.box((x - 0.03, Y, GATE - 2.4), (x + 0.03, Y + 0.02, z1), "steel", "b")


def plant(k, g, paint):
    """Beside the building: a transformer on its plinth, and a tank of water."""
    x, z = -288.0, -3.0
    k.box((x - 1.9, Y, z - 2.6), (x + 1.9, Y + 0.18, z + 2.6), "~concrete", "b", k.pick(0.02, 0, 0))
    y = Y + 0.18
    k.box((x - 1.0, y + 0.08, z - 1.5), (x + 1.0, y + 1.95, z + 1.5), "duct-grey", "b", k.pick(0.025, 0, 0))
    k.box((x - 1.06, y + 1.95, z - 1.56), (x + 1.06, y + 2.03, z + 1.56), "duct-grey", "", k.pick(0.012, 0, 0))
    if k.lod < 2:
        k.box((x - 0.9, y, z - 1.4), (x + 0.9, y + 0.08, z + 1.4), "graphite", "tb")
        # Cooling ribs on both long sides.
        n = k.pick(16, 6)
        for s in (-1, 1):
            for i in range(n):
                q = z - 1.25 + 2.5 * i / (n - 1)
                k.box((x + s * 1.0 if s > 0 else x - 1.28, y + 0.35, q - 0.012), (x + 1.28 if s > 0 else x - 1.0, y + 1.6, q + 0.012), "duct-grey", "w" if s > 0 else "e")
    if k.lod == 0:
        for s in (-0.5, 0.5):
            k.box((x + s - 0.46, y + 0.16, z + 1.5), (x + s + 0.46, y + 1.85, z + 1.515), "duct-grey", "n")
            k.box((x + s * 0.2 - 0.02, y + 0.95, z + 1.515), (x + s * 0.2 + 0.02, y + 1.15, z + 1.55), "graphite", "n")
    with k.at(-289.2, Y, -13.2):
        n = k.pick(24, 12, 7)
        k.lathe([(1.15, 0), (1.15, 0.15), (1.05, 0.15), (1.05, 2.2), (0.95, 2.36), (0.25, 2.52), (0.25, 2.58), (0, 2.6)], "white-matte", n)
        if k.lod == 0:
            for q in (0.75, 1.45, 2.1):
                k.lathe([(1.05, q), (1.065, q + 0.02), (1.065, q + 0.05), (1.05, q + 0.07)], "white-matte", n)


def van(k, g, paint):
    """A small white van without any lettering. Origin: middle of it on the ground, its nose at +x."""
    low, body = 0.34, [(-2.05, 0.42), (-2.1, 0.8), (-2.02, 1.62), (-1.85, 1.84), (0.75, 1.86), (1.1, 1.74), (1.72, 1.12), (2.12, 0.98), (2.2, 0.74), (2.16, 0.42)]
    w = 0.83
    if k.lod == 2:
        k.box((-2.1, 0.3, -w), (1.1, 1.85, w), "white", "b")
        k.box((1.1, 0.3, -w), (2.15, 1.1, w), "white", "bw")
        return
    for s in (-1, 1):
        # Sides lean inwards above the belt line.
        pts = [(x, y, s * (w - max(0, y - 1.0) * 0.12)) for x, y in body]
        face = tuple(range(len(pts)))
        k.add(pts, [face[::-1] if s > 0 else face], "white")
        glass = [(0.45, 1.05), (1.45, 1.05), (1.02, 1.6), (0.45, 1.64)]
        q = [(x, y, s * (w - max(0, y - 1.0) * 0.12 + 0.006)) for x, y in glass]
        k.add(q, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "glass")
        if k.lod == 0:
            for x in (0.36, -1.0):
                k.box((x - 0.006, 0.5, s * w - 0.004), (x + 0.006, 1.0, s * w + 0.003), "grey", "tb")
            k.box((1.2, 1.02, s * (w + 0.02) - 0.07), (1.32, 1.2, s * (w + 0.02) + 0.07), "graphite")
    for (xa, ya), (xb, yb) in zip(body, body[1:]):
        za, zb = w - max(0, ya - 1.0) * 0.12, w - max(0, yb - 1.0) * 0.12
        key = "glass" if (xa, xb) == (1.1, 1.72) else "white"
        k.add([(xa, ya, za), (xb, yb, zb), (xb, yb, -zb), (xa, ya, -za)], [(0, 1, 2, 3)], key)
    k.box((-2.08, low - 0.06, -w + 0.04), (2.14, 0.44, w - 0.04), "graphite", "t")
    k.box((2.14, 0.4, -w + 0.06), (2.24, 0.62, w - 0.06), "grey", "w", k.pick(0.02, 0))
    if k.lod == 0:
        for s in (-1, 1):
            k.box((2.1, 0.72, s * 0.62 - 0.14), (2.17, 0.9, s * 0.62 + 0.14), "glass", "w")
            k.box((-2.13, 0.9, s * 0.7 - 0.06), (-2.06, 1.3, s * 0.7 + 0.06), "marking-red", "e")
    n = k.pick(18, 8)
    for x in (-1.35, 1.42):
        for s in (-1, 1):
            k.rod((x, 0.31, s * 0.64), (x, 0.31, s * 0.85), 0.31, "black", n, "pq")
            if k.lod == 0:
                k.rod((x, 0.31, s * 0.85), (x, 0.31, s * 0.862), 0.19, "aluminium", n, "pq")


def edge(k, g, paint):
    """A low edge of concrete at the foot of the dune, with a gap where the cable runs and for the path."""
    for v0, v1 in ((PATCH["v"][0] + 4, -2.4), (3.4, 8.6), (13.4, PATCH["v"][1] - 4)):
        n = max(2, math.ceil((v1 - v0) / k.pick(2.0, 6, 16)) + 1)
        v = np.linspace(v0, v1, n)
        u = -2 - (71.5 + 0.527 * v) / 0.85
        h = g.at(u, v)
        level = np.linspace(*np.polyval(np.polyfit(v, h, 1), v[[0, -1]]), n) + 0.3
        for i in range(n - 1):
            a, b = np.array([u[i], v[i]]), np.array([u[i + 1], v[i + 1]])
            c, length = (a + b) / 2, np.linalg.norm(b - a)
            turn = math.degrees(math.atan2(-(b - a)[1], (b - a)[0]))
            y = (level[i] + level[i + 1]) / 2
            with k.at(c[0], y, c[1], turn):
                q = length / 2 - 0.006
                k.box((-q, -1.0, -0.16), (q, 0, 0.16), "~concrete", "b", k.pick(0.02, 0, 0))


def drift(k, g, paint):
    """What the sea left on the beach: a few stones, pieces of wood."""
    r = random.Random(7)
    for i in range(k.pick(46, 24, 8)):
        d = r.choice((20, 22, 24, 34, 48, 58)) + r.uniform(-2, 2)
        v = r.uniform(-38, 38)
        if -3 < v < 5:
            continue
        u = -2 - (d + 0.527 * v) / 0.85
        s = r.choice((0.06, 0.08, 0.1, 0.14, 0.22))
        stone(k, r, (u, float(g.at(u, v)) + s * 0.15, v), s, r.choice(("stone", "stone", "stone-dark")))
    for d, v, length, thick, turn in ((22, -16, 2.6, 0.09, 24), (24, 15, 3.4, 0.12, -12), (21, 29, 1.5, 0.06, 70), (50, -27, 2.0, 0.08, -50)):
        u = -2 - (d + 0.527 * v) / 0.85
        a = math.radians(turn)
        n = k.pick(7, 4, 2)
        line = []
        for j in range(n):
            t_ = j / (n - 1) - 0.5
            x, z = u + math.cos(a) * t_ * length + 0.05 * math.sin(j * 1.7), v + math.sin(a) * t_ * length + 0.07 * math.sin(j * 1.1)
            line.append((x, float(g.at(x, z)) + thick * 0.55 + 0.05 * max(0, t_) * length, z))
        k.tube(line, thick, "wood", k.pick(8, 5, 3), "pq", thick * 0.55)
        if k.lod == 0:
            p = np.array(line[n // 2])
            k.tube([p, p + (0.15 * math.cos(a + 1), 0.16, 0.15 * math.sin(a + 1)), p + (0.5 * math.cos(a + 1), 0.28, 0.5 * math.sin(a + 1))], thick * 0.4, "wood", 5, "q", thick * 0.15)


def ball(level):
    """A ball of triangles: corners and faces."""
    g = (1 + 5**0.5) / 2
    v = [np.array(q, float) / math.hypot(1, g) for q in ((-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1))]
    faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(level):
        seen, out = {}, []

        def mid(a, b):
            key = (min(a, b), max(a, b))
            if key not in seen:
                seen[key] = len(v)
                v.append(unit(v[a] + v[b]))
            return seen[key]

        for a, b, c in faces:
            x, y, z = mid(a, b), mid(b, c), mid(c, a)
            out += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        faces = out
    return np.array(v), faces


def stone(k, r, at, size, finish):
    v, faces = ball(0)
    s = np.array([1, r.uniform(0.45, 0.7), r.uniform(0.7, 0.95)]) * size
    q = v * s * np.array([[r.uniform(0.82, 1.14)] for _ in v])
    with k.at(*at, r.uniform(0, 360)):
        k.add(q, faces, finish, v)


# ── What grows ────────────────────────────────────────────────────────────────
def crown(k, r, centre, radii, count, size, finishes, hang=0.0, inner=("leaf-dark", "leaf"), base=0.0, high=1.0, fine=True):
    """A ragged, shaded core and leaves before it. The normals lie between their own and that of the crown."""
    c, q = np.asarray(centre, float), np.asarray(radii, float)
    v, faces = ball(1 if k.lod == 0 and fine else 0)
    pts = c + v * q * np.array([[r.uniform(0.62, 1.04)] for _ in v])
    grow = lambda y: 0.5 + 0.5 * np.clip((y - base) / high, 0, 1)  # noqa: E731
    for face in faces:
        p = pts[list(face)]
        own = unit(np.cross(p[1] - p[0], p[2] - p[0]))
        tone = grow(p[:, 1]) * r.uniform(0.74, 0.94)
        k.add(p, [(0, 1, 2)], r.choice(inner), [unit(own + 0.9 * unit(m / q) + (0, 0.2, 0)) for m in v[list(face)]], tones=tone)
    for i in range(count):
        # Even over the ball, from the top down; fewest below.
        y = 1 - 1.75 * (i + 0.5) / count
        a = i * 2.39996 + r.uniform(-0.5, 0.5)
        m = np.array([math.cos(a) * math.sqrt(max(0, 1 - y * y)), y, math.sin(a) * math.sqrt(max(0, 1 - y * y))])
        p = c + m * q * r.uniform(0.84, 1.14)
        out = unit(m / q)
        lean = unit(out + np.array([r.uniform(-1, 1) for _ in range(3)]) * 0.6)
        s = size * r.uniform(0.6, 1.3)
        side = unit(np.cross(lean, (r.uniform(-0.6, 0.6), 1, r.uniform(-0.6, 0.6))))
        long = np.cross(side, lean)
        if hang:
            long = unit(long * (1 - hang) + np.array([0, 1.0, 0]) * hang)
        w = s * (0.42 if not hang else 0.17)
        leaf = [p + long * s * 0.62, p + side * w - long * s * 0.3, p - side * w - long * s * 0.42]
        if r.random() < 0.5:
            leaf = [2 * p - z for z in leaf]
        if np.cross(leaf[1] - leaf[0], leaf[2] - leaf[0]) @ out < 0:
            leaf = leaf[::-1]
        normal = unit(out * 0.8 + lean * 0.3 + (0, 0.3, 0))
        t_ = float(grow(p[1])) * r.uniform(0.88, 1.12)
        k.add(leaf, [(0, 1, 2)], r.choice(finishes), [normal] * 3, tones=np.clip([t_ * 1.04, t_ * 0.96, t_], 0, 1))


def tree_broad(k, g, paint):
    """A low tree of the coast with a wide crown, bent away from the sea. 1 = 5.6 m."""
    r = random.Random(3)
    high = 5.6
    greens = ("leaf", "leaf", "leaf-light", "leaf-dark")
    if k.lod < 2:
        k.tube([(0, -0.3, 0), (-0.15, 1.2, 0.05), (-0.5, 2.6, 0.1)], 0.13, "bark", k.pick(7, 4), "", 0.08)
        if k.lod == 0:
            for q in ((-1.6, 3.4, 0.9), (0.7, 3.4, -0.9), (-1.2, 3.7, -1.2)):
                k.tube([(-0.2, 1.5, 0.05), (q[0] * 0.5, 2.5, q[2] * 0.5), q], 0.065, "bark", 5, "", 0.03)
    masses = [((-0.5, 4.2, 0.0), (1.7, 1.25, 1.6)), ((-1.75, 3.5, 0.9), (1.25, 0.95, 1.2)), ((0.95, 3.35, -0.75), (1.25, 0.95, 1.2)), ((-1.3, 3.7, -1.35), (1.15, 0.9, 1.1)), ((0.5, 3.1, 1.25), (1.15, 0.85, 1.05))]
    for i, (c, q) in enumerate(masses if k.lod < 2 else [((-0.4, 3.6, 0), (2.3, 1.7, 2.2))]):
        crown(k, r, c, q, k.pick(46 if i == 0 else 34, 14, 0), k.pick(0.72, 1.4), greens, base=2.0, high=high - 2.0, fine=i < 2)


def tree_pine(k, g, paint):
    """A beach she-oak: a slender stem, long drooping twigs. 1 = 8.2 m."""
    r = random.Random(11)
    greens = ("needle", "needle", "leaf", "leaf-dark")
    if k.lod < 2:
        k.tube([(0, -0.3, 0), (-0.1, 3.0, 0.1), (-0.45, 7.6, 0.15)], 0.15, "bark", k.pick(7, 4), "", 0.03)
    masses = [((-0.15, 3.0, 0.5), (1.35, 1.0, 1.25)), ((0.5, 4.2, -0.5), (1.3, 1.15, 1.2)), ((-0.75, 5.1, 0.35), (1.15, 1.15, 1.1)), ((-0.15, 6.2, -0.1), (0.95, 1.1, 0.95)), ((-0.5, 7.3, 0.1), (0.6, 0.95, 0.6))]
    for i, (c, q) in enumerate(masses if k.lod < 2 else [((-0.2, 5.0, 0.1), (1.4, 3.2, 1.4))]):
        crown(k, r, c, q, k.pick(38, 14, 0), k.pick(1.25, 2.0), greens, 0.55, ("needle", "leaf-dark"), base=1.8, high=6.4, fine=i in (1, 2))


def shrub(k, g, paint):
    """A low bush with round, leathery leaves. 1 = 1.3 m high, 2.4 m wide."""
    r = random.Random(5)
    greens = ("leaf", "leaf-light", "leaf", "leaf-dark")
    for c, q in (((0.1, 0.42, 0), (0.85, 0.72, 0.8)), ((-0.7, 0.3, 0.35), (0.62, 0.5, 0.6)), ((0.6, 0.28, -0.5), (0.65, 0.5, 0.6)))[: k.pick(3, 3, 1)]:
        crown(k, r, c, q, k.pick(40 if c[1] > 0.4 else 24, 10, 0), k.pick(0.36, 0.7), greens, base=-0.1, high=1.2, fine=c[1] > 0.4)


def grass(seed, tufts, spread_, tall, finishes):
    """Several tufts of beach grass, one thing. The blades are somewhat wider than real ones."""

    def make(k, g, paint):
        r = random.Random(seed)
        for i in range(tufts):
            a, d = i * 2.4 + r.uniform(-0.5, 0.5), spread_ * math.sqrt((i + 0.4) / tufts)
            x, z = d * math.cos(a), d * math.sin(a)
            size = r.uniform(0.7, 1.15) * tall
            for j in range(k.pick(16, 7, 3)):
                b = r.uniform(0, 2 * math.pi)
                lean = r.uniform(0.12, 0.8)
                w = size * k.pick(0.026, 0.055, 0.13)
                out = np.array([math.cos(b), 0, math.sin(b)])
                side = np.array([-math.sin(b), 0, math.cos(b)]) * w
                p0 = np.array([x, -0.06, z]) + out * r.uniform(0.01, 0.06)
                p1 = p0 + out * size * 0.28 * lean + np.array([0, size * 0.6, 0])
                p2 = p0 + out * size * 0.95 * lean + np.array([0, size * (1.0 - 0.28 * lean), 0])
                key, t_ = r.choice(finishes), r.uniform(0.86, 1.04)
                # Every fifth blade bends over; the others are straight and cost less.
                bent = k.lod == 0 and j % 5 == 0
                pts = [p0 - side, p0 + side, p1 + side * 0.8, p1 - side * 0.8, p2] if bent else [p0 - side, p0 + side, p2]
                tones = np.array([0.62, 0.62, 0.88, 0.88, 1.0] if bent else [0.62, 0.62, 1.0]) * t_
                n = [unit(out * 0.25 + (0, 1, 0))] * len(pts)
                faces = [(0, 1, 2, 3), (3, 2, 4)] if bent else [(0, 1, 2)]
                for side_ in (faces, [q[::-1] for q in faces]):
                    k.add(pts, side_, key, n, tones=tones)

    return make


# ── Inside the hall ───────────────────────────────────────────────────────────
FLOOR = HALL["floor"]
ROWS = (ROW, -2.7, -6.3)
PIT = (TERMINATION - 0.42, ROW - 0.42, TERMINATION + 0.42, ROW + 0.06)
LADDER = FLOOR + 2.72


def hall(k, g, paint):
    """The floor of the hall with its opening, lamps left out because they hang on the roof."""
    (a, b), (n, s) = HALL["u"], HALL["v"]
    holes = [PIT] if k.lod < 2 else []
    k.floor(a, n + THICK, b - THICK, s - THICK, FLOOR, "tile-grey", k.pick(0.9, 3, None), holes)
    if k.lod == 2:
        return
    u0, v0, u1, v1 = PIT
    for x, z, turn, w in (((u0 + u1) / 2, v0, 0, u1 - u0), (u0, (v0 + v1) / 2, 90, v1 - v0), (u1, (v0 + v1) / 2, 270, v1 - v0), ((u0 + u1) / 2, v1, 180, u1 - u0)):
        with k.at(x, 0, z, turn):
            k.wall(-w / 2, FLOOR - 1.5, w / 2, FLOOR, "~dark")
    if k.lod:
        return
    for x0, z0, x1, z1 in ((u0 - 0.05, v0 - 0.05, u1 + 0.05, v0), (u0 - 0.05, v1, u1 + 0.05, v1 + 0.05), (u0 - 0.05, v0, u0, v1), (u1, v0, u1 + 0.05, v1)):
        k.box((x0, FLOOR, z0), (x1, FLOOR + 0.012, z1), "galvanised", "b")
    # Joints of the floor, a base along the walls, switch boxes.
    for x in np.arange(a + 1.2, b - THICK, 1.2):
        for z0, z1 in ((n + THICK, PIT[1]), (PIT[3], s - THICK)) if PIT[0] < x < PIT[2] else ((n + THICK, s - THICK),):
            k.box((x - 0.003, FLOOR, z0), (x + 0.003, FLOOR + 0.0015, z1), "grey", "bnsew")
    for z in np.arange(s - THICK - 1.2, n + THICK, -1.2):
        k.box((a, FLOOR, z - 0.003), (PIT[0] if PIT[1] < z < PIT[3] else b - THICK, FLOOR + 0.0015, z + 0.003), "grey", "bnsew")
    k.box((a, FLOOR, n + THICK), (b - THICK, FLOOR + 0.1, n + THICK + 0.015), "grey", "bn")
    k.box((b - THICK - 0.015, FLOOR, n + THICK), (b - THICK, FLOOR + 0.1, s - THICK), "grey", "be")
    for z in (3.4, 2.5):
        k.box((b - THICK - 0.18, FLOOR + 1.1, z - 0.3), (b - THICK, FLOOR + 1.9, z + 0.3), "white-matte", "e", 0.008)


def stands(k, x0, x1, v, rungs):
    """A cable ladder over a row, on short stands from the tops of the racks."""
    ladder(k, (x0, LADDER, v), (x1, LADDER, v), 0.36, rungs * k.pick(1, 1, 1))
    if k.lod == 2:
        return
    n = max(2, round((x1 - x0) / 2.4) + 1)
    for i in range(n):
        x = x0 + 0.3 + (x1 - x0 - 0.6) * i / (n - 1)
        k.box((x - 0.02, LADDER - 0.07, v - 0.22), (x + 0.02, LADDER - 0.03, v + 0.22), "galvanised")
        for s in (-0.2, 0.2):
            k.box((x - 0.014, FLOOR + 2.18, v + s - 0.014), (x + 0.014, LADDER - 0.07, v + s + 0.014), "galvanised", "tb")


def ladders(k, g, paint):
    """The ladders over the rows, what lies on them, and the fiber of the story."""
    a, b = HALL["u"][0] + 1.0, HALL["u"][1] - 1.0
    z = ROW - 0.2
    stands(k, a, b, z, 0.3)
    for v in ROWS[1:]:
        stands(k, a, b, v - 0.25, 0.45)
    for x in (a + 0.2, b - 0.2):
        ladder(k, (x, LADDER + 0.1, z + 0.2), (x, LADDER + 0.1, ROWS[2] - 0.5), 0.36, 0.45)
    if k.lod < 2:
        r = random.Random(9)
        for v, keys in ((z, ("cable-black", "cable-grey", "cable-grey", "fiber-yellow")), (ROWS[1] - 0.25, ("cable-black", "cable-black", "cable-grey")), (ROWS[2] - 0.25, ("cable-black", "cable-black", "cable-black", "cable-black"))):
            for i, key in enumerate(keys):
                c = v - 0.13 + 0.062 * i
                q = (0.017, 0.013, 0.014, 0.011)[i]
                n = k.pick(8, 3)
                k.tube([(a + (b - a) * j / n, LADDER + q - 0.005, c + r.uniform(-0.008, 0.008)) for j in range(n + 1)], q, key, k.pick(6, 3), "")
    line = course(g)["fiber"]
    k.tube(line[:: k.pick(1, 2, 4)], k.pick(0.0035, 0.005, 0.008), "fiber-yellow", k.pick(6, 3, 3), "")


def termination(k, g, paint):
    """The open frame in which the cable from the sea ends: clamp, stripped layers, splice tray."""
    t_, v, w = TERMINATION, ROW, 0.6
    c = course(g)["land"]
    rise = [q for q in c if q[0] < HALL["u"][1] - 0.2]
    stop = FLOOR + 0.52
    p = np.array(rise)
    low = p[p[:, 1] < stop]
    x, z = t_ + 0.02, ROW - 0.1
    rope(k, np.vstack([(x, stop, z), low[:: k.pick(1, 2, 4)]]), 0.0155, k.pick(12, 6))
    for s in (-1, 1):
        k.box((t_ + s * w - 0.03, FLOOR, v - 0.5), (t_ + s * w + 0.03, FLOOR + 2.2, v - 0.02), "white-matte", "b", k.pick(0.006, 0, 0))
    k.box((t_ - w, FLOOR + 2.14, v - 0.5), (t_ + w, FLOOR + 2.2, v - 0.02), "white-matte", "ew")
    k.quad((t_ - w, FLOOR + 0.16, v - 0.3), (t_ + w, FLOOR + 0.16, v - 0.3), (t_ + w, FLOOR + 2.14, v - 0.3), (t_ - w, FLOOR + 2.14, v - 0.3), "grey")
    if k.lod == 2:
        k.box((t_ - 0.34, FLOOR + 1.24, v - 0.3), (t_ + 0.3, FLOOR + 1.7, v - 0.06), "grey", "n")
        return
    n = k.pick(16, 8)
    y = FLOOR
    # A bar across the frame carries the clamp; the armor is bent outwards between two rings.
    k.box((t_ - w, y + 0.5, z - 0.09), (t_ + w, y + 0.56, z - 0.03), "galvanised", "ew")
    for a, b, r in ((0.5, 0.53, 0.07), (0.56, 0.585, 0.07)):
        k.rod((x, y + a, z), (x, y + b, z), r, "stainless", n, "pq")
    if k.lod == 0:
        for i in range(14):
            a = 2 * math.pi * i / 14
            m, q = math.cos(a), math.sin(a)
            k.tube([(x + 0.013 * m, y + 0.5, z + 0.013 * q), (x + 0.016 * m, y + 0.535, z + 0.016 * q), (x + 0.075 * m, y + 0.545, z + 0.075 * q), (x + 0.082 * m, y + 0.5, z + 0.082 * q)], 0.0023, "steel", 4, "q")
        for i in range(6):
            a = 2 * math.pi * (i + 0.5) / 6
            k.rod((x + 0.055 * math.cos(a), y + 0.585, z + 0.055 * math.sin(a)), (x + 0.055 * math.cos(a), y + 0.6, z + 0.055 * math.sin(a)), 0.008, "steel", 6, "q")
    # The core goes on alone and is cut back in steps, as in the package `subsea`.
    for a, b, r, key in ((0.585, 0.98, 0.0085, "core"), (0.98, 1.06, 0.0039, "copper"), (1.06, 1.13, 0.0034, "steel"), (1.13, 1.27, 0.0016, "stainless")):
        k.rod((x, y + a, z), (x, y + b, z), max(r, k.pick(0, 0.004)), key, k.pick(10, 5), "q")
    k.box((x - 0.05, y + 0.76, z - 0.2), (x + 0.05, y + 0.8, z + 0.014), "graphite", "n")
    # The tray in which the fibers are joined: an open flat box, the loops in it.
    x0, x1, y0, y1, q = t_ - 0.34, t_ + 0.3, y + 1.24, y + 1.7, v - 0.14
    k.box((x0, y0, v - 0.3), (x1, y1, q - 0.05), "white-matte", "n")
    b = 0.014
    for lo, hi in (((x0, y0), (x1, y0 + b)), ((x0, y1 - b), (x1, y1)), ((x0, y0), (x0 + b, y1)), ((x1 - b, y0), (x1, y1))):
        k.box((lo[0], lo[1], q - 0.05), (hi[0], hi[1], q), "white", "n")
    if k.lod == 0:
        cx, cy, f_ = (x0 + x1) / 2, (y0 + y1) / 2, q - 0.044
        for i in range(7):
            rx, ry = 0.235 - 0.009 * i, 0.15 - 0.007 * i
            ring_ = [(cx + rx * math.copysign(abs(math.cos(a)) ** 0.75, math.cos(a)), cy + ry * math.copysign(abs(math.sin(a)) ** 0.75, math.sin(a)), f_ + 0.002 * (i % 3)) for a in np.linspace(0, 2 * math.pi, 29)]
            k.tube(ring_, 0.0011, ("fiber-yellow", "fiber-white", "connector-green", "fiber-yellow", "fiber-white", "tape", "fiber-yellow")[i], 3, "")
        for i in range(12):
            k.box((cx - 0.075 + 0.0125 * i, cy - 0.03, q - 0.05), (cx - 0.068 + 0.0125 * i, cy + 0.03, q - 0.036), "white-matte", "n")
        k.tube([(x, y + 1.25, z), (x + 0.01, y0 + 0.06, f_ + 0.01), (cx + 0.2, cy - 0.08, f_ + 0.006)], 0.0016, "fiber-white", 4, "")
    # Plain closed units above and below.
    for lo, hi, key in ((1.78, 1.95, "graphite"), (1.97, 2.1, "grey"), (0.2, 0.42, "grey")):
        if lo > 1:
            k.box((t_ - 0.5, y + lo, v - 0.3), (t_ + 0.5, y + hi, v - 0.06), key, "n", k.pick(0.004, 0))
            if k.lod == 0:
                for i in range(9):
                    k.box((t_ - 0.42 + 0.085 * i, y + lo + 0.03, v - 0.06), (t_ - 0.37 + 0.085 * i, y + hi - 0.05, v - 0.056), "black" if key == "grey" else "steel", "n")
                k.box((t_ + 0.42, y + lo + 0.04, v - 0.06), (t_ + 0.432, y + lo + 0.052, v - 0.057), "lamp-green", "n")


def rack_line(k, g, paint):
    """Line equipment: where light for the cable is made and received. Generic. Origin: foot of its front."""
    cabinet(k, 0.6, 0.6)
    if k.lod == 2:
        k.quad((-0.24, 0.3, 0), (0.24, 0.3, 0), (0.24, 1.9, 0), (-0.24, 1.9, 0), "graphite")
        return
    r = random.Random(12)
    for y, h, n in ((0.24, 0.5, 14), (0.86, 0.5, 14), (1.46, 0.5, 14)):
        k.box((-0.2413, y, -0.28), (0.2413, y + h, 0.0), "graphite", "nb")
        for i in range(n):
            x = -0.232 + 0.464 * (i + 0.5) / n
            w = 0.464 / n / 2 - 0.0012
            tone = "white-matte" if i not in (6, 7) else "grey"
            k.box((x - w, y + 0.03, 0.0), (x + w, y + h - 0.03, 0.012), tone, "n")
            if k.lod:
                continue
            for s in (0.04, h - 0.075):
                k.box((x - w * 0.6, y + s, 0.012), (x + w * 0.6, y + s + 0.028, 0.02), "graphite", "n")
            for j in range(3):
                q = y + 0.13 + 0.07 * j
                k.box((x - 0.0055, q, 0.012), (x + 0.0055, q + 0.022, 0.0185), "black" if (i + j) % 3 else "connector-green", "n")
            k.quad((x - 0.003, y + h - 0.1, 0.0126), (x + 0.003, y + h - 0.1, 0.0126), (x + 0.003, y + h - 0.094, 0.0126), (x - 0.003, y + h - 0.094, 0.0126), "lamp-green")
            if i % 2 == 0 and i not in (6, 8):
                o = r.uniform(-0.006, 0.006)
                k.tube([(x, y + 0.14, 0.018), (x + o, y + 0.12, 0.05), (x + o, y - 0.03, 0.05), (x * 0.4 + 0.16, y - 0.05, 0.035)], 0.0017, "fiber-yellow", 3, "")
        k.box((-0.26, y - 0.07, -0.02), (0.26, y - 0.045, 0.07), "white-matte", "n")
    if k.lod == 0:
        k.tube([(0.275, 0.2, 0.02), (0.275, 1.4, 0.02), (0.272, 2.1, 0.02), (0.272, 2.62, -0.03)], 0.011, "fiber-yellow", 6, "")


def rack_power(k, g, paint):
    """A plain closed cabinet of the power supply. Origin: foot of its front."""
    w, d, h = 0.8, 0.7, 2.1
    k.box((-w / 2 + 0.003, 0.08, -d), (w / 2 - 0.003, h, -0.02), "duct-grey", "b", k.pick(0.008, 0, 0))
    if k.lod == 2:
        return
    k.box((-w / 2 + 0.03, 0, -d + 0.03), (w / 2 - 0.03, 0.08, -0.05), "graphite", "tb")
    k.box((-w / 2 + 0.012, 0.1, -0.02), (w / 2 - 0.012, h - 0.02, 0), "duct-grey", "n", k.pick(0.005, 0))
    if k.lod == 0:
        k.box((w / 2 - 0.1, 0.95, 0), (w / 2 - 0.07, 1.17, 0.022), "graphite", "n")
        for a, b in ((0.22, 0.42), (1.72, 1.92)):
            for i in range(6):
                y = a + (b - a) * i / 6
                k.box((-0.26, y, 0), (0.2, y + 0.016, 0.005), "grey", "n")


def plain(make):
    return lambda k, g, paint: make(k)


# ── Places ────────────────────────────────────────────────────────────────────
def spots(g):
    """Where the things stand that are drawn more than once: x, y, z, turn and, for plants, size."""
    out = {}

    def put(name, u, y, v, turn=0.0, size=None):
        out.setdefault(name, []).append(world(u, y, v) + [round(TURN + turn, 1)] + ([] if size is None else [round(size, 2)]))

    (u0, u1), (v0, v1) = YARD["u"], YARD["v"]
    for v, turn in ((v0, 0), (v1, 0)):
        for i in range(28):
            put("fence", u0 + (i + 0.5) * (u1 - u0) / 28, Y, v, turn)
    for u in (u0, u1):
        for i in range(17):
            v = v0 + (i + 0.5) * (v1 - v0) / 17
            if u == u1 and (abs(v - GATE) < 2.6 + 0.7 or over_slot(v)):
                continue
            put("fence", u, Y, v, 90)
    put("van", -238.2, Y, -17.7, 90)
    put("van", -232.9, Y, -17.9, 90)
    for u in (-262.2, -260.6, -259.0, -251.0, -249.4):
        put("condenser", u, Y + 0.28, HALL["v"][0] - 0.06, 180)
        if u < -258:
            put("condenser", u, Y + 1.3, HALL["v"][0] - 0.06, 180)
    r = random.Random(2)
    us = [LINE + 0.6 * i for i in range(-17, 16)]
    for i, u in enumerate(us):
        if u < HALL["u"][0] + 0.6 or u > HALL["u"][1] - THICK - 1.2 or abs(u - TERMINATION) < 0.88:
            continue
        name = "rack-line" if abs(u - LINE) < 0.01 else "rack-closed" if u > TERMINATION or i % 4 == 1 else "rack-open"
        put(name, u, FLOOR, ROW)
    for i in range(26):
        u = HALL["u"][0] + 1.0 + 0.6 * i
        if u < HALL["u"][1] - 1.4:
            put(r.choice(("rack-closed", "rack-closed", "rack-open")), u, FLOOR, ROWS[1])
    for i in range(19):
        u = HALL["u"][0] + 1.1 + 0.8 * i
        if u < HALL["u"][1] - 1.4:
            put("rack-power", u, FLOOR, ROWS[2])
    # Plants: positions drawn by lot, refused where something stands or the camera looks in.
    r = np.random.default_rng(5)
    taken = []

    def free(u, v, room, keep):
        q = shapely.Point(u, v)
        if keep.contains(q) or min([math.hypot(u - a, v - b) - c for a, b, c in taken] or [9]) < room:
            return False
        taken.append((u, v, room))
        return True

    paint = Paint(g)
    sight = BOX(-200, -5.5, -60, 21)
    low = shapely.unary_union([SLOTS.buffer(1.2), PATHS.buffer(0.9), LANES.buffer(1.0), GATES.buffer(0.8), YARDS.buffer(0.6)])
    trees = shapely.unary_union([low, sight, LANES.buffer(2.5), YARDS.buffer(3)])
    for _ in range(4000):
        u, v = r.uniform(-196, -118), r.uniform(-44, 44)
        d = float(inland(u, v))
        if 98 < d < 150 and len(out.get("tree-pine", [])) + len(out.get("tree-broad", [])) < 39 and free(u, v, 2.9, trees):
            seaward = d < 116
            name = "tree-pine" if r.uniform() < (0.35 if seaward else 0.55) else "tree-broad"
            put(name, u, float(g.at(u, v)) - 0.1, v, r.uniform(-40, 40) + (180 if r.uniform() < 0.3 else 0), r.uniform(0.75, 0.95) if seaward else r.uniform(1.05, 1.35))
    for u, v, s in ((-290.5, 16.5, 0.85), (-223.6, 17.6, 0.8), (-223.8, -6.0, 0.72)):
        put("tree-broad", u, Y, v, r.uniform(0, 360), s)
        taken.append((u, v, 1.2))
    for _ in range(5000):
        u, v = r.uniform(-184, -82), r.uniform(-44, 44)
        d = float(inland(u, v))
        if 88 < d < 152 and len(out.get("shrub", [])) < 58 and free(u, v, 1.1, low) and not (sight.contains(shapely.Point(u, v)) and r.uniform() < 0.7):
            put("shrub", u, float(g.at(u, v)) - 0.12, v, r.uniform(0, 360), r.uniform(0.6, 1.15))
    # A hedge in the beds of the yard.
    for u in np.arange(u0 + 2.2, u1 - 4, 2.3):
        put("shrub", u, Y + 0.02, 20.65, r.uniform(0, 360), r.uniform(0.5, 0.62))
    for v in (6.0, 7.8, 9.6, 11.4, 13.2, -3.4, -8.6):
        put("shrub", u1 - 1.35, Y + 0.02, v, r.uniform(0, 360), r.uniform(0.5, 0.6))
    grown = []
    for _ in range(9000):
        u, v = r.uniform(-216, -72), r.uniform(-45, 45)
        d = float(inland(u, v))
        share = float(paint.green(np.array([u]), np.array([v]))[0]) * math.exp(-(((d - 88) / 17) ** 2)) + 0.12 * (64 < d < 74)
        share = max(share, 0.3 * math.exp(-((v / 9) ** 2)) * (d > 95)) * (1.0 if abs(v) < 14 else 0.55)
        if len(grown) < 150 and r.uniform() < share and free(u, v, 0.55, low):
            grown.append((d, u, v))
    for d, u, v in sorted(grown, key=lambda q: abs(q[2])):
        put("grass-a" if (u * 7.3) % 1 < 0.6 else "grass-b", u, float(g.at(u, v)), v, r.uniform(0, 360), r.uniform(0.9, 1.5))
    return out


# ── Together ──────────────────────────────────────────────────────────────────
LAND = [
    ("in-cable-yard", HALL["u"][1] - 0.3, -221.0), ("in-cable-lane", -221.0, -190.0), ("in-cable-wood-1", -190.0, -166.0),
    ("in-cable-wood-2", -166.0, -142.0), ("in-cable-dune-1", -142.0, -112.0), ("in-cable-dune-2", -112.0, HOLE["u"][0] - 0.2),
]  # fmt: skip
PARTS = {
    # name: how it is made, reach of the shade, its strength, seen only when open
    "station": (station, 1.4, 0.72, False),
    "cut-roof": (cut_roof, 1.2, 0.72, False),
    "cut-wall": (cut_wall, 1.2, 0.72, False),
    "yard": (yard, 0.4, 0.6, False),
    "fence": (fence, 0.25, 0.5, False),
    "gate": (gate, 0.4, 0.6, False),
    "plant": (plant, 0.7, 0.72, False),
    "van": (van, 0.6, 0.72, False),
    "condenser": (plain(condenser), 0.4, 0.7, False),
    "edge": (edge, 0.4, 0.6, False),
    "drift": (drift, 0.2, 0.6, False),
    "ground-yard": (ground_part(PATCH["u"][0] - OVERLAP, -184.0), 1.8, 0.75, False),
    "ground-dune": (ground_part(-184.0, -84.0), 1.2, 0.6, False),
    "ground-beach": (ground_part(-84.0, PATCH["u"][1]), 0.8, 0.6, False),
    "lane-north": (lane_strip("lane-north"), 0.5, 0.0, False),
    "lane-south": (lane_strip("lane-south"), 0.5, 0.0, False),
    "seafloor": (seafloor, 0.5, 0.0, False),
    **{name: (cut_part(name), 1.0, 0.6, False) for name in PIECES},
    "cut-cover": (cut_cover, 0.2, 0.6, True),
    "in-trench-yard": (trench_part("cut-yard", "cut-lane"), 0.7, 0.62, True),
    "in-trench-dune": (trench_part("cut-wood", "cut-dune"), 0.7, 0.62, True),
    "in-trench-beach": (trench_part("cut-beach", "cut-sand"), 0.7, 0.62, True),
    "in-ducts-yard": (ducts_part(HALL["u"][1] - 0.3, -190.0), 0.12, 0.65, True),
    "in-ducts-wood": (ducts_part(-190.0, -142.0), 0.12, 0.65, True),
    "in-ducts-dune": (ducts_part(-142.0, HOLE["u"][0] - 0.15), 0.12, 0.65, True),
    "in-manhole": (manhole, 0.6, 0.72, True),
    # Short pieces: packing rounds positions to 1/16384 of the length of a part.
    **{name: (cable_part("land", a, b, 0.0155, 2.5), 0.06, 0.5, True) for name, a, b in LAND},
    "in-cable-hole": (cable_hole, 0.08, 0.55, True),
    "in-cable-beach": (cable_beach, 0.12, 0.6, True),
    "cable-sea-1": (cable_part("armored", 56.0, 92.0, 0.023, 1.5), 0.06, 0.4, False),
    "cable-sea-2": (cable_part("armored", 92.0, MODELLED, 0.023, 1.5), 0.06, 0.4, False),
    "in-hall": (hall, 1.2, 0.7, True),
    "in-ladders": (ladders, 0.2, 0.65, True),
    "in-termination": (termination, 0.12, 0.7, True),
    "rack-line": (rack_line, 0.12, 0.7, True),
    "rack-open": (plain(rack_open), 0.12, 0.75, True),
    "rack-closed": (plain(rack_closed), 0.3, 0.7, True),
    "rack-power": (rack_power, 0.3, 0.7, True),
    "tree-broad": (tree_broad, None, 0, False),
    "tree-pine": (tree_pine, None, 0, False),
    "shrub": (shrub, None, 0, False),
    "grass-a": (grass(1, 4, 0.62, 0.62, ("leaf-dry", "leaf-light", "leaf-dry", "leaf")), None, 0, False),
    "grass-b": (grass(2, 3, 0.42, 0.82, ("leaf-dry", "leaf-dry", "leaf-light")), None, 0, False),
}


def main(g):
    places = spots(g)
    write_layout(g, places)
    f.reset()
    palette = Swatches("landing", {**{k: t.FINISHES[k] for k in SWATCHES}, **OWN})
    palette.material.use_backface_culling = True
    tiled = textures()
    paint = Paint(g)
    scene = bpy.context.scene
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    bake = "--plain" not in sys.argv
    made, tints = {}, {}
    copies = {0: [], 1: [], 2: []}
    for name, (make, *_) in PARTS.items():
        if only and not any(name.startswith(o) for o in only):
            continue
        for lod, suffix in enumerate(LEVELS):
            k = K(lod, placed=name in places)
            make(k, g, paint)
            if not k.faces:
                continue
            ob, tint = k.build(name + suffix, palette, tiled)
            made[name, lod], tints[name, lod] = ob, tint
            for i, (x, y, z, turn, *size) in enumerate(places.get(name, ())):
                o = ob
                if i:
                    if PARTS[name][1] is None and i > 1:
                        continue
                    o = bpy.data.objects.new(f"{ob.name}.{i}", ob.data)
                    scene.collection.objects.link(o)
                    copies[lod].append((name, o))
                s = size[0] if size else 1
                o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(s, 4)
    grown = {n for n, p in PARTS.items() if p[1] is None}
    for lod in range(3):
        mine = [(n, o) for (n, i), o in made.items() if i == lod]
        for inside in (False, True):
            for o in scene.objects:
                o.hide_render = True
            for n, o in mine + copies[lod]:
                # Leaves would speckle the ground; the opened parts do not shade what lies on top.
                o.hide_render = n in grown or (inside and n.startswith("cut-") and n != "cut-cover") or (not inside and (n.startswith(("in-", "rack-")) or n == "cut-cover"))
            groups = sorted({PARTS[n][1:3] for n, _ in mine if PARTS[n][3] == inside and PARTS[n][1] and PARTS[n][2]})
            for reach, strength in groups if bake else ():
                group = [o for n, o in mine if PARTS[n][1:] == (reach, strength, inside)]
                t.shade(group, reach, strength, (64, 32, 24)[lod])
                for o in group:
                    even(o, strength, reach * 0.5, 14)
    for group in copies.values():
        for _, o in group:
            bpy.data.objects.remove(o)
    total = {lod: [0, 0] for lod in range(3)}
    for (name, lod), ob in made.items():
        me = ob.data
        layer = me.color_attributes.get("shade") or me.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        me.color_attributes.active_color = layer
        me.color_attributes.render_color_index = me.color_attributes.find("shade")
        n = len(layer.data)
        c = np.ones(n * 4, np.float32)
        if bake and PARTS[name][1] and PARTS[name][2]:
            layer.data.foreach_get("color", c)
        c = c.reshape(-1, 4)
        c[:, :3] *= tints[name, lod]
        c[:, 3] = 1
        layer.data.foreach_set("color", np.clip(c, 0, 1).ravel())
        ob.matrix_world = Matrix()
        count = sum(len(p.vertices) - 2 for p in me.polygons)
        total[lod][0] += count
        total[lod][1] += count * len(places.get(name, (1,)))
        if lod == 0:
            print(f"  {name}: {count} x {len(places.get(name, (1,)))}")
    t.export("landing", list(made.values()))
    for lod, (own, drawn) in total.items():
        print(f"landing{LEVELS[lod]}: {drawn} triangles drawn, {own} stored")


if __name__ == "__main__":
    ground = Ground()
    if "--layout" in sys.argv:
        write_layout(ground, spots(ground))
    else:
        main(ground)
