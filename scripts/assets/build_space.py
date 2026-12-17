"""Satellites and ground stations of "Beyond the reach of cables": .work/assets/space.glb.

Run:  .work/with-blender.sh .venv/bin/python scripts/assets/build_space.py           (model)
      .venv/bin/python scripts/assets/build_space.py --layout                        (layout only)

Nothing here is a real spacecraft or a real site. Sizes come from data/raw/remote/satellites.json,
key `model`; what was compared with which photograph is in research/part-06/modelling-space.md.

Axes are those of the engine, in metres. Satellites: x forward, y up (away from the Earth),
z to the right, origin in the middle of the body. Ground: x east, y up, z south. The viewer
drops the transforms of nodes, so whatever turns is modelled around its own pivot and
src/lib/remote/layout/space.json says where that pivot sits.
"""

import json
import pathlib
import sys

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/remote/layout/space.json"

# ── Measures that others build against ─────────────────────────────────────────
BODY = (2.6, 5.2, 3.0)
TOWER = (1.6, 1.8, 2.2)
YOKE, PANEL, PANELS = 2.5, (2.6, 4.0, 0.04), 4
FOCUS, DISH_R = 2.6, 1.3
FEED = (0.96, -3.5, 0.95)  # east, south; the others are mirrored
REACH = (3.25, 1.5)  # middle of a reflector seen along the beam: |x|, |z|

# The low satellite follows research/part-07/modelling-spacecraft.md, so that Parts 06 and 07 show the same machine.
LOW = (2.7, 0.10, 4.1)  # x along the wings, z towards the thruster
LOW_WING = (12.8, 4.1, 3.35)  # length, width, free space between body and wing
LOW_PIVOT = (1.41, 0.50)  # axis of a wing: |x| of its drive, height above the middle of the body

# Low satellite. Places as (x, z), heights above its Earth side, from the modelling sheet of Part 07.
LOW_DISHES = ((2.51, 1.80), (-2.67, 1.62), (-2.51, -1.94))
LOW_ARMS = ((1.80, 1.50), (-1.98, 1.36), (-1.84, -1.50))  # where the arms of the dishes leave the plates
LOW_FIELDS = ((-0.66, 1.36, 1.32), (0.66, 1.36, 1.32), (-0.66, 0.065, 1.23), (0.66, 0.065, 1.23), (-0.66, -1.305, 1.43))  # x, z, length
LOW_HEADS = ((-0.90, 2.22), (0.90, 2.22), (-0.90, -2.25))  # optical terminals
LOW_PLATES = (
    (0.15, ((-1.37, 0.41), (-2.00, 0.41), (-2.25, 1.10), (-1.77, 1.46), (-1.57, 1.51), (-1.37, 1.06))),
    (0.14, ((-1.38, -0.85), (-1.88, -0.85), (-1.88, -1.73), (-1.38, -1.73))),
    (0.08, ((1.37, 1.70), (1.87, 1.70), (1.87, 0.84), (1.37, 0.84))),
    (0.10, ((1.37, -1.00), (2.05, -1.00), (2.05, -1.80), (1.90, -1.95), (1.37, -1.98))),
)

AXIS = 5.5  # height of the elevation axis of the large antenna
BIG_R, BIG_F, VERTEX = 5.5, 4.0, 1.35  # radius, focal length, distance of the vertex from the elevation axis
SUB_R, PHASE = 0.65, 1.6  # subreflector, height of the feed's mouth above the vertex
POINT = {"azimuth": 223.7, "elevation": 34.6}
SITE = (60.0, 50.0)
YARD = (20.0, 20.0)
DOMES = [(x, z) for z in (1.4, 6.2) for x in (-7.2, -2.4, 2.4, 7.2)]
DOME = (2.2, 2.86)  # diameter, height of the cover


def bowl(x, z, side, half):
    """Height of the reflector surface of the high satellite; side ±1 east/west, half ±1 south/north."""
    return FEED[1] + FOCUS - ((x - side * FEED[0]) ** 2 + (z - half * FEED[2]) ** 2) / (4 * FOCUS)


def turned(p, azimuth, elevation):
    """A point of the tipping part of the large antenna in the axes of the site."""
    a, e = np.radians(90 - azimuth), np.radians(elevation)
    x, y, z = p
    x, y = x * np.cos(e) - y * np.sin(e), x * np.sin(e) + y * np.cos(e)
    return [x * np.cos(a) + z * np.sin(a), y + AXIS, -x * np.sin(a) + z * np.cos(a)]


def layout():
    r = lambda v, n=3: [round(float(c), n) for c in v]  # noqa: E731
    names = {(1, 1): "east-south", (1, -1): "east-north", (-1, 1): "west-south", (-1, -1): "west-north"}
    reflectors = [
        {
            "name": name,
            "reflector": r((s * REACH[0], bowl(s * REACH[0], h * REACH[1], s, h), h * REACH[1])),
            "feed": r((s * FEED[0], FEED[1], h * FEED[2])),
        }
        for (s, h), name in names.items()
    ]
    beam = [VERTEX + BIG_F * 0.9, 3.1, 0]
    return {
        "about": "Satellites and ground stations, invented. Written by scripts/assets/build_space.py --layout; do not edit by hand.",
        "file": "space-1k.glb",
        "rules": [
            "Metres. The geometry of every object named with a pivot is modelled around that pivot: place it at `pivot` and turn it about `axis`. Objects without a pivot are in the axes of their thing.",
            "Versions with less detail: `-mid` and `-low` behind the same name, same pivots.",
            "Angles in radians unless the name ends in Deg. Positive turns are right-handed about the axis, as in three.js.",
        ],
        "geostationary": {
            "frame": "x forward (east), y up (away from the Earth), z right (south); origin in the middle of the body",
            "objects": {
                "geo-body": {"holds": "body, radiators, feed tower, feeds, nozzle, thrusters, sensors"},
                "geo-reflectors": {"holds": "four reflectors with their arms"},
                "geo-wing-south": {"pivot": [0, 0, BODY[2] / 2], "axis": [0, 0, 1], "cellsFace": [0, 1, 0]},
                "geo-wing-north": {"pivot": [0, 0, -BODY[2] / 2], "axis": [0, 0, 1], "cellsFace": [0, 1, 0]},
            },
            "wingTurn": "rotation.z = a on both wings makes the cells face (-sin a, cos a, 0). Both always have the same angle: a = atan2(-sun.x, sun.y).",
            "body": list(BODY),
            "size": [9.1, 8.2, 40.0],
            "radius": 20.3,
            "earthSide": [0, -1, 0],
            "reflectorDiameter": 2 * DISH_R,
            "beams": reflectors,
            "relay": {
                "comment": "Up from the aircraft: beam end at `receive`.reflector, then to its feed, through the body, to the feed of `send` and over its reflector down to the ground station.",
                "receive": "west-north",
                "through": [r((-0.5, -3.9, -0.8)), r((0, -2.2, -0.3)), r((0.5, -3.9, -0.8))],
                "send": "east-north",
            },
            "views": [
                {"name": "three-quarter from below, Earth side", "target": [0, -0.9, 0], "direction": r((0.62, -0.42, 0.66), 2), "distance": 17},
                {"name": "whole, with both wings", "target": [0, 0, 0], "direction": r((0.78, -0.35, 0.52), 2), "distance": 52},
                {"name": "along a wing from behind", "target": [0, -0.6, 2], "direction": r((-0.3, 0.32, 0.9), 2), "distance": 27},
            ],
        },
        "low": {
            "frame": "x along the wings, y up (away from the Earth), z towards the edge with the thruster; origin in the middle of the body",
            "flight": {
                "comment": "The thruster pushes along -z, so flying along -z with the wings across the track is a reasonable choice. How this kind flies is not documented. `fore` and `aft` are only names: the wings on +x and -x.",
                "direction": [0, 0, -1],
            },
            "objects": {
                "low-body": {"holds": "flat body with everything on it"},
                "low-wing-fore": {"pivot": [*LOW_PIVOT, 0], "axis": [1, 0, 0], "cellsFace": [0, 1, 0]},
                "low-wing-aft": {"pivot": [-LOW_PIVOT[0], LOW_PIVOT[1], 0], "axis": [1, 0, 0], "cellsFace": [0, 1, 0]},
            },
            "tiny": "low-satellite-tiny",
            "wingTurn": "rotation.x = a makes the cells face (0, cos a, sin a).",
            "body": list(LOW),
            "size": [35.0, 0.8, 5.3],
            "radius": 17.7,
            "earthSide": [0, -1, 0],
            "userPanels": [r((x, -0.06, z)) for x, z, _ in LOW_FIELDS],
            "gatewayDishes": [r((x, 0.11, z)) for x, z in LOW_DISHES],
            "views": [{"name": "from below and beside", "target": [0, 0, 0], "direction": r((0.35, -0.5, 0.79), 2), "distance": 35}],
        },
        "gateway": {
            "frame": "x east, y up, z south; origin on the ground in the middle of the pedestal of the antenna",
            "objects": {
                "gateway-ground": {"holds": "gravel, road, kerbs, ducts, fence, lamps"},
                "gateway-buildings": {"holds": "building, shelter, generator, transformer, air conditioning"},
                "gateway-base": {"holds": "foundation, pedestal, stairs, platform"},
                "gateway-azimuth": {"pivot": [0, AXIS, 0], "axis": [0, 1, 0]},
                "gateway-elevation": {"pivot": [0, AXIS, 0], "axis": [0, 0, 1], "parent": "gateway-azimuth"},
            },
            "pointing": {
                **POINT,
                "rule": "At rest the antenna looks along +x, level. azimuth.rotation.y = (90 - azimuthDeg) in radians; the tipping part has the same pivot: rotation order YZX with y as above and z = elevationDeg in radians.",
            },
            "direction": r(np.subtract(turned((1, 0, 0), **POINT), (0, AXIS, 0)), 4),
            "dish": {"radius": BIG_R, "focalLength": BIG_F, "vertex": [VERTEX, 0, 0], "comment": "in the axes of gateway-elevation"},
            "signalLocal": {
                "comment": "In the axes of gateway-elevation, in the order in which it arrives: opening, dish, subreflector, feed, back of the dish.",
                "points": [beam, [VERTEX + 0.6, 3.1, 0], [VERTEX + 3.6, 0.35, 0], [VERTEX + PHASE, 0, 0], [0.2, 0, 0]],
            },
            "signal": {
                "comment": "The same for the pointing above, in the axes of the site.",
                "points": [r(turned(p, **POINT)) for p in (beam, [VERTEX + 0.6, 3.1, 0], [VERTEX + 3.6, 0.35, 0], [VERTEX + PHASE, 0, 0], [0.2, 0, 0])],
            },
            "fibre": {
                "comment": "From the antenna to the edge of the site and the public road. Cables inside the pedestal and the shelter, then fibre in a duct; `lidY` is the top of the duct lids.",
                "duct": {"width": 0.5, "lidY": 0.03, "cableY": -0.3},
                "points": [
                    [0, 4.6, 0], [0, -0.3, 0], [0, -0.3, -2.2], [5.6, -0.3, -2.2],  # to the shelter
                    [5.6, 1.1, -2.2], [5.6, 1.1, -3.7], [8.9, 1.1, -3.7], [8.9, -0.3, -3.7],  # radio equipment, fibre starts
                    [14.0, -0.3, -3.7], [14.0, -0.3, -9.0], [14.0, 0.6, -9.0], [14.0, 0.6, -14.0], [24.0, 0.6, -14.0],  # building
                    [24.0, -0.3, -14.0], [30.0, -0.3, -14.0], [36.0, -0.5, -14.0],  # out
                ],
                "fibreFrom": 6,
            },
            "site": {"size": list(SITE), "fence": {"x": 27.0, "z": 22.0, "height": 2.4}, "gate": [27.0, 0, 5.0], "road": {"z": 5.0, "width": 5.0, "from": 8.0, "to": 40.0}},
            "places": {
                "shelter": {"at": [7.0, 0, -3.7], "size": [5.0, 2.8, 3.0]},
                "building": {"at": [16.0, 0, -14.0], "size": [18.0, 4.2, 12.0]},
                "generator": {"at": [13.0, 0, 15.5], "size": [6.06, 2.6, 2.44]},
                "transformer": {"at": [19.6, 0, 15.5], "size": [2.6, 2.2, 2.2]},
            },
            "land": "The gravel lies at y = 0 (within 2 cm) and falls to -0.4 at the edge of the site. Keep any other ground at -0.12 or lower.",
            "height": 10.6,
            "radius": 45,
            "views": [
                {"name": "from a person's height, from the side", "target": [0, 5.0, 0], "direction": r((-0.93, -0.14, 0.3), 2), "distance": 25},
                {"name": "from above, in the direction of the signal", "target": [4, 2, -3], "direction": r((-0.55, 0.5, 0.67), 2), "distance": 55},
                {"name": "from behind, with the shelter", "target": [1.5, 4.0, -1.5], "direction": r((0.75, 0.05, 0.1), 2), "distance": 24},
            ],
        },
        "yard": {
            "frame": "x east, y up, z south; origin on the ground in the middle of the yard",
            "objects": {
                "yard-ground": {"holds": "gravel, foundations, ducts, kerbs, fence, lamps"},
                "yard-domes": {"holds": "eight antennas under their covers"},
                "yard-building": {"holds": "small building with air conditioning, cabinet, meter"},
            },
            "size": list(YARD),
            "domes": {"diameter": DOME[0], "height": DOME[1], "at": [[x, 0.3, z] for x, z in DOMES]},
            "antennas": {"comment": "Middle of each antenna inside its cover: start and end of the radio signal.", "at": [[x, 1.9, z] for x, z in DOMES]},
            "building": {"at": [-2.0, 0, -5.6], "size": [6.06, 2.7, 2.44]},
            "fibre": {
                "comment": "From any dome along its row into the collecting duct, through the building and out to the east.",
                "collect": [[9.2, -0.3, 6.2], [9.2, -0.3, 1.4], [9.2, -0.3, -2.6], [-2.0, -0.3, -2.6], [-2.0, -0.3, -4.6]],
                "out": [[-2.0, 0.6, -5.6], [1.6, 0.6, -5.6], [1.6, -0.3, -5.6], [10.0, -0.3, -5.6], [14.0, -0.5, -5.6]],
            },
            "gate": [10.0, 0, -5.6],
            "land": "As at `gateway`.",
            "height": 3.3,
            "radius": 15,
            "views": [
                {"name": "from a person's height", "target": [0, 1.3, 1], "direction": r((0.62, 0.02, 0.78), 2), "distance": 17},
                {"name": "from above", "target": [0, 0.5, 0], "direction": r((0.5, 0.6, 0.62), 2), "distance": 28},
            ],
        },
    }


def write_layout():
    import re

    text = json.dumps(layout(), indent="\t", ensure_ascii=False)
    # Short lists on one line, as in the other layouts.
    text = re.sub(r"\[([^\[\]{}]*?)\]", lambda m: "[" + " ".join(m[1].split()) + "]" if len(m[1]) < 160 and '"' not in m[1] else m[0], text)
    LAYOUT.write_text(text + "\n")


if __name__ == "__main__" and "--layout" in sys.argv:
    write_layout()
    sys.exit()


# ── Colours and finishes ───────────────────────────────────────────────────────
# Colour goes into the vertices, finish (roughness, metalness) into a field of the shared map.
FINISH = {
    "matt": (0.85, 0.0), "paint": (0.5, 0.0), "gloss": (0.3, 0.0), "rubber": (0.7, 0.0),
    "steel": (0.42, 0.85), "bright": (0.24, 0.95), "cast": (0.6, 0.7), "zinc": (0.55, 0.6),
    "carbon": (0.42, 0.0), "anodised": (0.4, 0.55), "tape": (0.22, 0.85), "glass": (0.08, 0.0),
    "lens": (0.05, 0.3), "copper": (0.32, 0.95), "shell": (0.62, 0.0), "lamp": (0.35, 0.0),
}
WHITE, PAPER = (232, 231, 226), (221, 219, 211)
CARBON, BLACK = (46, 47, 50), (33, 34, 37)
BRONZE, GRAPHITE, PEWTER = (170, 144, 106), (74, 73, 75), (132, 129, 132)
ALU, STEEL, ZINC = (196, 198, 200), (170, 173, 175), (176, 180, 181)
SILVER, GOLD, COPPER = (214, 215, 214), (196, 160, 98), (186, 132, 104)
HARNESS = (166, 120, 70)

# Fields of the shared map in pixels: left, top, width, height; content is repeated over `PAD`.
SHEET, PAD = 1024, 8
FIELD = {
    "cells": (0, 0, 512, 512), "low-cells": (0, 512, 256, 256), "mirror": (512, 0, 256, 256),
    "concrete": (768, 0, 256, 256), "paint": (768, 256, 256, 256), "array": (512, 256, 256, 256),
    "louvre": (256, 512, 128, 128), "weave": (384, 512, 128, 128), "back": (512, 512, 256, 256),
    "cladding": (768, 512, 256, 256),
}
# What one field stands for in metres.
TILE = {
    "cells": (0.5, 0.4875), "low-cells": (0.65, 0.52), "mirror": (0.4, 0.4), "concrete": (2.0, 2.0),
    "paint": (2.0, 2.0), "array": (0.3, 0.3), "louvre": (0.4, 0.4), "weave": (0.3, 0.3), "back": (0.65, 0.65),
    "cladding": (1.0, 1.0),
}
FOIL_TILE, GRAVEL_TILE = 1.1, 2.0


def linear(c):
    c = np.asarray(c, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def swatch(finish):
    i = list(FINISH).index(finish)
    return np.array([(i * 64 + 32) / SHEET, (SHEET - 32) / SHEET])


# ── Geometry ───────────────────────────────────────────────────────────────────
def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def facing(d, up=(0, 1, 0)):
    """Rotation that takes the y axis to `d`; its z axis stays as close to `up` × d as possible."""
    y = unit(d)
    up = np.array(up, float) if abs(np.dot(y, up)) < 0.98 else np.array([1.0, 0, 0])
    z = unit(np.cross(up, y))
    return np.stack([np.cross(y, z), y, z], -1)


def turn(axis, degrees):
    a = np.radians(degrees)
    x, y, z = unit(axis)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k


class Bag:
    """Triangles with position, normal, texture place and colour per vertex, sorted by material.

    A material with "!" behind its name marks thin overlays, which must not darken what they lie on.
    """

    def __init__(self):
        self.parts = []

    def add(self, v, n, faces, paint=WHITE, finish="paint", uv=None, mat="parts"):
        v = np.asarray(v, float).reshape(-1, 3)
        n = unit(np.broadcast_to(np.asarray(n, float).reshape(-1, 3), v.shape))
        faces = np.asarray(faces, int).reshape(-1, 3)
        uv = np.broadcast_to(swatch(finish) if uv is None else np.asarray(uv, float).reshape(-1, 2), (len(v), 2))
        col = np.broadcast_to(linear(paint).reshape(-1, 3), v.shape)
        a, b, c = v[faces[:, 0]], v[faces[:, 1]], v[faces[:, 2]]
        g = np.cross(b - a, c - a)
        keep = np.linalg.norm(g, axis=1) > 1e-10
        faces, g = faces[keep], g[keep]
        # Winding follows the normals, so no shape has to care about it.
        back = np.einsum("ij,ij->i", g, n[faces].mean(1)) < 0
        faces = np.where(back[:, None], faces[:, ::-1], faces)
        self.parts.append((v, n, uv, col, faces, mat))
        return self

    def put(self, other, at=(0, 0, 0), m=None, tint=1.0):
        for v, n, uv, col, faces, mat in other.parts:
            if m is not None:
                v, n = v @ np.asarray(m).T, n @ np.asarray(m).T
                if np.linalg.det(m) < 0:
                    faces = faces[:, ::-1]
            self.parts.append((v + np.asarray(at, float), n, uv, col * tint, faces, mat))
        return self

    def overlay(self):
        """The same as something that does not darken its surroundings."""
        self.parts = [(*p[:5], p[5].rstrip("!") + "!") for p in self.parts]
        return self

    @property
    def triangles(self):
        return sum(len(p[4]) for p in self.parts)

    def arrays(self, mat):
        rows, count = [], 0
        for p in self.parts:
            if p[5] == mat:
                rows.append((p[0], p[1], p[2], p[3], p[4] + count))
                count += len(p[0])
        v, n, uv, col, faces = (np.concatenate([r[k] for r in rows]) for k in range(5))
        # The same corner is stored once.
        key = np.round(np.hstack([v * 2e4, n * 200, uv * 8192, col * 400])).astype(np.int64)
        _, first, index = np.unique(key, axis=0, return_index=True, return_inverse=True)
        order = np.argsort(first)
        rank = np.empty_like(order)
        rank[order] = np.arange(len(order))
        first = first[order]
        return v[first], n[first], uv[first], col[first], rank[index.ravel()][faces]

    @property
    def materials(self):
        return sorted({p[5].rstrip("!") for p in self.parts})


def quads(rows, cols):
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols - 1), indexing="ij")
    a = (i * cols + j).ravel()
    b, c, d = a + 1, a + cols + 1, a + cols
    return np.concatenate([np.stack([a, b, c], -1), np.stack([a, c, d], -1)])


def box(size, at=(0, 0, 0), paint=WHITE, finish="paint", bevel=0.008, m=None):
    """A block with rounded-looking edges: the faces keep their own normals, the bevels blend them."""
    h = np.asarray(size, float) / 2
    b = min(bevel, h.min() * 0.6)
    bag = Bag()
    corners = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
    if not bevel:
        for k in range(3):
            for s in (-1, 1):
                n = np.eye(3)[k] * s
                bag.add(corners[corners[:, k] == s] * h, n, [(0, 1, 2), (1, 2, 3)], paint, finish)
        merged = bag
    else:
        v = np.array([c * (h - b * (1 - np.eye(3)[k])) for c in corners for k in range(3)])
        n = np.array([np.eye(3)[k] * c[k] for c in corners for k in range(3)])
        at_ = lambda c, k: int(sum((c[i] > 0) * (4, 2, 1)[i] for i in range(3)) * 3 + k)  # noqa: E731
        faces = []
        for k in range(3):
            i, j = [q for q in range(3) if q != k]
            for s in (-1, 1):
                q = []
                for a, c in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
                    p = [0, 0, 0]
                    p[k], p[i], p[j] = s, a, c
                    q.append(at_(p, k))
                faces += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
            for a in (-1, 1):  # edges along axis k
                for c in (-1, 1):
                    p0, p1 = [0, 0, 0], [0, 0, 0]
                    p0[k], p1[k] = -1, 1
                    p0[i] = p1[i] = a
                    p0[j] = p1[j] = c
                    q = [at_(p0, i), at_(p1, i), at_(p1, j), at_(p0, j)]
                    faces += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
        faces += [(at_(c, 0), at_(c, 1), at_(c, 2)) for c in corners]
        merged = Bag().add(v, n, faces, paint, finish)
    return Bag().put(merged, at, m)


def stud(at, out, radius, paint, finish):
    """Head of a screw or button: six corners are enough for something of a centimetre."""
    m = facing(out)
    a = np.arange(6) * np.pi / 3
    ring = np.stack([radius * np.cos(a), 0 * a, radius * np.sin(a)], -1)
    return Bag().add(np.asarray(at, float) + ring @ m.T, (m @ (ring * 22 + (0, 1, 0)).T).T, [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)], paint, finish)


def strip(size, at, out, paint, finish):
    """The visible side of something flat that lies on a surface; `size` across and along z."""
    w, l = size[0] / 2, size[1] / 2
    v = np.array([(-w, 0, -l), (w, 0, -l), (w, 0, l), (-w, 0, l)]) + np.asarray(at, float)
    return Bag().add(v, out, [(0, 1, 2), (0, 2, 3)], paint, finish)


def beam(p, q, w, h=None, paint=WHITE, finish="paint", bevel=0.006, up=(0, 1, 0)):
    """A straight bar of rectangular section between two points."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    return box((h or w, np.linalg.norm(q - p), w), (p + q) / 2, paint, finish, bevel, facing(q - p, up))


def tube(points, radius, sides=8, paint=WHITE, finish="paint", caps=True, closed=False):
    """A round bar along a line; `radius` may change from point to point."""
    p = np.asarray(points, float)
    r = np.broadcast_to(np.asarray(radius, float), len(p))
    if closed:
        p, r = np.vstack([p, p[:1]]), np.append(r, r[0])
        d = np.vstack([p[1:2] - p[-2:-1], p[2:] - p[:-2], p[1:2] - p[-2:-1]])
    else:
        d = np.gradient(p, axis=0) if len(p) > 2 else np.repeat(p[1:] - p[:1], 2, 0)
    d = unit(d)
    n = unit(np.cross(d[0], (0, 1, 0) if abs(d[0][1]) < 0.9 else (1, 0, 0)))
    a = np.linspace(0, 2 * np.pi, sides + 1)
    v, ns = [], []
    for i in range(len(p)):
        n = unit(n - d[i] * np.dot(n, d[i]))
        ring = np.cos(a)[:, None] * n + np.sin(a)[:, None] * np.cross(d[i], n)
        v.append(p[i] + r[i] * ring)
        ns.append(ring)
    if closed:
        v[-1], ns[-1] = v[0], ns[0]
    bag = Bag().add(np.array(v), np.array(ns), quads(len(p), sides + 1), paint, finish)
    if caps and not closed:
        for k, s in ((0, -1), (-1, 1)):
            fan = [(0, i, i + 1) for i in range(1, sides - 1)]
            bag.add(v[k][:-1], d[k] * s, fan, paint, finish)
    return bag


def bend(points, radius, steps=4):
    """Rounds the corners of a line."""
    p = [np.asarray(q, float) for q in points]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, w = a - b, c - b
        s = b + u * min(0.5, radius / np.linalg.norm(u))
        e = b + w * min(0.5, radius / np.linalg.norm(w))
        out += [s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t for t in np.linspace(0, 1, steps + 1)]
    return np.array(out + [p[-1]])


def lathe(profile, sides=24, paint=WHITE, finish="paint", at=(0, 0, 0), axis=(0, 1, 0), sharp=35):
    """Turns (radius, height) pairs about `axis`. Corners sharper than `sharp` degrees stay corners."""
    pr = np.asarray(profile, float)
    d = unit(np.diff(pr, axis=0))
    flat = np.stack([d[:, 1], -d[:, 0]], -1)
    strips, start = [], 0
    for i in range(1, len(d) + 1):
        if i == len(d) or np.dot(d[i - 1], d[i]) < np.cos(np.radians(sharp)):
            strips.append((start, i))
            start = i
    a = np.linspace(0, 2 * np.pi, sides + 1)
    bag, m = Bag(), facing(axis)
    for s, e in strips:
        pts, seg = pr[s : e + 1], flat[s:e]
        ns = unit(np.vstack([seg[:1], (seg[:-1] + seg[1:]) / 2, seg[-1:]]))
        v = np.stack([np.outer(pts[:, 0], np.cos(a)), np.repeat(pts[:, 1:], len(a), 1), np.outer(pts[:, 0], np.sin(a))], -1)
        n = np.stack([np.outer(ns[:, 0], np.cos(a)), np.repeat(ns[:, 1:], len(a), 1), np.outer(ns[:, 0], np.sin(a))], -1)
        bag.add(v, n, quads(len(pts), len(a)), paint, finish)
    return Bag().put(bag, at, m)


def sheet(v, flip=False, paint=WHITE, finish="paint", uv=None, mat="parts", wrap=False):
    """A surface through a grid of points, with normals from its neighbours."""
    v = np.asarray(v, float)
    g = np.concatenate([v[:, -2:-1], v, v[:, 1:2]], 1) if wrap else v
    du, dv = np.gradient(g, axis=0), np.gradient(g, axis=1)
    if wrap:
        du, dv = du[:, 1:-1], dv[:, 1:-1]
    n = unit(np.cross(dv, du)) * (-1 if flip else 1)
    paint = np.asarray(paint, float)
    return Bag().add(v, n, quads(*v.shape[:2]), paint.reshape(-1, 3), finish, uv, mat)


def field_uv(name, u, v):
    """Place in the shared map for shares 0 to 1 of a field; v runs upwards."""
    x, y, w, h = FIELD[name]
    return np.stack([x + PAD + np.asarray(u) * (w - 2 * PAD), y + PAD + (1 - np.asarray(v)) * (h - 2 * PAD)], -1) / SHEET


def tiled(origin, right, up, width, height, name, paint=(255, 255, 255), size=None, most=1.0, shift=0.0):
    """A flat rectangle paved with one field of the shared map, cut where the pattern repeats."""
    right, up = unit(right), unit(up)
    tw, th = size or TILE[name]

    def cuts(length, step, off):
        fine = step / max(1, np.ceil(step / most))
        c = np.arange(np.floor(off / step) * step - off, length + step, fine)
        c = np.unique(np.clip(np.concatenate([c, [0, length]]), 0, length).round(6))
        return list(zip(c, c[1:]))

    bag, n = Bag(), np.cross(right, up)
    v, uv, f = [], [], []
    for a, b in cuts(width, tw, shift * tw):
        ua = ((a + b) / 2 + shift * tw) // tw * tw - shift * tw
        for c, d in cuts(height, th, 0):
            vc = ((c + d) / 2) // th * th
            k = len(v)
            for x, y in ((a, c), (b, c), (b, d), (a, d)):
                v.append(np.asarray(origin, float) + right * x + up * y)
                uv.append(field_uv(name, (x - ua) / tw, (y - vc) / th))
            f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    return bag.add(v, n, f, paint, uv=uv)


# ── Maps ───────────────────────────────────────────────────────────────────────
def crumple(n, points, stretch=1.0, seed=0):
    """A sheet that was crushed: flat facets between random points, repeating at its edges."""
    from scipy.interpolate import LinearNDInterpolator

    r = np.random.default_rng(seed)
    p, h = r.random((points, 2)), r.normal(size=points)
    all_p = np.concatenate([p + (i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    all_h = np.tile(h, 9)
    near = ((all_p > -0.6) & (all_p < 1.6)).all(1)
    c = (np.arange(n) + 0.5) / n
    u, v = np.meshgrid(c, c)
    scale = np.array([1.0, 1 / stretch])
    return LinearNDInterpolator(all_p[near] * scale, all_h[near])(u, v * scale[1])


def slopes(h, pixel):
    """Slopes along image right and image up of a height field that repeats."""
    du = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / pixel
    dv = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / 2 / pixel
    return du, dv


def to_normal(du, dv):
    n = np.dstack([-du, -dv, np.ones_like(du)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.uint8(np.round(n * 127.5 + 127.5))


def noise(shape, sigma, seed):
    from scipy.ndimage import gaussian_filter

    n = gaussian_filter(np.random.default_rng(seed).standard_normal(shape), sigma, mode="wrap")
    return n / n.std()


def foil_maps():
    from scipy.ndimage import gaussian_filter

    n, px = 1024, FOIL_TILE / 1024
    h = 0.0125 * crumple(n, 22, 2.6, 1) + 0.0046 * crumple(n, 100, 1.7, 2) + 0.0013 * crumple(n, 600, 1.0, 3)
    h += 0.0003 * crumple(n, 3600, 1.0, 4)
    h = gaussian_filter(h, 1.1, mode="wrap")
    return {"normal": to_normal(*(0.62 * s for s in slopes(h, px)))}


def gravel_maps():
    """Crushed stone of 1 to 4 cm as rounded facets around random points."""
    from scipy.ndimage import gaussian_filter
    from scipy.spatial import cKDTree

    n, px = 448, GRAVEL_TILE / 448
    r = np.random.default_rng(5)
    c = (np.arange(n) + 0.5) * px
    at = np.stack(np.meshgrid(c, c), -1).reshape(-1, 2)
    top, tone = np.full(n * n, -1.0), np.zeros((n * n, 3))
    for count, size, lift in ((3200, 0.024, 0.0), (6500, 0.014, -0.004)):
        p = r.random((count, 2)) * GRAVEL_TILE
        s = size * r.uniform(0.7, 1.4, count)
        squeeze, angle = r.uniform(0.6, 1, count), r.uniform(0, np.pi, count)
        grey = r.normal(0, 0.10, count)[:, None] + r.normal(0, 0.022, (count, 3)) * (1, 0.2, -1)
        pp = np.concatenate([p + (i * GRAVEL_TILE, j * GRAVEL_TILE) for i in (-1, 0, 1) for j in (-1, 0, 1)])
        d, k = cKDTree(pp).query(at, 4)
        for q in range(4):
            i = k[:, q] % count
            e = at - pp[k[:, q]]
            x = e[:, 0] * np.cos(angle[i]) + e[:, 1] * np.sin(angle[i])
            y = (e[:, 1] * np.cos(angle[i]) - e[:, 0] * np.sin(angle[i])) / squeeze[i]
            rr = (x * x + y * y) / s[i] ** 2
            h = np.where(rr < 1, lift + s[i] * 0.75 * np.sqrt(np.clip(1 - rr, 0, 1)), -1)
            win = h > top
            top[win], tone[win] = h[win], grey[i][win]
    top = np.where(top < -0.5, -0.006, top).reshape(n, n)
    top = gaussian_filter(top, 1.0, mode="wrap")
    shade = np.clip(1 - (gaussian_filter(top, 5, mode="wrap") - top) / 0.012 * 0.35, 0.45, 1.08)
    base = (0.70 + tone.reshape(n, n, 3) + 0.02 * noise((n, n), 60, 6)[..., None]) * shade[..., None]
    base = base * np.array([1.0, 0.975, 0.93])
    du, dv = slopes(top, px)
    return {"base": np.uint8(np.clip(base, 0, 1) * 255), "normal": to_normal(du * 0.8, dv * 0.8)}


def mesh_map():
    """Chain link for the fence: wires of a diamond pattern with transparent gaps, 1.2 m wide and high."""
    n, size, pitch, wire = 512, 1.2, 0.06, 0.0052
    c = (np.arange(n * 2) + 0.5) * size / n / 2
    u, v = np.meshgrid(c, c)
    a, b = (u + v) / np.sqrt(2), (u - v) / np.sqrt(2)
    p = pitch * np.sqrt(0.5)
    d = np.minimum(np.abs((a / p) % 1 - 0.5), np.abs((b / p) % 1 - 0.5)) * p
    alpha = np.clip((wire / 2 - d) / (size / n / 2) + 0.5, 0, 1)
    alpha = alpha.reshape(n, 2, n, 2).mean((1, 3))
    rgb = np.full((n, n, 3), (168, 172, 172), np.uint8)
    return {"base": np.dstack([rgb, np.uint8(alpha * 255)])}


def part_maps():
    """The shared map: patterns that repeat within their field, and plain finishes along the bottom."""
    base = np.ones((SHEET, SHEET, 3))
    slope = np.zeros((SHEET, SHEET, 2))
    orm = np.dstack([np.ones((SHEET, SHEET)), np.full((SHEET, SHEET), 0.5), np.zeros((SHEET, SHEET))])

    def place(name, draw):
        x, y, w, h = FIELD[name]
        cols, rows = w - 2 * PAD, h - 2 * PAD
        tw, th = TILE[name]
        u, v = np.meshgrid((np.arange(cols) + 0.5) / cols * tw, (rows - np.arange(rows) - 0.5) / rows * th)
        b, rough, metal, height, tilt = draw(u, v, tw / cols, th / rows)
        wrap = lambda a: np.pad(a, [(PAD, PAD), (PAD, PAD)] + [(0, 0)] * (a.ndim - 2), mode="wrap")  # noqa: E731
        at = np.s_[y : y + h, x : x + w]
        du, dv = slopes(height, tw / cols)
        base[at] = wrap(np.broadcast_to(b, (rows, cols, 3)) if np.ndim(b) == 3 else np.repeat(b[..., None], 3, 2))
        orm[at][..., 1] = wrap(np.broadcast_to(rough, (rows, cols)).copy())
        orm[at][..., 2] = wrap(np.broadcast_to(metal, (rows, cols)).copy())
        slope[at] = wrap(np.dstack([du, dv]) + tilt)

    def grid(u, v, pu, pv):
        """Number and distance to the nearest border of the cells of a regular pattern."""
        i, j = np.floor(u / pu).astype(int), np.floor(v / pv).astype(int)
        return i, j, np.minimum(u - i * pu, (i + 1) * pu - u), np.minimum(v - j * pv, (j + 1) * pv - v)

    def line(d, width, px):
        return np.clip((width / 2 - d) / px + 0.5, 0, 1)

    def cells(u, v, px, py, across=12, along=6, gap=0.0016, corner=0.010, tone=(0.052, 0.062, 0.108), seam=0.26):
        pu, pv = u.max() + px / 2, v.max() + py / 2
        pu, pv = pu / across, pv / along
        i, j, du, dv = grid(u, v, pu, pv)
        r = np.random.default_rng(8)
        each = r.normal(1, 0.10, (along, across))[j, i][..., None]
        tint = r.normal(0, 0.012, (along, across, 3))[j, i]
        cell = np.array(tone) * each + tint
        out = np.maximum(line(du, gap * 2, px), line(dv, gap * 2, py))
        out = np.maximum(out, np.clip((corner - (du + dv)) / px * 0.7 + 0.5, 0, 1))
        # Two collecting strips on each cell and the links to the next one.
        strip = line(np.abs(dv - pv * 0.27), 0.0007, py) * 0.5
        link = line(np.abs(du - pu * 0.5), pu * 0.30, px) * line(dv, 0.006, py)
        c = cell * (1 - out[..., None]) + np.array((seam, seam * 0.98, seam * 0.95)) * 0.55 * out[..., None]
        c = c * (1 - strip[..., None]) + 0.62 * strip[..., None]
        c = np.maximum(c, 0.60 * link[..., None])
        metal = 0.72 + 0.1 * np.maximum(strip, link)
        tilt = r.normal(0, 0.006, (along, across, 2))[j, i] * (1 - out[..., None])
        return c, 0.15 + 0.45 * out, metal, -0.0004 * out, tilt

    def low_cells(u, v, px, py):
        c, rough, metal, h, t = cells(u, v, px, py, 8, 4, 0.0012, 0.0, (0.052, 0.058, 0.092), 0.17)
        return c, rough + 0.05, metal, h, t * 0.8

    def mirror(u, v, px, py):
        i, j, du, dv = grid(u, v, 0.04, 0.04)
        r = np.random.default_rng(9)
        gap = np.maximum(line(du, 0.0022, px), line(dv, 0.0022, py))
        tone = r.normal(0.885, 0.022, (12, 12))[j, i]
        c = tone * (1 - gap) + 0.48 * gap
        return np.dstack([c * 0.985, c * 0.995, c]), 0.13 + 0.4 * gap, 0.92 - 0.7 * gap, -0.0003 * gap, r.normal(0, 0.009, (12, 12, 2))[j, i]

    def concrete(u, v, px, py):
        s = u.shape
        c = 0.94 + 0.022 * noise(s, 22, 11) + 0.014 * noise(s, 5, 12) + 0.018 * noise(s, 0.8, 13)
        pores = np.clip(noise(s, 1.1, 14) - 2.5, 0, 1)
        return c - 0.25 * pores, 0.9, 0.0, 0.0012 * noise(s, 2.0, 15) - 0.004 * pores, 0.0

    def paint(u, v, px, py):
        """Painted steel and plaster after some years: faint runs of rain, hardly any relief."""
        s = u.shape
        from scipy.ndimage import gaussian_filter

        runs = gaussian_filter(np.random.default_rng(16).standard_normal(s), (40, 1.6), mode="wrap")
        c = 0.965 + 0.012 * noise(s, 18, 17) - 0.020 * np.clip(runs / runs.std(), 0, 3) * 0.6
        return c, 0.55 + 0.03 * noise(s, 10, 18), 0.0, 0.0002 * noise(s, 3, 19), 0.0

    def array(u, v, px, py):
        i, j, du, dv = grid(u, v, 0.025, 0.025)
        patch = np.clip((np.minimum(du, dv) - 0.0045) / px + 0.5, 0, 1)
        _, _, eu, ev = grid(u, v, 0.15, 0.15)
        seam = np.maximum(line(eu, 0.003, px), line(ev, 0.003, py))
        c = (0.90 + 0.10 * patch) * (1 - 0.35 * seam)
        return c, 0.34 - 0.08 * patch + 0.3 * seam, 0.25 * patch, 0.0002 * patch - 0.0008 * seam, 0.0

    def louvre(u, v, px, py):
        t = (v / 0.05) % 1
        return 0.30 + 0.70 * np.clip(t * 1.5, 0, 1) ** 1.5, 0.5, 0.2, 0.010 * np.where(t < 0.82, t, (1 - t) / 0.18 * 0.82), 0.0

    def weave(u, v, px, py):
        i, j, du, dv = grid(u, v, 0.0125, 0.0125)
        over = ((i + j) % 4 < 2)
        return np.where(over, 1.0, 0.86), np.where(over, 0.38, 0.50), 0.0, np.where(over, 0.00006, 0), 0.0

    def back(u, v, px, py):
        """Rear of a solar panel: dark fabric with faint marks of the honeycomb under it."""
        s = u.shape
        c = 0.93 + 0.035 * noise(s, 14, 21) + 0.02 * noise(s, 1.0, 22)
        return c, 0.50 + 0.04 * noise(s, 6, 23), 0.0, 0.0003 * noise(s, 5, 24), 0.0

    def cladding(u, v, px, py):
        """Profiled metal sheet for walls: flat with a narrow groove every quarter of a metre."""
        t = np.abs((u / 0.25) % 1 - 0.5) * 0.25
        groove = np.clip((0.012 - t) / 0.006, 0, 1)
        c = 0.97 - 0.16 * groove + 0.01 * noise(u.shape, 12, 25)
        return c, 0.5, 0.0, -0.006 * groove, 0.0

    for name, draw in {
        "cells": cells, "low-cells": low_cells, "mirror": mirror, "concrete": concrete, "paint": paint,
        "array": array, "louvre": louvre, "weave": weave, "back": back, "cladding": cladding,
    }.items():
        place(name, draw)
    for i, (rough, metal) in enumerate(FINISH.values()):
        orm[SHEET - 64 :, i * 64 : i * 64 + 64, 1:] = (rough, metal)
    return {
        "base": np.uint8(np.clip(base, 0, 1) * 255 + 0.5),
        "normal": to_normal(slope[..., 0], slope[..., 1]),
        "orm": np.uint8(np.clip(orm, 0, 1) * 255 + 0.5),
    }


# ── Parts that several things share ────────────────────────────────────────────
def blanket(origin, right, up, width, height, seed, paint, detail=0, pins=None, puff=0.042, step=0.058, lumps=()):
    """A thermal blanket: foil laid over a face, held by buttons, puffed between them, with folds
    that run from one button to the next. `right` × `up` points out of the spacecraft."""
    r = np.random.default_rng(seed)
    right, up = unit(right), unit(up)
    out = np.cross(right, up)
    step = step * (1, 2.4, 6)[detail]
    nu, nv = max(3, round(width / step) + 1), max(3, round(height / step) + 1)
    u, v = np.meshgrid(np.linspace(0, width, nu), np.linspace(0, height, nv), indexing="ij")
    jitter = min(width / nu, height / nv) * 0.28 * (detail < 2)
    inner = np.s_[1:-1, 1:-1]
    u[inner] += r.uniform(-jitter, jitter, u[inner].shape)
    v[inner] += r.uniform(-jitter, jitter, v[inner].shape)
    if pins is None:
        pins = []
        for length, fixed in ((width, 0), (height, 1)):
            for t in np.linspace(0, length, max(2, round(length / 0.42) + 1)):
                t = np.clip(t + r.uniform(-0.04, 0.04), 0.03, length - 0.03)
                other = height if fixed == 0 else width
                pins += [(t, 0.03) if fixed == 0 else (0.03, t), (t, other - 0.03) if fixed == 0 else (other - 0.03, t)]
        for a in np.arange(0.55, width - 0.4, 0.75):
            for b in np.arange(0.55, height - 0.4, 0.75):
                pins.append((a + r.uniform(-0.1, 0.1), b + r.uniform(-0.1, 0.1)))
    pins = np.array(pins)
    pins = pins[[i for i, p in enumerate(pins) if i == 0 or np.linalg.norm(pins[:i] - p, axis=1).min() > 0.12]]
    edge = np.minimum(np.minimum(u, width - u), np.minimum(v, height - v))
    d = np.linalg.norm(np.stack([u, v], -1)[..., None, :] - pins, axis=-1)
    near = d.min(-1)
    h = puff * (1 - np.exp(-np.maximum(edge, 0) / 0.07)) * (1 - 0.85 * np.exp(-((near / 0.10) ** 2)))
    # Tension folds between neighbouring buttons, and stars around each of them.
    for i, p in enumerate(pins):
        far = np.linalg.norm(pins - p, axis=1)
        for j in np.argsort(far)[1:4]:
            q = pins[j]
            along = np.clip(((u - p[0]) * (q - p)[0] + (v - p[1]) * (q - p)[1]) / (far[j] ** 2), 0, 1)
            side = np.hypot(u - p[0] - along * (q - p)[0], v - p[1] - along * (q - p)[1])
            h += r.uniform(-0.010, 0.020) * np.exp(-side / 0.045) * np.sin(np.pi * along)
        a = np.arctan2(v - p[1], u - p[0])
        h += 0.013 * np.sin(a * r.integers(3, 6) + r.uniform(0, 6)) * np.exp(-(((d[..., i] - 0.13) / 0.09) ** 2))
    soft = r.normal(size=(max(2, nu // 3), max(2, nv // 3)))
    from scipy.ndimage import zoom

    wave = zoom(soft, (nu / soft.shape[0], nv / soft.shape[1]), order=1)[:nu, :nv]
    h += 0.010 * wave * np.clip(edge / 0.1, 0, 1)
    for a0, b0, a1, b1, lift in lumps:  # boxes that bulge under the foil
        inside = np.minimum(np.minimum(u - a0, a1 - u), np.minimum(v - b0, b1 - v))
        h += lift / (1 + np.exp(-np.clip(inside / 0.022, -40, 40)))
    h = np.maximum(h, 0.002)
    p = np.asarray(origin, float) + u[..., None] * right + v[..., None] * up + h[..., None] * out
    spin, off = r.uniform(0, 2 * np.pi), r.uniform(0, 1, 2)
    uv = np.stack([u * np.cos(spin) - v * np.sin(spin), -(u * np.sin(spin) + v * np.cos(spin))], -1) / FOIL_TILE + off
    tone = np.asarray(paint, float) * (1 + 0.025 * np.round(2 * wave[..., None]).clip(-3, 3))
    bag = sheet(p, True, tone, uv=uv, mat="foil")
    if np.dot(bag.parts[0][1].mean(0), out) < 0:
        bag = sheet(p, False, tone, uv=uv, mat="foil")
    if detail == 0:
        for a, b in pins:
            at = np.asarray(origin, float) + a * right + b * up + 0.006 * out
            bag.put(stud(at + 0.004 * out, out, 0.014, (182, 168, 146), "anodised"))
    return bag


def tape(p, q, out, width=0.05, paint=(150, 132, 104), seed=0, lift=0.006):
    """A strip of metal tape over a seam, not quite straight and not quite flat."""
    r = np.random.default_rng(seed)
    p, q, out = np.asarray(p, float), np.asarray(q, float), unit(out)
    n = max(2, round(np.linalg.norm(q - p) / 0.16) + 1)
    side = unit(np.cross(out, q - p))
    t = np.linspace(0, 1, n)[:, None]
    mid = p + (q - p) * t + out * (lift + r.uniform(0, 0.006, (n, 1))) + side * r.uniform(-0.005, 0.005, (n, 1))
    v = np.stack([mid - side * width / 2 - out * 0.005, mid, mid + side * width / 2 - out * 0.005], 1)
    uv = np.stack([np.repeat(t * np.linalg.norm(q - p), 3, 1), np.tile([0, 0.02, 0.04], (n, 1))], -1) / FOIL_TILE
    bag = sheet(v, paint=paint, uv=uv + r.uniform(0, 1, 2), mat="foil")
    return bag if np.dot(bag.parts[0][1].mean(0), out) > 0 else sheet(v, True, paint, uv=uv, mat="foil")


def thruster(at, axis, size=1.0, detail=0):
    """A small thruster for keeping position: valve, chamber and bell."""
    s = size
    bag = Bag()
    prof = [(0.016, 0), (0.016, 0.05), (0.010, 0.062), (0.014, 0.075), (0.026, 0.11), (0.034, 0.15), (0.031, 0.15), (0.022, 0.11), (0.0, 0.07)]
    bag.put(lathe(np.array(prof) * s, (10, 6, 5)[detail], (120, 112, 106), "cast", at, axis, 50))
    if detail == 0:
        bag.put(lathe(np.array([(0.024, -0.05), (0.024, 0.0), (0.0, 0.0)]) * s, 8, STEEL, "steel", at, axis))
    return bag


def horn(at, axis, radius, length, detail=0, paint=(190, 178, 152)):
    """A feed horn, open at the front."""
    r, l = radius, length
    prof = [(r * 0.30, 0), (r * 0.30, l * 0.30), (r, l), (r * 0.90, l), (r * 0.24, l * 0.36)]
    if detail:
        prof = [(r * 0.3, 0), (r, l), (r * 0.88, l), (0, l * 0.36)]
    return lathe(prof, (9, 6, 5)[detail], paint, "anodised", at, axis, 60)


def waveguide(points, w=0.022, h=0.012, paint=(184, 160, 128), finish="anodised", radius=0.05, steps=2):
    """A rectangular tube along a line with rounded corners."""
    p = bend(points, radius, steps)
    d = unit(np.gradient(p, axis=0))
    n = unit(np.cross(d[0], (0.12, 1, 0.07)))
    v, ns = [], []
    for i in range(len(p)):
        n = unit(n - d[i] * np.dot(n, d[i]))
        b = np.cross(d[i], n)
        ring = [p[i] + sx * w * n + sy * h * b for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        v.append([ring[0], ring[1], ring[1], ring[2], ring[2], ring[3], ring[3], ring[0]])
        ns.append([b, b, -n, -n, -b, -b, n, n])
    v, ns = np.array(v), np.array(ns)
    bag = Bag()
    for k in range(0, 8, 2):
        bag.add(v[:, k : k + 2], ns[:, k : k + 2], quads(len(p), 2), paint, finish)
    return bag


# ── Satellite in the high orbit ────────────────────────────────────────────────
def geo_body(detail=0):
    bx, by, bz = (c / 2 for c in BODY)
    bag = Bag()
    full, mid = detail == 0, detail < 2
    bag.put(box((2 * bx - 0.03, 2 * by - 0.03, 2 * bz - 0.03), paint=(26, 26, 28), finish="matt", bevel=0))

    # East and west: thermal blankets in four lengths, seams closed with tape.
    rows = [(-by, 1.42), (-by + 1.42, 1.18), (-by + 2.60, 1.35), (-by + 3.95, 1.25)]
    for s in (1, -1):
        right = np.array([0, 0, -s])
        for k, (y0, h) in enumerate(rows):
            halves = [(0, 2 * bz)] if k in (1, 3) else [(0, 1.3 if s > 0 else 1.7), (1.3 if s > 0 else 1.7, 2 * bz)]
            for a, b in halves:
                o = np.array([s * bx, y0, s * bz]) + right * a
                lumps = {1: [(0.35, 0.30, 0.95, 0.80, 0.06), (1.9, 0.5, 2.45, 0.95, 0.045)], 2: [(0.40, 0.45, 0.85, 1.0, 0.05)], 3: [(0.9, 0.35, 1.65, 0.85, 0.07), (2.05, 0.6, 2.5, 0.95, 0.04)]}
                bag.put(blanket(o, right, (0, 1, 0), b - a, h, 10 * k + (s > 0) + int(a * 7), PEWTER if (k, a > 0) in ((2, s > 0), (3, False)) else GRAPHITE, detail, lumps=lumps.get(k, ())))
                if a and mid:
                    bag.put(tape(o, o + (0, h, 0), (s, 0, 0), seed=k, paint=(120, 112, 100)))
            if k and mid:
                o = np.array([s * bx, y0, s * bz])
                bag.put(tape(o, o + right * 2 * bz, (s, 0, 0), seed=k + 4, paint=(128, 118, 102)))
        if mid:
            # Brackets that held the folded reflectors during the launch.
            for z in (-1.28, -0.12, 0.12, 1.28):
                for y in (-1.75, -0.35) if abs(z) > 1 else (-1.05,):
                    at = np.array([s * (bx + 0.05), y, z])
                    bag.put(box((0.10, 0.10, 0.12), at, ALU, "cast", 0.012))
                    bag.put(lathe([(0.032, 0), (0.032, 0.05), (0.018, 0.055), (0.018, 0.03), (0, 0.03)], 10 if full else 5, (150, 132, 104), "steel", at + (s * 0.045, 0, 0), (s, 0, 0)))
    # Earth side around the tower, and the side away from the Earth.
    for k, (z0, z1) in enumerate(((-bz, -0.1), (-0.1, bz))):
        bag.put(blanket((-bx, -by, z0), (1, 0, 0), (0, 0, 1), 2 * bx, z1 - z0, 60 + k, GRAPHITE, detail))
        bag.put(blanket((bx, by, z0), (-1, 0, 0), (0, 0, 1), 2 * bx, z1 - z0, 70 + k, BRONZE, detail))
    if mid:
        bag.put(tape((-bx, -by, -0.1), (bx, -by, -0.1), (0, -1, 0), seed=1, paint=(118, 112, 102)))
        bag.put(tape((-bx, by, -0.1), (bx, by, -0.1), (0, 1, 0), seed=2))

    # North and south: mirrors that give the heat away. They stand out over the edges a little.
    for s in (1, -1):
        right, z = np.array([s, 0, 0]), s * (bz + 0.045)
        panels = [(-by - 0.06, 2.42), (-by + 2.385, 2.875)]
        for y0, h in panels:
            w = 2 * bx + 0.12
            bag.put(box((w, h, 0.05), (0, y0 + h / 2, z - s * 0.028), (96, 96, 101), "tape", 0.006))
            for x0, x1 in ((-w / 2 + 0.05, -0.62), (-0.60, 0.60), (0.62, w / 2 - 0.05)):
                if y0 > -by and x0 == -0.60:  # room for the drive of the wing
                    cut = [(y0 + 0.62, y0 + h - 0.05)]
                else:
                    cut = [(y0 + 0.05, y0 + h - 0.05)]
                for a, b in cut:
                    o = np.array([x0 if s > 0 else -x0, a, z + s * 0.0005])
                    bag.put(tiled(o, right, (0, 1, 0), x1 - x0, b - a, "mirror", size=(1.0, 1.0)))
            if mid:  # the frame is wrapped in foil
                edge = [np.array([x, y, z + s * 0.001]) for x, y in ((-w / 2 + 0.028, y0 + 0.028), (w / 2 - 0.028, y0 + 0.028), (w / 2 - 0.028, y0 + h - 0.028), (-w / 2 + 0.028, y0 + h - 0.028))]
                for i in range(4):
                    bag.put(tape(edge[i], edge[(i + 1) % 4], (0, 0, s), 0.066, (104, 103, 110), seed=i, lift=0.004))
        if mid:
            # Fittings that held the folded wing during the launch, and the heads of the panel screws.
            for x in (-1.02, 1.02):
                for y in (-2.05, -0.75, 1.15, 2.2):
                    at = np.array([x, y, z])
                    bag.put(lathe([(0.052, 0), (0.052, 0.012), (0.030, 0.016), (0.026, 0.055), (0.015, 0.058), (0.015, 0.02), (0, 0.02)], 10 if full else 5, ALU, "cast", at, (0, 0, s)))
            if full:
                for y0, h in panels:
                    for x in np.arange(-1.26, 1.27, 0.28):
                        for y in (y0 + 0.024, y0 + h - 0.024):
                            bag.put(stud((x, y, z + s * 0.004), (0, 0, s), 0.010, STEEL, "steel"))
                # Plates with rows of holes for the handling gear, and a connector plate with its cover.
                for x, y in ((-1.02, 0.35), (1.02, 0.75), (0.2, -by + 0.16), (-0.75, by - 0.16)):
                    flat = strip((0.42, 0.10), (0, 0, 0), (0, 1, 0), (190, 182, 160), "cast")
                    bag.put(flat, (x, y, z + s * 0.006), facing((0, 0, s)) @ turn((0, 1, 0), 90 if abs(y) > 2 else 0))
                    for k in range(6):
                        o = -0.175 + 0.07 * k
                        bag.put(stud((x + (o if abs(y) > 2 else 0), y + (0 if abs(y) > 2 else o), z + s * 0.008), (0, 0, s), 0.014, (40, 40, 42), "matt"))
                bag.put(box((0.34, 0.16, 0.02), (s * 0.86, -by + 0.35, z + s * 0.012), BRONZE, "tape", 0.004))
        # Housing of the drive that turns the wing, with a collar of foil.
        o = np.array([-0.46 * s, -0.46, s * (bz + 0.052)])
        bag.put(blanket(o, right, (0, 1, 0), 0.92, 0.92, 90 + s, BRONZE, max(detail, 0), puff=0.05, step=0.075))
        bag.put(lathe([(0.235, 0), (0.235, 0.05), (0.20, 0.06), (0.19, 0.13), (0, 0.13)], (28, 14, 8)[detail], ALU, "anodised", (0, 0, s * (bz + 0.05)), (0, 0, s)))

    bag.put(geo_tower(detail))

    # Away from the Earth: ring that sat on the rocket, engine, thrusters, star sensors.
    sides = (48, 24, 12)[detail]
    bag.put(lathe([(0.640, 0.0), (0.640, 0.07), (0.600, 0.085), (0.600, 0.155), (0.625, 0.170), (0.625, 0.195), (0.575, 0.195), (0.575, 0.02)], sides, (202, 196, 176), "cast", (0, by + 0.01, 0)))
    if full:
        for a in np.radians(np.arange(0, 360, 15)):
            bag.put(box((0.016, 0.09, 0.03), (0.635 * np.cos(a), by + 0.05, 0.635 * np.sin(a)), ALU, "cast", 0.004, turn((0, 1, 0), -np.degrees(a))))
    bag.put(lathe([(0.30, 0.02), (0.30, 0.05), (0.13, 0.09), (0.06, 0.10)], (28, 14, 8)[detail], (176, 160, 130), "tape", (0, by, 0)))
    bell = [(0.030, 0.10), (0.030, 0.155), (0.024, 0.175), (0.030, 0.195), (0.066, 0.26), (0.100, 0.34), (0.130, 0.45), (0.150, 0.565), (0.145, 0.565), (0.124, 0.45), (0.094, 0.34), (0.060, 0.26), (0.0, 0.19)]
    bag.put(lathe(bell, (28, 14, 8)[detail], (92, 86, 84), "cast", (0, by, 0), sharp=60))
    if full:
        for a in (0.35, 0.65):  # stiffening bands of the bell
            y = 0.26 + a * 0.3
            bag.put(lathe([(np.interp(y, [0.26, 0.34, 0.45, 0.565], [0.066, 0.1, 0.13, 0.15]) + e, y + k) for e, k in ((0, -0.006), (0.005, -0.004), (0.005, 0.004), (0, 0.006))], 36, (112, 104, 100), "cast", (0, by, 0)))
        for a in (30, 150, 270):  # struts of the engine mount
            c, s_ = np.cos(np.radians(a)), np.sin(np.radians(a))
            bag.put(tube([(0.28 * c, by + 0.03, 0.28 * s_), (0.04 * c, by + 0.16, 0.04 * s_)], 0.009, 6, STEEL, "steel"))
            bag.put(tube(bend([(0.16 * c, by + 0.06, 0.16 * s_ + 0.05), (0.10 * c, by + 0.13, 0.12 * s_ + 0.04), (0.03 * c, by + 0.15, 0.03 * s_)], 0.04), 0.006, 6, COPPER, "copper"))
    if mid:
        for sx in (1, -1):
            for sz in (1, -1):
                at = np.array([sx * 1.02, by + 0.02, sz * 1.20])
                bag.put(box((0.26, 0.11, 0.20), at + (0, 0.05, 0), BRONZE, "tape", 0.02))
                for dz in (-0.05, 0.05):
                    bag.put(thruster(at + (sx * 0.06, 0.11, dz), (sx * 0.35, 1, sz * 0.2), 1.0, detail))
                # A second pair low on the body, looking east and west.
                at = np.array([sx * (bx + 0.04), -by + 0.34, sz * 1.30])
                bag.put(box((0.09, 0.22, 0.16), at, BRONZE, "tape", 0.015))
                bag.put(thruster(at + (sx * 0.045, -0.04, 0), (sx, -0.25, sz * 0.2), 0.9, detail))
                if full:
                    bag.put(thruster(at + (sx * 0.045, 0.06, 0), (sx, 0.15, sz * 0.2), 0.9, detail))
        for dz, tilt in ((-0.16, -0.35), (0.16, 0.35)):  # star sensors with their shades
            at, axis = np.array([-0.98, by + 0.02, dz]), unit((-0.75, 1, tilt))
            bag.put(box((0.20, 0.10, 0.16), at + (0, 0.04, 0), (60, 60, 64), "anodised", 0.01))
            bag.put(lathe([(0.048, 0), (0.050, 0.10), (0.088, 0.27), (0.084, 0.27), (0.046, 0.11), (0, 0.11)], (20, 10, 6)[detail], BLACK, "matt", at + (0, 0.07, 0), axis, 50))
        for sx in (1, -1):  # sun sensors: a plate with two dark windows
            at = np.array([sx * 0.95, by + 0.035, -0.62 * sx])
            bag.put(box((0.12, 0.05, 0.12), at, ALU, "anodised", 0.006))
            bag.put(box((0.075, 0.006, 0.030), at + (0, 0.027, 0.028), BLACK, "glass", 0))
            bag.put(box((0.075, 0.006, 0.030), at + (0, 0.027, -0.028), BLACK, "glass", 0))
    if full:
        # Grounding straps, harness and filling valves that cross the blankets.
        for sx in (1, -1):
            bag.put(box((0.03, 0.26, 0.20), (sx * (bx + 0.035), 1.65, -sx * 1.05), ALU, "anodised", 0.008))
            for k in range(5):
                bag.put(lathe([(0.012, 0), (0.012, 0.03), (0.007, 0.034), (0.007, 0.05), (0, 0.05)], 8, (206, 206, 200), "steel", (sx * (bx + 0.05), 1.56 + k * 0.045, -sx * (1.05 - 0.05 * (k % 2))), (sx, 0, 0)))
            run = [(sx * (bx + 0.03), -1.2, sx * 1.36), (sx * (bx + 0.045), -0.4, sx * 1.38), (sx * (bx + 0.045), 0.9, sx * 1.35), (sx * (bx + 0.045), 1.5, sx * 1.28), (sx * (bx + 0.03), 1.9, sx * 1.22)]
            for k in range(3):
                bag.put(tube(np.array(run) + (sx * 0.004 * (k % 2), 0, 0.017 * k), 0.0085, 5, HARNESS if k else (60, 58, 56), "rubber", caps=False))
            for y in (-0.9, -0.1, 0.5, 1.2):
                bag.put(box((0.012, 0.022, 0.08), (sx * (bx + 0.053), y, sx * 1.375), (150, 132, 104), "tape", 0.003))
    return bag


def geo_tower(detail=0):
    """The frame on the Earth side with the feeds that look back at the reflectors."""
    by = BODY[1] / 2
    tx, ty, tz = TOWER[0] / 2, TOWER[1], TOWER[2] / 2
    full, mid = detail == 0, detail < 2
    n = (10, 6, 4)[detail]
    bag = Bag()
    low, deck = -by, -by - ty
    legs = [(sx * tx, sz * tz) for sx in (1, -1) for sz in (1, -1)]
    bar = lambda p, q, r=0.024: bag.put(tube([p, q], r, n, CARBON, "carbon", caps=False))  # noqa: E731
    for x, z in legs:
        bar((x, low, z), (x, deck, z), 0.030)
        bag.put(box((0.13, 0.05, 0.13), (x, low - 0.03, z), ALU, "cast", 0.01))
        if mid:
            bag.put(box((0.09, 0.09, 0.09), (x, deck + 0.03, z), ALU, "cast", 0.012))
    ring = [legs[0], legs[1], legs[3], legs[2]]
    for (x0, z0), (x1, z1) in zip(ring, ring[1:] + ring[:1]):
        bar((x0, deck + 0.03, z0), (x1, deck + 0.03, z1))
        if mid:
            mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
            bar((x0, low - 0.05, z0), (mx, deck + 0.05, mz), 0.018)
            bar((x1, low - 0.05, z1), (mx, deck + 0.05, mz), 0.018)
    # Deck with blanket on the Earth side.
    bag.put(box((2 * tx - 0.06, 0.035, 2 * tz - 0.06), (0, deck + 0.02, 0), (64, 64, 67), "carbon", 0.006))
    bag.put(blanket((-tx + 0.05, deck, -tz + 0.05), (1, 0, 0), (0, 0, 1), 2 * tx - 0.1, 2 * tz - 0.1, 81, GRAPHITE, detail, puff=0.022))

    for sx in (1, -1):
        for sz in (1, -1):
            feed = np.array([sx * FEED[0], FEED[1], sz * FEED[2]])
            goal = np.array([sx * REACH[0], bowl(sx * REACH[0], sz * REACH[1], sx, sz), sz * REACH[1]])
            axis = unit(goal - feed)
            m = facing(axis)
            # Arms from the tower, block that carries the horns, and the cluster of horns.
            back = feed - axis * 0.34
            bag.put(box((0.44, 0.05, 0.44), back + axis * 0.02, ALU, "anodised", 0.01, m))
            if mid:
                for p in ((sx * tx, deck + 0.20, sz * tz), (sx * tx, low - 0.55, sz * tz), (sx * 0.30, deck + 0.05, sz * tz)):
                    bar(p, back, 0.017)
            a, rows = (0.082, 2) if full else (0.14, 1)
            spots = [(a * (q + r / 2), a * r * np.sqrt(3) / 2) for r in range(-rows, rows + 1) for q in range(-rows, rows + 1) if abs(q + r) <= rows]
            size = (0.040, 0.066, 0.10)[detail]
            for x, z in spots if mid else spots[:1]:
                at = back + m @ (x, 0.045, z)
                bag.put(horn(at, axis, size, 0.30, detail))
            if full:
                bag.put(box((0.42, 0.16, 0.42), back - axis * 0.10, (70, 69, 70), "tape", 0.03, m))
                for x, z in spots[::3]:
                    at = back + m @ (x, -0.18, z)
                    mid_point = np.array([sx * (0.55 - abs(x) * 0.6), low - 0.62 - abs(z) * 0.8, sz * (0.62 + x * 0.6)])
                    foot = np.array([mid_point[0], low - 0.01, mid_point[2]])
                    bag.put(waveguide([at, at - axis * 0.10, mid_point, foot], radius=0.12))
    if mid:
        # Electronics on the deck of the body between the legs.
        for k, (x, z, w, d, h) in enumerate(((-0.35, -0.5, 0.42, 0.55, 0.20), (0.32, 0.42, 0.50, 0.62, 0.16), (-0.30, 0.52, 0.34, 0.40, 0.26), (0.38, -0.48, 0.30, 0.46, 0.14))):
            bag.put(box((w, h, d), (x, low - h / 2 - 0.02, z), ((84, 82, 80), (150, 132, 104))[k % 2], "tape", 0.025))
        # Sensor that looks at the edge of the Earth, small horns, and the antenna for commands.
        bag.put(box((0.20, 0.20, 0.26), (-0.50, deck - 0.11, 0.62), (200, 199, 194), "paint", 0.014))
        bag.put(lathe([(0.062, 0), (0.062, 0.05), (0.054, 0.05), (0.050, 0.012), (0, 0.012)], 16 if full else 8, BLACK, "lens", (-0.50, deck - 0.21, 0.62), (0, -1, 0)))
        bag.put(horn((0.42, deck - 0.02, 0.55), (0, -1, 0), 0.13, 0.34, detail, (206, 204, 198)))
        bag.put(horn((0.40, deck - 0.02, -0.60), (0, -1, 0), 0.085, 0.24, detail, (206, 204, 198)))
        bag.put(tube([(-0.35, deck, -0.50), (-0.35, deck - 0.52, -0.50)], 0.016, 8, (210, 208, 202), "paint"))
        bag.put(lathe([(0.016, 0), (0.075, 0.07), (0.080, 0.075), (0.018, 0.085), (0.018, 0.105), (0.080, 0.115), (0.075, 0.12), (0.02, 0.18), (0, 0.185)], 18 if full else 8, (222, 221, 214), "paint", (-0.35, deck - 0.50, -0.50), (0, -1, 0), 50))
    return bag


def reflector(sx, sz, detail=0):
    """One dish of the high satellite with its stiffener and arm."""
    rows, sides = ((7, 72), (4, 32), (3, 16))[detail]
    cx, cz = sx * REACH[0], sz * REACH[1]
    t = np.linspace(0, 1, rows + 1)[:, None]
    a = np.linspace(0, 2 * np.pi, sides + 1)[None, :]
    bag = Bag()
    proud = -(0.0025, 0.008, 0)[detail]  # seams lie before the face; a coarse face bulges towards the viewer

    def at(r, angle, lift):
        x, z = cx + r * np.cos(angle), cz + r * np.sin(angle)
        y = bowl(x, z, sx, sz)
        n = unit(np.stack(np.broadcast_arrays((x - sx * FEED[0]) / (2 * FOCUS), np.ones_like(x), (z - sz * FEED[2]) / (2 * FOCUS)), -1))
        return np.stack([x, y, z], -1) + n * lift

    # Face, rolled edge and back as one skin of 4 cm.
    face = at(0.02 + t * (DISH_R - 0.035), a, 0.0)
    bag.put(sheet(face, False, (224, 223, 218), "shell", wrap=True))
    if bag.parts[0][1].mean(0)[1] > 0:
        bag = Bag().put(sheet(face, True, (224, 223, 218), "shell", wrap=True))
    if detail < 2:
        # The sunshield over the face is sewn from twelve gores around a round middle piece.
        for k in range(12):
            w = np.pi / 12 + k * np.pi / 6
            line = np.stack([at(q, np.array([w - 0.005 / q, w + 0.005 / q]), proud) for q in np.linspace(0.34, DISH_R - 0.04, 5)])
            g = sheet(line, False, (186, 185, 180), "shell", mat="parts!")
            bag.put(g if g.parts[0][1].mean(0)[1] < 0 else sheet(line, True, (186, 185, 180), "shell", mat="parts!"))
        for q in (0.33, DISH_R - 0.05):
            b = np.linspace(0, 2 * np.pi, (72, 32)[detail] + 1)
            line = np.stack([at(np.full_like(b, q + e), b, proud - 0.0002) for e in (-0.007, 0.007)])
            g = sheet(line, False, (186, 185, 180), "shell", mat="parts!", wrap=True)
            bag.put(g if g.parts[0][1].mean(0)[1] < 0 else sheet(line, True, (186, 185, 180), "shell", mat="parts!", wrap=True))
    if detail == 0:
        for k in range(18):  # clips that hold the shield at the edge
            w = k * np.pi / 9
            bag.put(box((0.05, 0.062, 0.030), at(np.array(DISH_R - 0.012), np.array(w), 0.020), (150, 152, 154), "cast", 0.005, turn((0, 1, 0), -np.degrees(w))).overlay())
    centre = at(np.array(0.0), np.array(0.0), 0.0)
    ring = face[0]
    bag.add(np.vstack([centre, ring]), (0, -1, 0), [(0, i + 1, i + 2) for i in range(sides)], (224, 223, 218), "shell")
    edge = np.array([(DISH_R - 0.015, 0.0), (DISH_R - 0.002, 0.008), (DISH_R, 0.020), (DISH_R - 0.002, 0.034), (DISH_R - 0.015, 0.042)])
    rim = np.stack([at(np.full(sides + 1, r), a[0], h) for r, h in (edge if detail == 0 else edge[::2])])
    g = sheet(rim, False, (206, 204, 198), "shell", wrap=True)
    if np.einsum("ij,ij->i", g.parts[0][1], (rim - np.array(centre)).reshape(-1, 3)).mean() < 0:
        g = sheet(rim, True, (206, 204, 198), "shell", wrap=True)
    bag.put(g)
    rear = at(0.02 + t * (DISH_R - 0.035), a, 0.042)
    g = sheet(rear, False, CARBON, "carbon", wrap=True)
    if g.parts[0][1].mean(0)[1] < 0:
        g = sheet(rear, True, CARBON, "carbon", wrap=True)
    bag.put(g)
    bag.add(np.vstack([at(np.array(0.0), np.array(0.0), 0.042), rear[0]]), (0, 1, 0), [(0, i + 1, i + 2) for i in range(sides)], CARBON, "carbon")

    # Behind it a ring and six ribs of carbon fibre.
    if detail < 2:
        ring_r, height, thick = 0.74, 0.11, 0.030
        steps = 48 if detail == 0 else 18
        b = np.linspace(0, 2 * np.pi, steps + 1)
        for side, r0, r1, flip in ((0, ring_r + thick, ring_r + thick, 1), (1, ring_r - thick, ring_r - thick, -1), (2, ring_r - thick, ring_r + thick, 0)):
            lo = at(np.full(steps + 1, r0), b, 0.04 if side < 2 else 0.04 + height)
            hi = at(np.full(steps + 1, r1), b, 0.04 + height)
            out = np.stack([np.cos(b) * flip, np.full_like(b, 0.0 if flip else 1.0), np.sin(b) * flip], -1)
            bag.add(np.stack([lo, hi]), np.stack([out, out]), quads(2, steps + 1), (58, 59, 62), "carbon")
        for k in range(6):
            w = np.pi / 6 + k * np.pi / 3
            p, q = at(np.array(ring_r + thick), np.array(w), 0.07), at(np.array(DISH_R - 0.10), np.array(w), 0.045)
            bag.put(beam(p, q, 0.022, 0.075, (58, 59, 62), "carbon", 0.004, up=(np.sin(w), 0.01, -np.cos(w))))
            q = at(np.array(0.12), np.array(w), 0.10)
            bag.put(beam(at(np.array(ring_r - thick), np.array(w), 0.10), q, 0.022, 0.07, (58, 59, 62), "carbon", 0.004, up=(np.sin(w), 0.01, -np.cos(w))))

    # Arm: hinge on the body, two joints, main tube and two struts.
    n = (14, 8, 5)[detail]
    root = np.array([sx * (BODY[0] / 2 + 0.10), 0.28, cz])
    hub = at(np.array(0.0), np.array(0.0), 0.16)
    elbow = np.array([sx * (BODY[0] / 2 + 0.62), 0.16, cz])
    bag.put(box((0.16, 0.34, 0.30), root - (sx * 0.02, 0, 0), ALU, "cast", 0.02))
    bag.put(lathe([(0.085, -0.17), (0.085, 0.17), (0.06, 0.18), (0, 0.18)], (20, 10, 6)[detail], (150, 132, 104), "tape", root + (sx * 0.08, 0, 0), (0, 0, 1)))
    line = bend([root + (sx * 0.06, 0, 0), elbow, hub], 0.22, (5, 3, 1)[detail])
    bag.put(tube(line, 0.047, n, CARBON, "carbon"))
    bag.put(lathe([(0.13, -0.05), (0.13, 0.02), (0.085, 0.05), (0.085, 0.11), (0, 0.11)], (20, 10, 6)[detail], ALU, "cast", hub, unit(line[-2] - line[-1])))
    if detail == 0:  # cable to the pointing drive, with clamps
        side = np.array([0, 0.012, 0.052])
        bag.put(tube(line + side, 0.009, 5, (64, 62, 60), "rubber", caps=False))
        for q in line[1:-1:2]:
            bag.put(box((0.03, 0.10, 0.125), q + (0, 0, 0.008), (150, 132, 104), "tape", 0.004))
    if detail < 2:
        for w in (np.pi / 2, -np.pi / 2):
            foot = at(np.array(0.74), np.array(w + (0 if sx > 0 else np.pi)), 0.14)
            bag.put(tube([line[len(line) // 2], foot], 0.018, max(5, n // 2), CARBON, "carbon"))
            bag.put(box((0.07, 0.05, 0.07), foot, ALU, "cast", 0.008))
        for r, w in ((0.28, 0.4), (0.28, 2.5)):
            bag.put(box((0.09, 0.05, 0.09), at(np.array(r), np.array(w), 0.06), ALU, "cast", 0.01))
    return bag


def geo_reflectors(detail=0):
    """The two reflectors in the east; half a turn gives those in the west."""
    return Bag().put(reflector(1, 1, detail)).put(reflector(1, -1, detail))


def solar_panel(width, length, thick, detail, field):
    """One panel of a wing: cells on +y, dark fabric with wiring on −y; lies along +z from the origin."""
    bag = Bag()
    w, l, t = width, length, thick
    bag.put(box((w, t, l), (0, 0, l / 2), (52, 53, 57), "carbon", 0.005 if detail < 2 else 0))
    m = 0.045
    nx, nz = 5, 8
    tw, tl = (w - 2 * m) / nx, (l - 2 * m) / nz
    most = 1.0 if detail < 2 else 9
    if detail < 2:
        bag.put(tiled((-w / 2 + m, t / 2 + 0.0015, m + l - 2 * m), (1, 0, 0), (0, 0, -1), w - 2 * m, l - 2 * m, field, size=(tw, tl), most=most))
        bag.put(tiled((-w / 2 + 0.02, -t / 2 - 0.001, 0.02), (1, 0, 0), (0, 0, 1), w - 0.04, l - 0.04, "back", (66, 67, 71), size=((w - 0.04) / 4, (l - 0.04) / 6)))
    else:
        bag.put(tiled((-w / 2 + m, t / 2 + 0.002, l - m), (1, 0, 0), (0, 0, -1), w - 2 * m, l - 2 * m, field, size=(w - 2 * m, (l - 2 * m) / 2)))
    if detail < 2:
        # Copper strips between the strings of cells, with the points where they are joined.
        for x in (-(w - 2 * m) / 10, (w - 2 * m) * 3 / 10):
            bag.put(strip((0.013, l - 0.16), (x, t / 2 + 0.004, l / 2), (0, 1, 0), (176, 104, 60), "copper"))
            for z in np.linspace(0.12, l - 0.12, 9 if detail == 0 else 5):
                bag.put(strip((0.05, 0.028), (x, t / 2 + 0.005, z), (0, 1, 0), (184, 120, 74), "copper"))
        for z in (0.030, l - 0.030):
            bag.put(strip((w - 0.5, 0.012), (0, t / 2 + 0.002, z), (0, 1, 0), (176, 104, 60), "copper"))
    if detail == 0:
        # Rear: flat cables that collect the current, clamps, diode boards, tape along the edges.
        down, y = (0, -1, 0), -t / 2
        for k in (-1, 1):
            bag.put(strip((0.075, l - 0.10), (k * (w / 2 - 0.24), y - 0.006, l / 2), down, HARNESS, "rubber"))
            bag.put(strip((0.045, l - 0.16), (k * (w / 2 - 0.36), y - 0.006, l / 2), down, (120, 88, 56), "rubber"))
            bag.put(strip((0.05, l - 0.02), (k * (w / 2 - 0.06), y - 0.003, l / 2), down, (150, 122, 84), "tape"))
            for z in np.arange(0.3, l, 0.56):
                bag.put(strip((0.27, 0.030), (k * (w / 2 - 0.30), y - 0.010, z), down, (172, 150, 112), "tape"))
        for z in (0.16, l - 0.16):
            bag.put(strip((w - 0.60, 0.055), (0, y - 0.006, z), down, HARNESS, "rubber"))
            for x in np.arange(-w / 2 + 0.62, w / 2 - 0.5, 0.24):
                bag.put(strip((0.10, 0.045), (x, y - 0.012, z + 0.07 * (1 if z < 1 else -1)), down, (58, 74, 66), "paint"))
    if detail < 2:
        for x in (-0.82, 0.82):
            for z in (0.85, l - 0.85):
                for s in (1, -1):
                    bag.put(lathe([(0.042, 0), (0.042, 0.006), (0.024, 0.006), (0.020, -0.004), (0, -0.004)], 12 if detail == 0 else 6, (176, 176, 172), "cast", (x, s * t / 2, z), (0, s, 0)))
    return bag


def geo_wing(detail=0):
    """The southern wing around the axis it turns about: z runs outwards, cells look to +y."""
    w, l, t = PANEL
    bag = Bag()
    full, mid = detail == 0, detail < 2
    # Shaft, root of the yoke and its two arms.
    sides = (24, 12, 6)[detail]
    bag.put(lathe([(0.0, 0.17), (0.15, 0.17), (0.15, 0.27), (0.11, 0.29), (0.11, 0.40), (0, 0.40)], sides, STEEL, "cast", axis=(0, 0, 1)))
    b = 0.010 if full else (0.008 if mid else 0)
    bag.put(beam((0, 0, 0.34), (0, 0, 1.02), 0.15, 0.09, CARBON, "carbon", b, up=(1, 0, 0)))
    for s in (-1, 1):
        bag.put(beam((s * 0.02, 0, 0.94), (s * 0.94, 0, YOKE - 0.03), 0.10, 0.07, CARBON, "carbon", b, up=(1, 0, 0)))
        if mid:
            bag.put(box((0.16, 0.085, 0.12), (s * 0.94, 0, YOKE - 0.07), ALU, "cast", 0.012))
    if mid:
        bag.put(beam((-0.66, 0, 2.02), (0.66, 0, 2.02), 0.065, 0.045, CARBON, "carbon", b, up=(0, 0, 1)))
        bag.put(box((0.36, 0.075, 0.24), (0, 0, 0.98), ALU, "cast", 0.014))
    if full:
        for s in (-1, 1):  # harness from the drive to the first panel
            for k in range(3):
                o = s * (0.055 + 0.018 * k)
                bag.put(tube(bend([(o, -0.05, 0.36), (o, -0.055, 0.95), (s * 0.88 + o * 0.6, -0.045, YOKE - 0.2), (s * 0.94, -0.03, YOKE + 0.10)], 0.15, 3), 0.008, 5, HARNESS if k else (64, 62, 60), "rubber", caps=False))
            for z in (0.6, 1.3, 1.75, 2.2):
                x = s * 0.06 if z < 1 else s * (0.02 + (z - 0.94) / (YOKE - 0.97) * 0.92 + 0.02)
                bag.put(box((0.10, 0.012, 0.028), (x, -0.052, z), (172, 150, 112), "tape", 0.003))
    # The panels lie almost, but not quite, in one plane, so each catches the light for itself.
    at, tilt = np.array([0, 0, YOKE + 0.03]), [0.30, -0.45, 0.35, -0.20]
    for k in range(PANELS):
        m = turn((1, 0, 0), tilt[k] if mid else 0)
        bag.put(solar_panel(w, l - 0.06, t, detail, "cells"), at, m, 1 + (-0.03, 0.02, 0.0, 0.03)[k])
        end = at + m @ np.array([0, 0, l - 0.06])
        if mid:
            for x in (-1.02, 0, 1.02) if k < PANELS - 1 else ():
                bag.put(box((0.11, 0.055, 0.15), end + (x, -0.006, 0.03), ALU, "cast", 0.010))
                if full:
                    bag.put(tube([end + (x - 0.09, -0.036, 0.03), end + (x + 0.09, -0.036, 0.03)], 0.015, 8, (120, 120, 122), "steel"))
        if full and k < PANELS - 1:
            for x in (-0.62, 0.62):  # wires that make the panels unfold together, and the cable loops
                bag.put(tube(bend([end + (x, -0.028, -0.10), end + (x, -0.075, 0.03), end + (x, -0.028, 0.16)], 0.08, 3), 0.007, 5, HARNESS, "rubber", caps=False))
                bag.put(tube(bend([end + (x * 1.1, -0.028, -0.10), end + (x * 1.1, -0.070, 0.03), end + (x * 1.1, -0.028, 0.16)], 0.08, 3), 0.007, 5, (64, 62, 60), "rubber", caps=False))
        at = end + (0, 0, 0.06)
    return bag


# ── Satellite in the low orbit ─────────────────────────────────────────────────
def slab(outline, y, thick, paint, finish):
    """A flat plate with straight sides; `outline` are the (x, z) corners of a convex shape."""
    p = np.asarray(outline, float)
    n, bag = len(p), Bag()
    fan = [(0, i, i + 1) for i in range(1, n - 1)]
    for s in (-1, 1):
        bag.add(np.stack([p[:, 0], np.full(n, y + s * thick / 2), p[:, 1]], -1), (0, s, 0), fan, paint, finish)
    middle = p.mean(0)
    for a, b in zip(p, np.roll(p, -1, 0)):
        out = np.array([b[1] - a[1], a[0] - b[0]])
        out = out if out @ ((a + b) / 2 - middle) > 0 else -out
        v = [(a[0], y - thick / 2, a[1]), (b[0], y - thick / 2, b[1]), (b[0], y + thick / 2, b[1]), (a[0], y + thick / 2, a[1])]
        bag.add(v, (out[0], 0, out[1]), [(0, 1, 2), (0, 2, 3)], paint, finish)
    return bag


SOOT, SLATE, FILM = (44, 45, 48), (84, 87, 91), (128, 142, 160)


def low_dish(x, z, root, detail=0):
    """A dish of 0.7 m that looks at the Earth, its six-sided plate and its arm."""
    full, mid = detail == 0, detail < 2
    bag = Bag()
    s = (24, 12, 8)[detail]
    r = np.linspace(0, 0.35, (4, 2, 2)[detail] + 1)
    face = [(q, 0.11 * (q / 0.35) ** 2) for q in r]
    prof = face + [(0.354, 0.112)] + [(q, h - 0.010) for q, h in face[::-1]]
    bag.put(lathe(prof, s, SOOT, "matt", (x, 0.205, z), (0, -1, 0), 50))
    corner = np.radians(60 * np.arange(6) + 30)
    bag.put(slab(np.stack([x + 0.41 * np.cos(corner), z + 0.41 * np.sin(corner)], -1), 0.295, 0.025, SLATE, "paint"))
    bag.put(lathe([(0.07, 0), (0.07, 0.08)], 12 if full else 6, SOOT, "matt", (x, 0.205, z)))
    if mid:
        bag.put(lathe([(0, 0.016), (0.095, 0.010), (0.095, 0), (0, -0.004)], 14 if full else 8, (186, 188, 186), "paint", (x, 0.015, z), (0, 1, 0)))
        for k in range(3):
            a = k * 2.094 + 0.5
            bag.put(tube([(x + 0.24 * np.cos(a), 0.152, z + 0.24 * np.sin(a)), (x + 0.06 * np.cos(a), 0.022, z + 0.06 * np.sin(a))], 0.006, 4, SOOT, "matt", caps=False))
    a = np.array([root[0], 0.17, root[1]])
    c = np.array([x, 0.25, z])
    b = a + (c - a) * 0.55
    b[1] = 0.25
    bag.put(beam(a, b, 0.085, 0.075, SOOT, "matt", 0.008 if full else 0))
    bag.put(beam(b, c, 0.085, 0.060, SOOT, "matt", 0.008 if full else 0))
    if mid:
        for q in (a, b):
            bag.put(lathe([(0, -0.055), (0.058, -0.055), (0.058, 0.055), (0, 0.055)], 12 if full else 6, (70, 72, 75), "cast", q))
    return bag


def low_body(detail=0):
    """Body of the low satellite with everything that does not turn. Wings along x, thruster on +z."""
    lx, ly, lz = (c / 2 for c in LOW)
    full, mid = detail == 0, detail < 2
    bag = Bag()
    soft = lambda b: b if full else 0  # noqa: E731
    bag.put(box(LOW, (0, ly, 0), SOOT, "paint", 0.010 if mid else 0))
    # Earth side: a thin light edge, metal strips, and the mirror film over five flat antennas.
    for s in (-1, 1):
        bag.put(box((2 * lx + 0.012, 0.018, 0.020), (0, 0.006, s * lz), ALU, "cast", soft(0.004)))
        bag.put(box((0.020, 0.018, 2 * lz), (s * lx, 0.006, 0), ALU, "cast", soft(0.004)))
    bag.put(strip((0.018, 2 * lz - 0.03), (0, -0.0065, 0), (0, -1, 0), ALU, "cast"))
    for z in (0.69, -0.57):
        bag.put(strip((2 * lx - 0.03, 0.024), (0, -0.0070, z), (0, -1, 0), ALU, "cast"))
    films = [(x, z, 1.28, d - 0.02) for x, z, d in LOW_FIELDS] + [(0.935, -1.305, 0.75, 1.41)]
    for x, z, w, d in films:
        bag.put(box((w, 0.012, d), (x, -0.004, z), FILM, "tape", soft(0.003)))
        if full:  # screws along the fields
            for sx in (-1, 1):
                for q in np.linspace(-d / 2 + 0.08, d / 2 - 0.08, 4):
                    bag.put(stud((x + sx * (w / 2 - 0.02), -0.011, z + q), (0, -1, 0), 0.007, STEEL, "steel"))
    bag.put(box((0.42, 0.09, 1.46), (0.35, -0.045, -1.32), (190, 192, 190), "paint", 0.010 if mid else 0))
    for y, outline in LOW_PLATES:
        bag.put(slab(outline, y, 0.02, (186, 188, 186), "paint"))
        if mid:  # two brackets hold each plate at the body
            z = [p[1] for p in outline if abs(p[0]) < 1.40]
            for q in (0.8 * min(z) + 0.2 * max(z), 0.2 * min(z) + 0.8 * max(z)):
                s = np.sign(outline[0][0])
                bag.put(box((0.14, 0.03, 0.05), (s * 1.39, max(y - 0.025, 0.055), q), SLATE, "cast", soft(0.004)))
    # The side away from the Earth is our own choice: nobody shows it. Ribs, flat covers, the long cylinder.
    if mid:
        for x in (-0.92, -0.47, 0.47, 0.92):
            bag.put(box((0.022, 0.03, 2 * lz - 0.10), (x, 0.112, 0), SLATE, "cast", 0))
        for z in np.linspace(-1.64, 1.64, 5):
            bag.put(box((2 * lx - 0.10, 0.03, 0.022), (0, 0.1115, z), SLATE, "cast", 0))
        for x, z, w, d, h, tone in ((-0.70, 1.22, 0.78, 0.66, 0.09, SLATE), (0.74, 0.98, 0.70, 0.92, 0.07, (62, 64, 68)), (-0.72, -1.05, 0.72, 1.00, 0.07, (62, 64, 68)), (0.70, -0.62, 0.62, 0.56, 0.11, SLATE), (0.76, -1.45, 0.64, 0.50, 0.08, (104, 107, 110))):
            bag.put(box((w, h, d), (x, 0.10 + h / 2, z), tone, "anodised", 0.010 if full else 0))
    n = (14, 8, 6)[detail]
    dome = [(0, -2.38), (0.06, -2.36), (0.09, -2.31), (0.09, 2.31), (0.06, 2.36), (0, 2.38)]
    bag.put(lathe(dome, n, (30, 31, 34), "gloss", (0, 0.12, 0), (0, 0, 1), 50))
    # Both short edges: tubes that join the stack at launch, a beam between them, reaction wheels.
    for s in (-1, 1):
        if mid:
            bag.put(lathe([(0.090, -0.03), (0.115, -0.03), (0.115, 0.03), (0.090, 0.03)], n, SLATE, "cast", (0, 0.12, s * 2.24), (0, 0, 1)))
            bag.put(box((0.97, 0.07, 0.11), (0, 0.075, s * 2.19), SOOT, "matt", soft(0.008)))
            bag.put(box((0.26, 0.06, 0.16), (0, 0.06, s * 2.10), SOOT, "matt", 0))
        for x in (-0.485, 0.485):
            bag.put(lathe([(0, 0.0), (0.06, 0.0), (0.06, 0.28), (0.046, 0.28), (0.046, 0.20), (0, 0.20)], (12, 6, 5)[detail], SOOT, "paint", (x, 0, s * 2.19)))
            if mid:
                bag.put(lathe([(0.044, -0.006), (0.064, -0.006), (0.064, 0.018)], 12 if full else 6, STEEL, "bright", (x, 0, s * 2.19)))
        for sx in (-1, 1):
            axis = unit((sx * 0.28, 1, s * 0.42))
            at = np.array([sx * 0.31, 0.19, s * 2.36])
            bag.put(lathe([(0, -0.05), (0.175, -0.05), (0.175, 0.02), (0.15, 0.05), (0, 0.05)] if full else [(0, -0.05), (0.175, -0.05), (0.175, 0.03), (0, 0.05)], (16, 8, 6)[detail], SLATE, "cast", at, axis))
            if full:
                m = facing(axis)
                for k in range(3):
                    bag.put(box((0.30, 0.016, 0.016), at + 0.052 * axis, (104, 107, 110), "cast", 0, m @ turn((0, 1, 0), 60 * k)))
    # Thruster on its plate, off. Four struts carry it.
    if mid:
        for x in (-1, 1):
            for y in (0.06, 0.20):
                bag.put(beam((x * 0.06, 0.06 + (y - 0.06) * 0.5, 2.20), (x * 0.13, y, 2.62), 0.020, 0.020, SOOT, "matt", 0))
        bag.put(box((0.34, 0.24, 0.03), (0, 0.13, 2.635), SOOT, "matt", 0.012 if full else 0))
        bag.put(lathe([(0.055, 0), (0.055, 0.08), (0.044, 0.08), (0.041, 0.045), (0.026, 0.045), (0.022, 0.075), (0, 0.075)], 18 if full else 8, (206, 200, 186), "matt", (0, 0.13, 2.65), (0, 0, 1)))
        if full:
            bag.put(tube([(0.10, 0.16, 2.65), (0.075, 0.15, 2.73)], 0.008, 6, STEEL, "steel"))
    # Optical terminals: plate, two drums, head with its window, oval plate on the Earth side.
    for x, z in LOW_HEADS:
        s = np.sign(z)
        n = (14, 8, 6)[detail]
        bag.put(box((0.37, 0.17, 0.26), (x, 0.045, z), SOOT, "matt", 0.014 if mid else 0))
        if mid:
            bag.put(box((0.16, 0.025, 0.30), (x, 0.19, z - s * 0.06), SLATE, "cast", soft(0.004)))
            bag.put(box((0.16, 0.09, 0.04), (x, 0.135, s * 2.03), SLATE, "cast", soft(0.004)))
            bag.put(lathe([(0.09, 0.13), (0.09, 0.160), (0.045, 0.160), (0.045, 0.195)], n, (70, 72, 75), "cast", (x, 0, z)))
            hole = (x + 0.09, 0.05, z + s * 0.130)
            bag.put(lathe([(0.055, 0), (0.055, 0.012), (0.041, 0.012), (0.040, 0.004)], n, (120, 123, 126), "cast", hole, (0, 0, s)))
            bag.put(lathe([(0.041, 0.0045), (0, 0.007)], n, (38, 46, 58), "lens", hole, (0, 0, s)))
            a = np.linspace(0, 2 * np.pi, 13 if full else 9)[:-1]
            oval = np.stack([x + 0.135 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.7, z + 0.095 * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.7], -1)
            bag.put(slab(oval, -0.054, 0.028, (176, 178, 177), "cast"))
    # Star trackers: look up and to the side.
    if mid:
        for x, y, z in ((-1.21, 0.17, 2.24), (1.28, 0.13, 2.18)):
            look = unit((np.sign(x) * 0.5, 0.8, 0.45))
            bag.put(lathe([(0, -0.075), (0.04, -0.075), (0.055, -0.06), (0.055, 0.075), (0.047, 0.075), (0.042, -0.02), (0, -0.02)], 14 if full else 7, SOOT, "matt", (x, y, z), look))
            bag.put(beam((x * 0.97, 0.07, 2.02), (x, y - 0.03, z), 0.045, 0.045, SLATE, "cast", 0))
    for (x, z), root in zip(LOW_DISHES, LOW_ARMS):
        bag.put(low_dish(x, z, root, detail))
    # Posts with the drives of the wings.
    for s in (-1, 1):
        bag.put(box((0.10, 0.52, 0.14), (s * LOW_PIVOT[0], 0.33, 0), SLATE, "cast", 0.010 if mid else 0))
        if mid:
            bag.put(box((0.12, 0.08, 0.26), (s * (lx + 0.04), 0.06, 0), SLATE, "cast", soft(0.008)))
            bag.put(lathe([(0.055, 0), (0.055, 0.03), (0, 0.03)], 14 if full else 8, (70, 72, 75), "cast", (s * (LOW_PIVOT[0] + 0.05), ly + LOW_PIVOT[1], 0), (s, 0, 0)))
    return Bag().put(bag, (0, -ly, 0))


def low_wing(detail=0):
    """The wing on +x around the axis of its drive: a thin sheet, cells on +y, on a folding lattice."""
    length, width, gap = LOW_WING
    bag = Bag()
    full, mid = detail == 0, detail < 2
    start = LOW[0] / 2 + gap - LOW_PIVOT[0]
    n = 12 if mid else 4
    step, half, t = length / n, width / 2, 0.012
    fold = np.radians(0.7) if mid else 0  # still a little folded
    for k in range(n):
        up = 1 if k % 2 else -1
        y0, y1 = (0.13 + (0.5 + 0.5 * s * up) * np.sin(fold) * step for s in (-1, 1))
        p, q = np.array([start + k * step + 0.006, y0, 0]), np.array([start + (k + 1) * step - 0.006, y1, 0])
        m = turn((0, 0, 1), np.degrees(np.arctan2(y1 - y0, step)))
        c, l = (p + q) / 2, np.linalg.norm(q - p)
        bag.put(box((l, t, width), c, (186, 187, 182), "shell", 0, m))
        for zz, d in ((half - 0.025, width / 2 - 0.035), (-0.010, width / 2 - 0.035)) if mid else ((half - 0.025, width - 0.05),):
            o = c + m @ np.array([-l / 2 + 0.012, t / 2 + 0.002, zz])
            bag.put(tiled(o, m @ (1, 0, 0), (0, 0, -1), l - 0.024, d, "low-cells", size=((l - 0.024) / (2 if mid else 4), d / (4 if mid else 6)), most=9))
    # Two arms that cross every 3.15 m; they fold together with the sheet and lie under it.
    bag.put(box((0.10, 0.06, 0.16), (0.07, 0, 0), SLATE, "cast", 0.008 if full else 0))
    knees = [1.39 + 3.15 * k for k in range(5)]
    for s in (-1, 1):
        line = [(0.08, 0.0, s * 0.05)] + [(x, 0.0 if i == 0 else 0.085, s * 0.37 * (-1) ** i) for i, x in enumerate(knees)] + [(start + length - 0.2, 0.085, s * 0.10)]
        for p, q in zip(line, line[1:]):
            bag.put(beam(np.array(p) + (0, 0.014 * s, 0), np.array(q) + (0, 0.014 * s, 0), 0.050, 0.022, (62, 64, 68), "matt", 0.004 if full else 0))
        if mid:
            for i, (x, y, z) in enumerate(line[1:-1]):
                bag.put(lathe([(0, -0.022), (0.042, -0.022), (0.042, 0.022), (0, 0.022)], 10 if full else 6, SLATE, "cast", (x, y + 0.014 * s, z)))
    return bag


def low_tiny():
    """The whole satellite in fewer than sixty triangles, for drawing hundreds of them."""
    lx, ly, lz = (c / 2 for c in LOW)
    length, width, gap = LOW_WING
    bag = Bag()
    bag.put(box(LOW, paint=SLATE, finish="cast", bevel=0))
    bag.add([(-1.30, -ly - 0.02, -2.02), (1.30, -ly - 0.02, -2.02), (1.30, -ly - 0.02, 2.02), (-1.30, -ly - 0.02, 2.02)], (0, -1, 0), [(0, 1, 2), (0, 2, 3)], FILM, "tape")
    y = LOW_PIVOT[1] + 0.13
    for s in (-1, 1):
        a, b = s * (lx + gap), s * (lx + gap + length)
        x0 = min(a, b)
        for k in range(3):
            o = (x0 + k * length / 3 + 0.05, y + 0.012, width / 2)
            bag.put(tiled(o, (1, 0, 0), (0, 0, -1), length / 3 - 0.1, width, "low-cells", size=(length / 3 - 0.1, width), most=99))
        bag.add([(x0, y - 0.012, -width / 2), (x0 + length, y - 0.012, -width / 2), (x0 + length, y - 0.012, width / 2), (x0, y - 0.012, width / 2)], (0, -1, 0), [(0, 1, 2), (0, 2, 3)], (186, 187, 182), "shell")
        arm = [(s * lx, 0, -0.10), (s * lx, 0, 0.10), (a, y, 0.10), (a, y, -0.10)]
        for d in (-1, 1):
            bag.add(arm, (0, d, 0), [(0, 1, 2), (0, 2, 3)], (62, 64, 68), "matt")
    return bag


# ── Ground: parts that both sites use ──────────────────────────────────────────
CONCRETE, ASPHALT, ROOF = (206, 203, 194), (122, 122, 119), (176, 174, 167)
WALL, TRIM, DOOR = (222, 219, 209), (150, 154, 155), (128, 137, 140)
STEELWORK = (214, 214, 208)


def block(size, at, paint, field, detail=0, bevel=0.02, cut=None):
    """A block whose sides and top carry a pattern of the shared map; `at` is the middle of its underside."""
    w, h, d = size
    x, y, z = at
    if detail == 2:
        return box(size, (x, y + h / 2, z), paint, "matt", 0)
    bag = box(size, (x, y + h / 2, z), paint, "matt", bevel)
    e, b = 0.0015, bevel
    cut = cut or TILE[field]
    cut = (cut[0] * (2 if detail else 1), cut[1])
    most = max(cut)
    for o, r, u, a, c in (
        ((x - w / 2 + b, y, z + d / 2 + e), (1, 0, 0), (0, 1, 0), w, h), ((x + w / 2 - b, y, z - d / 2 - e), (-1, 0, 0), (0, 1, 0), w, h),
        ((x + w / 2 + e, y, z + d / 2 - b), (0, 0, -1), (0, 1, 0), d, h), ((x - w / 2 - e, y, z - d / 2 + b), (0, 0, 1), (0, 1, 0), d, h),
        ((x - w / 2 + b, y + h + e, z + d / 2 - b), (1, 0, 0), (0, 0, -1), w, d + b),
    ):
        bag.put(tiled(o, r, u, a - 2 * b, c - b, field, paint, size=cut, most=most))
    return bag


def gravel(width, depth, marks, detail=0, seed=1, level=0.0, slope=1.2):
    """The ground of a site: crushed stone, a little uneven, falling away at its edge.
    `marks` are rectangles (x0, z0, x1, z1) near which the shade needs more corners."""
    r = np.random.default_rng(seed)
    step = (2.2, 4.5, 12)[detail]

    def lines(size, k):
        c = np.linspace(-size / 2, size / 2, max(3, round(size / step) + 1)).tolist()
        if detail < 2:
            for m in marks:
                for e, s in ((m[k], -1), (m[k + 2], 1)):
                    c += [e - s * 0.15, e + s * 0.10, e + s * 0.6] if detail == 0 else [e + s * 0.2]
        c += [-size / 2 + slope, size / 2 - slope]  # always: without these two the coarse ground sinks below the land
        c = np.array(sorted(c))
        keep = [c[0]]
        for q in c[1:]:
            if q - keep[-1] > 0.07:
                keep.append(q)
        return np.array(keep)

    x, z = np.meshgrid(lines(width, 0), lines(depth, 1), indexing="ij")
    rim = np.minimum(width / 2 - np.abs(x), depth / 2 - np.abs(z))
    y = level + r.uniform(-0.012, 0.006, x.shape) - 0.40 * np.clip(1 - rim / slope, 0, 1) ** 1.5
    y -= 0.25 * np.clip((0.02 - rim) / 0.02, 0, 1)
    from scipy.ndimage import gaussian_filter

    tone = 1 + 0.05 * gaussian_filter(r.normal(size=x.shape), 1.2) / 0.25
    paint = np.array((232, 228, 219)) * (np.round(tone[..., None] * 40) / 40).clip(0.86, 1.08)
    return sheet(np.stack([x, y, z], -1), False, paint, uv=np.stack([x, z], -1) / GRAVEL_TILE, mat="gravel")


def lids(p, q, detail=0, width=0.5, length=0.75):
    """A cable duct in the ground: concrete lids, one after the other, between two kerbs."""
    p, q = np.array([p[0], 0, p[1]], float), np.array([q[0], 0, q[1]], float)
    total = np.linalg.norm(q - p)
    d = (q - p) / total
    side = np.array([-d[2], 0, d[0]])
    bag = Bag()
    if detail == 2:
        return beam(p + (0, 0.0, 0), q + (0, 0.0, 0), width + 0.1, 0.06, CONCRETE, "matt", 0)
    n = max(1, round(total / (length if detail == 0 else length * 3)))
    r = np.random.default_rng(int(abs(p[0] * 7 + q[2] * 13)) + 3)
    for k in range(n):
        a, b = p + d * (total * k / n + 0.006), p + d * (total * (k + 1) / n - 0.006)
        tone = np.array(CONCRETE) * r.uniform(0.93, 1.02)
        lift = np.array([0, 0.005 + r.uniform(-0.003, 0.004), 0])
        bag.put(beam(a + lift, b + lift, width, 0.05, tone, "matt", 0.008))
        if detail == 0 and k % 2 == 0:  # lifting holes
            for s in (-1, 1):
                bag.put(strip((0.03, 0.08) if abs(d[0]) > 0.5 else (0.08, 0.03), (a + b) / 2 + side * s * 0.12 + (0, 0.032, 0), (0, 1, 0), (66, 66, 64), "matt"))
    for s in (-1, 1):
        o = side * s * (width / 2 + 0.045)
        bag.put(beam(p + o, q + o, 0.07, 0.07, (190, 188, 180), "matt", 0.006))
    return bag


def fence(points, detail=0, height=2.4, spacing=2.7):
    """Posts, chain link, top rail and three wires along a line on the ground."""
    bag = Bag()
    sides = (6, 4, 3)[detail]
    for p, q in zip(points, points[1:]):
        p, q = np.array([p[0], 0, p[1]], float), np.array([q[0], 0, q[1]], float)
        total = np.linalg.norm(q - p)
        d = (q - p) / total
        out = np.array([-d[2], 0, d[0]])
        n = max(1, round(total / spacing)) if detail < 2 else max(1, round(total / 9))
        for k in range(n + 1):
            a = p + d * total * k / n
            thick = 0.032 if k % 6 else 0.042
            if detail < 2 or k in (0, n):
                top = a + (0, height, 0)
                bag.put(tube([a - (0, 0.05, 0), top] + ([top + out * 0.22 + (0, 0.25, 0)] if detail == 0 else []), thick, sides, ZINC, "zinc"))
                if detail == 0:
                    bag.put(lathe([(0.15, 0), (0.15, 0.03), (0.04, 0.06)], 8, CONCRETE, "matt", a))
                    if k % 6 == 0 and 0 < k < n:
                        for s in (-1, 1):
                            bag.put(tube([a + d * s * 1.2 + (0, 0.05, 0), a + (0, height * 0.72, 0)], 0.022, 6, ZINC, "zinc", caps=False))
        # The link repeats every 1.2 m; its picture carries the wires.
        v = np.array([p + (0, 0.05, 0), q + (0, 0.05, 0), q + (0, height - 0.03, 0), p + (0, height - 0.03, 0)])
        uv = np.array([(0, 0), (total, 0), (total, -(height - 0.08)), (0, -(height - 0.08))]) / 1.2
        bag.add(v, out, [(0, 1, 2), (0, 2, 3)], (255, 255, 255), uv=uv, mat="mesh")
        for y in (height - 0.03,) if detail else (height - 0.03, height / 2, 0.06):
            bag.put(tube([p + (0, y, 0), q + (0, y, 0)], 0.021 if y > height - 0.1 else 0.004, 6 if detail == 0 else 3, ZINC, "zinc", caps=False))
        if detail == 0:
            for k in range(3):
                o = out * 0.075 * (k + 1) + (0, height + 0.083 * (k + 1), 0)
                bag.put(tube([p + o, q + o], 0.004, 3, ZINC, "zinc", caps=False))
    return bag


def gate(p, q, detail=0, height=2.3):
    """Two wings of welded bars between stronger posts."""
    p, q = np.array([p[0], 0, p[1]], float), np.array([q[0], 0, q[1]], float)
    d = q - p
    bag = Bag()
    s = (10, 6, 4)[detail]
    for a in (p, q):
        bag.put(tube([a - (0, 0.05, 0), a + (0, height + 0.15, 0)], 0.07, s, TRIM, "paint"))
    for k in range(2):
        a, b = p + d * (0.02 + 0.49 * k), p + d * (0.49 + 0.49 * k)
        for y in (0.14, 1.15, height):
            bag.put(tube([a + (0, y, 0), b + (0, y, 0)], 0.026, s, TRIM, "paint", caps=False))
        for t in (0, 1):
            e = a + (b - a) * t
            bag.put(tube([e + (0, 0.11, 0), e + (0, height + 0.02, 0)], 0.026, s, TRIM, "paint"))
        for t in np.arange(0.05, 1, 0.05 if detail == 0 else 0.12 if detail == 1 else 0.3):
            e = a + (b - a) * t
            bag.put(tube([e + (0, 0.14, 0), e + (0, height, 0)], 0.009, 5 if detail == 0 else 3, TRIM, "paint", caps=False))
    if detail == 0:
        bag.put(box((0.09, 0.30, 0.20), p + d * 0.5 + (0, 1.1, 0), STEEL, "steel", 0.01))
    return bag


def lamp(at, toward, detail=0, height=6.0):
    """A pole with one flat light."""
    s = (12, 7, 4)[detail]
    at, t = np.asarray(at, float), unit((toward[0], 0, toward[1]))
    bag = tube([at, at + (0, height, 0)], [0.075, 0.042], s, ZINC, "zinc")
    top = at + np.array([0, height, 0])
    bag.put(tube([top - (0, 0.05, 0), top + t * 0.45 + (0, 0.06, 0)], 0.026, max(4, s // 2), ZINC, "zinc"))
    m = facing((0, 1, 0)) if detail == 2 else turn((0, 1, 0), np.degrees(np.arctan2(-t[2], t[0])))
    bag.put(box((0.56, 0.07, 0.26), top + t * 0.70 + (0, 0.08, 0), (98, 102, 104), "paint", 0.02 if detail < 2 else 0, m))
    if detail < 2:
        bag.put(box((0.44, 0.008, 0.20), top + t * 0.71 + (0, 0.043, 0), (240, 238, 226), "lamp", 0, m))
        bag.put(box((0.42, 0.28, 0.42), at + (0, 0.04, 0), CONCRETE, "matt", 0.02))
        bag.put(box((0.02, 0.40, 0.09), at + t * 0.072 + (0, 0.95, 0), TRIM, "paint", 0.004, m))
    return bag


def air_unit(at, size=(1.0, 1.3, 0.45), yaw=0, fans=2, detail=0):
    """The outdoor part of an air conditioner: fans behind a guard, louvres at the sides, on feet."""
    w, h, d = size
    bag = Bag()
    body = (214, 213, 206)
    bag.put(box((w, h, d), (0, h / 2 + 0.10, 0), body, "paint", 0.018 if detail < 2 else 0))
    if detail < 2:
        for s in (-1, 1):
            bag.put(box((0.07, 0.10, d + 0.06), (s * (w / 2 - 0.16), 0.05, 0), ZINC, "zinc", 0.006))
            bag.put(tiled((s * (w / 2 + 0.002), 0.20, s * (d / 2 - 0.05)), (0, 0, -s), (0, 1, 0), d - 0.1, h - 0.2, "louvre", body, size=(0.4, 0.4)))
        bag.put(tiled((w / 2 - 0.05, 0.20, -d / 2 - 0.002), (-1, 0, 0), (0, 1, 0), w - 0.1, h - 0.2, "louvre", (190, 190, 184), size=(0.4, 0.4)))
        n = 20 if detail == 0 else 10
        r = min(w * 0.38, (h - 0.12) / fans * 0.44)
        for k in range(fans):
            y = 0.10 + (h - 0.10) * (k + 0.5) / fans + 0.02
            o = np.array([-0.06 * w, y, d / 2])
            bag.put(lathe([(r * 1.08, 0), (r * 1.08, 0.018), (r, 0.018), (r, 0.004), (0, 0.004)], n, (58, 60, 62), "paint", o, (0, 0, 1)))
            bag.put(lathe([(r * 0.26, 0.004), (r * 0.26, 0.016), (0, 0.020)], 10, (90, 92, 94), "paint", o, (0, 0, 1)))
            if detail == 0:
                for b in range(5):  # blades behind the guard
                    a = b * 2 * np.pi / 5 + k
                    e0, e1 = np.array([np.cos(a), np.sin(a), 0]), np.array([np.cos(a + 0.75), np.sin(a + 0.75), 0])
                    q = [o + e0 * r * 0.24 + (0, 0, 0.005), o + e0 * r * 0.93 + (0, 0, 0.005), o + e1 * r * 0.93 + (0, 0, 0.013), o + e1 * r * 0.24 + (0, 0, 0.013)]
                    bag.add(q, (0, 0, 1), [(0, 1, 2), (0, 2, 3)], (104, 107, 109), "paint")
                for rr in np.linspace(0.36, 1, 4) * r:
                    ring = [o + (rr * np.cos(a), rr * np.sin(a), 0.030) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)]
                    bag.put(tube(ring, 0.0035, 3, (200, 200, 194), "paint", closed=True))
                for a in np.arange(0, np.pi, np.pi / 3):
                    e = np.array([np.cos(a), np.sin(a), 0]) * r * 1.02
                    bag.put(tube([o - e + (0, 0, 0.030), o + e + (0, 0, 0.030)], 0.0035, 3, (200, 200, 194), "paint", caps=False))
    return Bag().put(bag, at, turn((0, 1, 0), yaw))


def door(at, out, width=1.0, height=2.1, detail=0, paint=DOOR, leaves=1):
    """A steel door in its frame; `at` is the middle of the sill on the wall."""
    out = unit(out)
    m = np.stack([np.cross((0, 1, 0), out), (0, 1, 0), out], -1)
    bag = Bag()
    b = 0.006 if detail == 0 else 0
    w, h = width, height
    bag.put(box((w + 0.12, h + 0.07, 0.06), (0, h / 2 + 0.03, 0.0), TRIM, "paint", b))
    for k in range(leaves):
        x = (k - (leaves - 1) / 2) * w / leaves
        lw = w / leaves - 0.012
        bag.put(box((lw, h - 0.02, 0.05), (x, h / 2 + 0.01, 0.018), paint, "paint", b))
        if detail == 0:
            side = 1 if k == 0 else -1
            bag.put(box((0.035, 0.20, 0.012), (x + side * (lw / 2 - 0.07), 1.03, 0.047), STEEL, "steel", 0.003))
            bag.put(tube([(x + side * (lw / 2 - 0.07), 1.06, 0.05), (x + side * (lw / 2 - 0.07), 1.06, 0.095), (x + side * (lw / 2 - 0.20), 1.06, 0.095)], 0.010, 6, STEEL, "steel"))
            bag.put(tiled((x - lw * 0.3, 0.22, 0.0445), (1, 0, 0), (0, 1, 0), lw * 0.6, 0.35, "louvre", paint, size=(0.4, 0.4)))
            for y in (0.3, 1.8):
                bag.put(tube([(x - side * lw / 2, y - 0.05, 0.045), (x - side * lw / 2, y + 0.05, 0.045)], 0.011, 6, STEEL, "steel"))
    if detail < 2:
        bag.put(box((w + 0.3, 0.16, 0.9), (0, -0.04, 0.45), CONCRETE, "matt", 0.015 if detail == 0 else 0))
        bag.put(box((0.34, 0.10, 0.10), (0, h + 0.22, 0.05), (226, 225, 218), "lamp", 0.012 if detail == 0 else 0))
    return Bag().put(bag, at, m)


def window(at, out, width, height, detail=0):
    out = unit(out)
    m = np.stack([np.cross((0, 1, 0), out), (0, 1, 0), out], -1)
    bag = Bag()
    b = 0.006 if detail == 0 else 0
    bag.put(box((width, height, 0.02), (0, 0, 0.012), (52, 60, 64), "glass", 0))
    t = 0.05
    for s in (-1, 1):
        bag.put(box((width + t, t, 0.07), (0, s * height / 2, 0.02), TRIM, "paint", b))
        bag.put(box((t, height - t, 0.07), (s * width / 2, 0, 0.02), TRIM, "paint", b))
    if detail < 2:
        for k in range(1, max(1, round(width / 1.1))):
            bag.put(box((0.04, height - t, 0.05), (-width / 2 + width * k / max(1, round(width / 1.1)), 0, 0.02), TRIM, "paint", b))
        bag.put(box((width + 0.14, 0.025, 0.14), (0, -height / 2 - 0.03, 0.06), ALU, "cast", b))
    return Bag().put(bag, at, m)


def shelter(width, height, depth, detail=0):
    """A white equipment room that came on a lorry: sandwich panels in a frame, on two footings.
    Door on +z, air conditioning on +x, cable entry on −x; origin on the ground under its middle."""
    w, h, d = width, height, depth
    foot = 0.28
    bag = Bag()
    b = (0.012, 0.01, 0)[detail]
    for s in (-1, 1):
        bag.put(block((0.5, foot, d - 0.2), (s * (w / 2 - 0.6), -0.04, 0), CONCRETE, "concrete", max(detail, 1)))
    bag.put(box((w, 0.12, d), (0, foot + 0.04, 0), (118, 122, 123), "paint", b))
    body = h - foot - 0.16
    bag.put(block((w - 0.06, body, d - 0.06), (0, foot + 0.10, 0), (228, 227, 220), "paint", detail, 0.015, (1.22, body)))
    if detail < 2:
        for sx in (-1, 1):
            for sz in (-1, 1):
                bag.put(box((0.09, body, 0.09), (sx * (w / 2 - 0.045), foot + 0.10 + body / 2, sz * (d / 2 - 0.045)), (204, 204, 198), "paint", b))
        if detail == 0:
            for sz in (-1, 1):
                for x in np.arange(-w / 2 + 1.22, w / 2 - 0.4, 1.22):
                    bag.put(box((0.035, body, 0.012), (x, foot + 0.10 + body / 2, sz * (d / 2 - 0.027)), (212, 211, 205), "paint", 0.004))
    bag.put(box((w + 0.14, 0.09, d + 0.14), (0, h - 0.045, 0), (200, 200, 194), "paint", b))
    if detail < 2:
        bag.put(box((w + 0.02, 0.035, d + 0.02), (0, h + 0.01, 0), ROOF, "matt", b))
    bag.put(door((-w * 0.22, foot + 0.10, d / 2 - 0.02), (0, 0, 1), 0.95, 2.02, detail))
    if detail < 2:
        bag.put(box((1.25, foot + 0.02, 0.9), (-w * 0.22, foot / 2, d / 2 + 0.45), CONCRETE, "matt", 0.015))
        bag.put(box((1.25, 0.18, 0.34), (-w * 0.22, 0.07, d / 2 + 1.06), CONCRETE, "matt", 0.015))
        for s in (-0.5, 0.5):
            bag.put(air_unit((w / 2 + 0.28, foot + 0.16, s * d * 0.45), (0.86, 1.15, 0.36), 90, 1, detail))
            for e in (-0.3, 0.3):
                bag.put(beam((w / 2, foot + 0.12, s * d * 0.45 + e), (w / 2 + 0.5, foot + 0.12, s * d * 0.45 + e), 0.05, 0.05, ZINC, "zinc", b))
        # Cable entry: plate with bent pipes, and an earthing bar.
        bag.put(box((0.05, 0.62, 0.86), (-w / 2 - 0.01, foot + 0.55, 0), ALU, "cast", b))
        for k in range(5 if detail == 0 else 3):
            z = -0.32 + k * (0.16 if detail == 0 else 0.32)
            bag.put(tube(bend([(-w / 2, foot + 0.62, z), (-w / 2 - 0.22, foot + 0.62, z), (-w / 2 - 0.22, -0.05, z)], 0.16, 4 if detail == 0 else 2), 0.038, 8 if detail == 0 else 5, (70, 71, 73) if k % 2 else (150, 152, 152), "rubber"))
    return bag


def mushroom(at, detail=0, height=0.9):
    """Receiver for time signals on a short pole."""
    at = np.asarray(at, float)
    s = 12 if detail == 0 else 6
    bag = tube([at, at + (0, height, 0)], 0.018, 6, ZINC, "zinc")
    return bag.put(lathe([(0.03, 0), (0.06, 0.015), (0.058, 0.05), (0.03, 0.085), (0, 0.095)], s, WHITE, "paint", at + (0, height, 0)))


# ── Ground station for the high satellite ──────────────────────────────────────
def gateway_ground(detail=0):
    g = layout()["gateway"]
    fx, fz, fh = (g["site"]["fence"][k] for k in ("x", "z", "height"))
    road, places = g["site"]["road"], g["places"]
    marks = [(-3.5, -3.5, 3.5, 3.5)]
    for p in places.values():
        (x, _, z), (w, _, d) = p["at"], p["size"]
        marks.append((x - w / 2, z - d / 2, x + w / 2, z + d / 2))
    z0, z1 = road["z"] - road["width"] / 2, road["z"] + road["width"] / 2
    bag = gravel(*SITE, marks + [(road["from"], z0, 30, z1)], detail)
    # Road into the site with a place to turn, between kerbs, and a strip of pavement to the doors.
    top = 0.035
    paving = [(road["from"], z0, road["to"], z1), (9.0, -1.4, 13.6, z0)]
    for k, (x0, a, x1, b) in enumerate(paving):
        if detail == 2:
            bag.put(box((x1 - x0, 0.06, b - a), ((x0 + x1) / 2, top - 0.03 - 0.002 * k, (a + b) / 2), ASPHALT, "matt", 0))
        else:
            bag.put(tiled((x0, top - 0.002 * k, b), (1, 0, 0), (0, 0, -1), x1 - x0, b - a, "concrete", ASPHALT, size=(2.0, (b - a) / 2)))
            bag.put(box((0.02, 0.35, b - a), (x1, top - 0.18, (a + b) / 2), ASPHALT, "matt", 0))
    def kerb(p, q):
        p, q = np.array([p[0], 0.045, p[1]]), np.array([q[0], 0.045, q[1]])
        n = 1 if detail == 2 else max(1, round(np.linalg.norm(q - p) / (1.0 if detail == 0 else 5)))
        e = (q - p) / np.linalg.norm(q - p) * 0.004
        for i in range(n):
            tone = np.array((198, 196, 188)) * (0.96 + 0.06 * ((i * 7) % 5) / 4)
            bag.put(beam(p + (q - p) * i / n + e, p + (q - p) * (i + 1) / n - e, 0.13, 0.16, tone, "matt", 0.016 if detail == 0 else 0))
    f = road["from"]
    for p, q in (((f, z1 + 0.06), (34, z1 + 0.06)), ((f - 0.06, z0), (f - 0.06, z1)), ((13.7, z0 - 0.06), (34, z0 - 0.06)), ((f, z0 - 0.06), (8.9, z0 - 0.06)), ((8.94, -1.4), (8.94, z0)), ((13.66, -1.4), (13.66, z0)), ((8.94, -1.46), (13.66, -1.46))):
        kerb(p, q)
    # Ducts with lids: antenna – shelter – building – public road, and power from the generator.
    for p, q in (((3.5, -2.2), (4.5, -2.2)), ((9.6, -3.7), (13.75, -3.7)), ((14, -3.45), (14, -8.0)), ((25.0, -14), (29.4, -14)), ((19.6, 14.2), (19.6, z1 + 0.15)), ((19.6, z0 - 0.15), (19.6, -8.0)), ((16.2, 15.5), (18.1, 15.5))):
        bag.put(lids(p, q, detail))
    if detail < 2:
        for x, z in ((14, -3.7), (27.9, -14), (19.6, 8.2)):  # chambers with a round cover
            bag.put(box((1.15, 0.10, 1.15), (x, 0.0, z), CONCRETE, "matt", 0.02))
            bag.put(lathe([(0.36, 0), (0.36, 0.012), (0.33, 0.012), (0.33, 0.006), (0, 0.006)], 24 if detail == 0 else 10, (104, 104, 102), "cast", (x, 0.05, z)))
    # Fence, gate, lamps.
    gz = g["site"]["gate"][2]
    bag.put(fence([(fx, gz + 2.9), (fx, fz), (-fx, fz), (-fx, -fz), (fx, -fz), (fx, gz - 2.9)], detail, fh))
    bag.put(gate((fx, gz - 2.9), (fx, gz + 2.9), detail))
    for at, to in (((-9.5, 0, 12.5), (1, -1)), ((7.0, 0, 9.2), (0, -1)), ((24.8, 0, 9.2), (-0.3, -1)), ((5.6, 0, -9.5), (0.3, 1)), ((-11, 0, -11), (1, 1))):
        bag.put(lamp(at, to, detail))
    if detail < 2:
        for x, z in ((9.3, 12.9), (9.3, 18.1), (21.9, 12.9), (21.9, 18.1), (15.5, 12.9)):  # posts that keep lorries off
            bag.put(lathe([(0.07, 0), (0.07, 0.86), (0.05, 0.92), (0, 0.94)], 12 if detail == 0 else 6, (214, 190, 126), "paint", (x, 0, z)))
            if detail == 0:
                for y in (0.45, 0.72):
                    bag.put(lathe([(0.071, 0), (0.0715, 0.10)], 12, (70, 71, 72), "paint", (x, y, z)))
    if detail == 0:
        # An empty cable drum and a stack of lids, left by the last repair.
        for s in (-1, 1):
            bag.put(lathe([(0.62, -0.03), (0.62, 0.03), (0, 0.03), (0, -0.03)], 24, (186, 164, 132), "matt", (4.2, 0.62, -7.6 + s * 0.38), (0, 0, 1)))
        bag.put(lathe([(0.26, -0.36), (0.26, 0.36)], 16, (172, 150, 120), "matt", (4.2, 0.62, -7.6), (0, 0, 1)))
        for k in range(5):
            bag.put(box((0.74, 0.05, 0.5), (2.9 + 0.02 * (k % 2), 0.045 + 0.055 * k, -7.4 + 0.015 * k), CONCRETE, "matt", 0.008, turn((0, 1, 0), 4 * k)))
    return bag


def gateway_buildings(detail=0):
    g = layout()["gateway"]["places"]
    bag = Bag()
    full, mid = detail == 0, detail < 2
    b = (0.012, 0.01, 0)[detail]
    # Main building: clad walls on a concrete plinth, flat roof behind a low parapet.
    (x, _, z), (w, h, d) = g["building"]["at"], g["building"]["size"]
    s_, n_, e_, w_ = z + d / 2, z - d / 2, x + w / 2, x - w / 2
    bag.put(block((w, 0.45, d), (x, -0.10, z), CONCRETE, "concrete", max(detail, 1)))
    bag.put(block((w - 0.10, h - 0.50, d - 0.10), (x, 0.35, z), WALL, "cladding", detail, 0.02, (1.0, h - 0.50)))
    for zz, dd in ((s_, 1), (n_, -1)):
        bag.put(box((w + 0.06, 0.34, 0.16), (x, h - 0.02, zz - dd * 0.05), TRIM, "paint", b))
    for xx, dd in ((e_, 1), (w_, -1)):
        bag.put(box((0.16, 0.34, d - 0.26), (xx - dd * 0.05, h - 0.02, z), TRIM, "paint", b))
        if mid:
            for zz in (s_ - 0.03, n_ + 0.03):
                bag.put(box((0.12, h - 0.55, 0.12), (xx - dd * 0.03, 0.35 + (h - 0.55) / 2, zz), TRIM, "paint", b))
    bag.put(tiled((w_ + 0.1, h - 0.10, s_ - 0.1), (1, 0, 0), (0, 0, -1), w - 0.2, d - 0.2, "concrete", ROOF, size=(2, 2), most=2 if mid else 9) if mid else box((w - 0.2, 0.02, d - 0.2), (x, h - 0.1, z), ROOF, "matt", 0))
    for wx, ww in ((x - 5.6, 3.2), (x - 1.6, 3.2), (x + 6.2, 2.2)):
        bag.put(window((wx, 2.0, s_ - 0.045), (0, 0, 1), ww, 1.15, detail))
    bag.put(window((w_ + 0.045, 2.0, z + 2.2), (-1, 0, 0), 2.2, 1.15, detail))
    bag.put(door((x + 2.4, 0.12, s_ - 0.03), (0, 0, 1), 1.05, 2.15, detail))
    bag.put(door((w_ + 0.03, 0.12, z - 2.6), (-1, 0, 0), 2.0, 2.5, detail, leaves=2))
    if mid:
        bag.put(box((1.9, 0.10, 1.2), (x + 2.4, 2.62, s_ + 0.55), TRIM, "paint", b))
        for dx in (-0.85, 0.85):
            bag.put(tube([(x + 2.4 + dx, 2.66, s_ + 1.05), (x + 2.4 + dx, 3.3, s_ - 0.04)], 0.014, 6, ZINC, "zinc", caps=False))
        for xx in (w_ + 0.5, e_ - 0.5):  # rain pipes
            bag.put(tube(bend([(xx, h - 0.25, s_ + 0.0), (xx, h - 0.45, s_ + 0.10), (xx, 0.2, s_ + 0.10), (xx, 0.05, s_ + 0.25)], 0.1, 3), 0.045, 8 if full else 5, ZINC, "zinc"))
        for k in range(2):  # grilles of the equipment rooms
            bag.put(tiled((w_ + 0.01, 1.2, z - 5.3 + k * 8.6 - (4.3 if k else 0)), (0, 0, 1), (0, 1, 0), 0.8, 0.8, "louvre", (176, 179, 178), size=(0.8, 0.8)))
        # Air conditioning on the roof, joined by ducts, and the tray that brings the cables.
        for k, (ax, az) in enumerate(((x - 5.2, z - 1.5), (x - 1.8, z - 1.5), (x + 1.6, z - 1.5))):
            bag.put(block((2.2, 1.15, 1.5), (ax, h + 0.10, az), (214, 214, 208), "paint", 1, 0.02, (2.2, 1.5)))
            for zz in (-1, 1):
                bag.put(tiled((ax - zz * 1.0, h + 0.28, az + zz * 0.756), (zz, 0, 0), (0, 1, 0), 2.0, 0.8, "louvre", (196, 197, 192), size=(0.67, 0.4)))
            for dx in (-0.52, 0.52):
                o = (ax + dx, h + 1.25, az)
                bag.put(lathe([(0.44, 0), (0.44, 0.16), (0.40, 0.16), (0.40, 0.05), (0, 0.05)], 24 if full else 10, (120, 123, 124), "paint", o))
                bag.put(lathe([(0.11, 0.05), (0.11, 0.12), (0, 0.13)], 10, (88, 90, 92), "paint", o))
                if full:
                    for q in range(5):
                        a = q * 1.2566 + k
                        e0, e1 = np.array([np.cos(a), 0, np.sin(a)]), np.array([np.cos(a + 0.7), 0, np.sin(a + 0.7)])
                        o_ = np.array(o)
                        bag.add([o_ + e0 * 0.1 + (0, 0.07, 0), o_ + e0 * 0.39 + (0, 0.07, 0), o_ + e1 * 0.39 + (0, 0.11, 0), o_ + e1 * 0.1 + (0, 0.11, 0)], (0, 1, 0), [(0, 1, 2), (0, 2, 3)], (146, 149, 150), "paint")
                    for a in (0, np.pi / 2):
                        e = np.array([np.cos(a), 0, np.sin(a)]) * 0.43
                        bag.put(tube([np.array(o) - e + (0, 0.17, 0), np.array(o) + e + (0, 0.17, 0)], 0.008, 4, STEEL, "steel", caps=False))
            for dx in (-0.8, 0.8):
                bag.put(box((0.12, 0.16, 1.7), (ax + dx, h - 0.02, az), ZINC, "zinc", b))
        bag.put(beam((x - 6.4, h + 0.35, z - 3.0), (x + 3.4, h + 0.35, z - 3.0), 0.55, 0.45, (188, 192, 192), "zinc", b))
        for ax in (x - 5.2, x - 1.8, x + 1.6):
            bag.put(beam((ax, h + 0.35, z - 2.95), (ax, h + 0.45, z - 2.2), 0.6, 0.42, (188, 192, 192), "zinc", b))
        for k, (ax, az) in enumerate(((e_ - 1.2, s_ - 1.0), (e_ - 1.9, s_ - 1.0), (w_ + 0.9, n_ + 0.9))):
            bag.put(mushroom((ax, h - 0.1, az), detail, 0.9 + 0.5 * k))
        bag.put(box((1.1, 0.35, 1.1), (x + 6.0, h + 0.05, z + 1.5), (196, 197, 192), "paint", b))
        bag.put(tube([(e_ - 0.4, h, n_ + 0.4), (e_ - 0.4, h + 4.2, n_ + 0.4)], [0.035, 0.012], 8 if full else 4, ZINC, "zinc"))
    if full:
        # Ladder to the roof with its cage, on the western side.
        o = np.array([w_ - 0.16, 0, z - 4.9])
        for dz in (-0.22, 0.22):
            bag.put(tube([o + (0, 0.2, dz), o + (0, h + 1.05, dz), o + (0.5, h + 1.05, dz), o + (0.5, h + 0.1, dz)], 0.018, 6, ZINC, "zinc"))
        for y in np.arange(0.45, h + 0.2, 0.28):
            bag.put(tube([o + (0, y, -0.22), o + (0, y, 0.22)], 0.011, 5, ZINC, "zinc", caps=False))
        hoop = [(-0.68 * np.sin(t), 0.36 * -np.cos(t)) for t in np.linspace(0, np.pi, 9)]
        for y in np.arange(2.3, h + 1.0, 0.65):
            bag.put(tube([o + (p, y, q) for p, q in hoop], 0.012, 4, ZINC, "zinc", caps=False))
        for k in (2, 4, 6):
            bag.put(tube([o + (hoop[k][0], 2.3, hoop[k][1]), o + (hoop[k][0], h + 1.0, hoop[k][1])], 0.010, 4, ZINC, "zinc", caps=False))
        # Cabinets and a tap with a hose at the wall.
        bag.put(box((0.9, 1.25, 0.35), (x + 4.4, 0.95, s_ + 0.16), (198, 200, 196), "paint", 0.014))
        bag.put(box((0.5, 0.7, 0.22), (x + 5.0 + 0.2, 1.45, s_ + 0.1), (186, 188, 184), "paint", 0.012))
    if mid:
        for k in range(3):  # units of the offices on the ground beside the eastern wall
            bag.put(air_unit((e_ + 0.55, 0.0, z - 3.5 + 1.5 * k), (1.0, 1.3, 0.42), 90, 2, detail))
        bag.put(box((1.1, 0.10, 4.6), (e_ + 0.55, 0.0, z - 2.0), CONCRETE, "matt", b))

    # Shelter next to the antenna; its cable side looks at the pedestal.
    (x, _, z), (w, h, d) = g["shelter"]["at"], g["shelter"]["size"]
    bag.put(shelter(w, h, d, detail), (x, 0, z))
    bag.put(window((x + 1.3, 1.75, z + d / 2 - 0.02), (0, 0, 1), 1.1, 0.8, detail))
    if mid:
        bag.put(mushroom((x + 2.1, h, z - 1.2), detail, 0.5))

    # Generator in a container of the usual size, with exhaust and air grilles.
    (x, _, z), (w, h, d) = g["generator"]["at"], g["generator"]["size"]
    if mid:
        for dx in (-2.3, 2.3):
            bag.put(box((0.6, 0.26, d + 0.4), (x + dx, 0.07, z), CONCRETE, "matt", b))
    bag.put(block((w - 0.10, h - 0.36, d - 0.10), (x, 0.38, z), (186, 192, 188), "cladding", detail, 0.015, (0.5, h - 0.36)))
    for y in (0.29, 0.1 + h):
        bag.put(box((w, 0.16, d), (x, y + (0.0 if y < 1 else -0.08), z), (168, 175, 171), "paint", b))
    if mid:
        for sx in (-1, 1):
            for sz in (-1, 1):
                bag.put(box((0.14, h - 0.2, 0.14), (x + sx * (w / 2 - 0.07), 0.2 + (h - 0.2) / 2, z + sz * (d / 2 - 0.07)), (168, 175, 171), "paint", b))
        for sx, ww in ((-1, 1.9), (1, 1.9)):
            bag.put(tiled((x + sx * (w / 2 - 0.045), 0.65, z + sx * ww / 2), (0, 0, -sx), (0, 1, 0), ww, 1.6, "louvre", (150, 156, 153), size=(0.633, 0.4)))
        for dx in (-1.3, 0.4):
            bag.put(door((x + dx, 0.42, z - d / 2 + 0.04), (0, 0, -1), 0.95, 1.95, 1, (176, 183, 179)))
        bag.put(tube([(x + 1.6, h, z + 0.4), (x + 1.6, h + 0.9, z + 0.4)], 0.085, 14 if full else 7, (120, 116, 112), "cast"))
        bag.put(tube(bend([(x + 1.6, h + 0.85, z + 0.4), (x + 1.6, h + 1.1, z + 0.4), (x + 1.95, h + 1.3, z + 0.4)], 0.15, 3), 0.085, 14 if full else 7, (110, 106, 102), "cast"))
        bag.put(lathe([(0.20, 0), (0.22, 0.03), (0.22, 0.75), (0.20, 0.78), (0.09, 0.80)], 18 if full else 8, (150, 150, 146), "cast", (x + 0.9, h + 0.32, z + 0.4), (-1, 0, 0)))

    # Transformer: tank with cooling fins, oil vessel, ceramic insulators, in a low concrete tray.
    (x, _, z), (w, h, d) = g["transformer"]["at"], g["transformer"]["size"]
    paint = (164, 172, 168)
    if mid:
        for sx in (-1, 1):
            bag.put(box((0.15, 0.42, d + 0.9), (x + sx * (w / 2 + 0.30), 0.10, z), CONCRETE, "matt", 0.015))
            bag.put(box((w + 0.45, 0.42, 0.15), (x, 0.10, z + sx * (d / 2 + 0.375)), CONCRETE, "matt", 0.015))
    bag.put(box((1.5, 1.25, 0.95), (x, 0.95, z), paint, "paint", 0.02 if mid else 0))
    bag.put(box((1.62, 0.06, 1.07), (x, 1.60, z), paint, "paint", b))
    if mid:
        for sz in (-1, 1):
            for k in range(13 if full else 6):
                bag.put(box((0.03 if full else 0.05, 1.0, 0.36), (x - 0.66 + k * (0.11 if full else 0.26), 0.92, z + sz * 0.67), paint, "paint", 0.008 if full else 0))
            bag.put(tube([(x - 0.70, 1.40, z + sz * 0.66), (x + 0.70, 1.40, z + sz * 0.66)], 0.035, 6, paint, "paint"))
        for dx in (-0.6, 0.6):
            bag.put(box((0.14, 0.12, 1.1), (x + dx, 0.26, z), (120, 124, 123), "paint", b))
        bag.put(lathe([(0, -0.55), (0.17, -0.53), (0.19, -0.48), (0.19, 0.48), (0.17, 0.53), (0, 0.55)], 18 if full else 8, paint, "paint", (x + 0.25, 2.12, z - 0.42), (1, 0, 0)))
        for dx in (-0.1, 0.6):
            bag.put(box((0.05, 0.36, 0.2), (x + dx, 1.80, z - 0.42), paint, "paint", b))
        for k, (dx, dz, r, hh) in enumerate([(-0.55 + 0.32 * i, 0.22, 0.055, 0.36) for i in range(3)] + [(0.40 + 0.13 * i, 0.18, 0.035, 0.2) for i in range(3)]):
            rib = [(0.5, 0)] + [(1.0 if j % 2 else 0.62, (j + 1) / 8) for j in range(6)] + [(0.4, 0.98), (0.2, 1.0), (0.2, 1.12), (0, 1.12)]
            bag.put(lathe([(r * a, hh * q) for a, q in rib], 10 if full else 6, (176, 148, 128), "gloss", (x + dx, 1.63, z + dz), sharp=80))
            if full:
                bag.put(tube(bend([(x + dx, 1.63 + hh * 1.1, z + dz), (x + dx, 2.25 + 0.03 * k, z + dz + 0.1), (x + dx * 0.8, 2.2, z + 0.75), (x + dx * 0.6, 0.4, z + 1.02)], 0.25, 3), 0.014, 5, (60, 61, 63), "rubber", caps=False))
    return bag


def gateway_base(detail=0):
    bag = Bag()
    full, mid = detail == 0, detail < 2
    s = (40, 20, 10)[detail]
    b = (0.012, 0.01, 0)[detail]
    bag.put(block((7.0, 0.50, 7.0), (0, -0.30, 0), CONCRETE, "concrete", detail, 0.04, (1.75, 1.75)))
    top, r = 0.20, 0.90
    bag.put(lathe([(1.42, 0), (1.42, 0.16), (1.36, 0.22), (1.0, 0.22)], s, CONCRETE, "matt", (0, top, 0)))
    y0, y1 = top + 0.22, AXIS - 1.28
    bag.put(lathe([(1.18, y0), (1.18, y0 + 0.05), (r, y0 + 0.05), *[(r, y) for y in np.linspace(y0 + 0.45, y1 - 0.4, 7 if mid else 2)], (r, y1 - 0.06), (1.06, y1 - 0.06), (1.06, y1), (0.6, y1)], s, STEELWORK, "paint"))
    if mid:
        for k in range(16 if full else 8):
            a = k * 2 * np.pi / (16 if full else 8)
            c, t = np.cos(a), np.sin(a)
            bag.put(box((0.26, 0.34, 0.018), ((r + 0.13) * c, y0 + 0.20, (r + 0.13) * t), STEELWORK, "paint", 0.003 if full else 0, turn((0, 1, 0), -np.degrees(a))))
            if full:
                for da in (-0.11, 0.11):
                    bag.put(lathe([(0.026, 0), (0.026, 0.045), (0.014, 0.047), (0.014, 0.09), (0, 0.09)], 6, ZINC, "zinc", (1.09 * np.cos(a + da), y0 + 0.05, 1.09 * np.sin(a + da))))
        for y in (2.2, 3.3):  # welded seams
            bag.put(lathe([(r, y - 0.012), (r + 0.007, y), (r, y + 0.012)], s, STEELWORK, "paint"))
    # Two slanted struts to the slab, on the side the dish leans over.
    a0 = np.arctan2(0.723, -0.691)
    for da in (-0.62, 0.62):
        c, t = np.cos(a0 + da), np.sin(a0 + da)
        p, q = np.array([2.95 * c, top + 0.16, 2.95 * t]), np.array([0.86 * c, 3.45, 0.86 * t])
        bag.put(tube([p, q], 0.125, (16, 8, 5)[detail], STEELWORK, "paint"))
        if mid:
            m = turn((0, 1, 0), -np.degrees(a0 + da))
            bag.put(box((0.72, 0.16, 0.62), (2.95 * c, top + 0.06, 2.95 * t), CONCRETE, "matt", 0.02, m))
            bag.put(box((0.46, 0.04, 0.42), (2.95 * c, top + 0.155, 2.95 * t), STEELWORK, "paint", b, m))
            bag.put(box((0.05, 0.5, 0.42), q + (0.05 * c, 0, 0.05 * t), STEELWORK, "paint", b, m))
            if full:
                for u in (-0.17, 0.17):
                    for v in (-0.15, 0.15):
                        bag.put(lathe([(0.026, 0), (0.026, 0.04), (0.013, 0.042), (0.013, 0.08), (0, 0.08)], 6, ZINC, "zinc", np.array([2.95 * c, top + 0.175, 2.95 * t]) + m @ (u, 0, v)))
    # Door into the pedestal and the cables that leave it.
    if mid:
        bag.put(door((r * 0.70, y0 + 0.10, -r * 0.70 - 0.02), (0.7, 0, -0.72), 0.7, 1.75, 1 if full else 2, (196, 197, 192)))
        for k in range(4 if full else 2):
            x = 0.9 + 0.13 * k
            bag.put(tube(bend([(0.7, 1.1 + 0.1 * k, -0.55), (x + 0.2, 1.1 + 0.1 * k, -1.2), (x + 1.4, top + 0.05 + 0.03 * k, -2.0 - 0.06 * k), (3.6, top + 0.04, -2.1 - 0.06 * k)], 0.4, 5 if full else 3), 0.032, 8 if full else 5, (66, 67, 70) if k % 2 else (148, 150, 150), "rubber"))

    # Platform behind the dish and the stairs that lead up to it.
    deck, r0, r1 = 3.42, 0.94, 2.15
    a = np.radians(np.linspace(-90, 62, (20, 10, 5)[detail] + 1))  # from north over east to south-east; angle of (x, z)
    ring = lambda rr, y: np.stack([rr * np.cos(a), np.full_like(a, y), rr * np.sin(a)], -1)  # noqa: E731
    plate = (168, 172, 173)
    n = len(a)
    for y, ny in ((deck, 1), (deck - 0.035, -1)):
        bag.add(np.stack([ring(r0, y), ring(r1, y)]), (0, ny, 0), quads(2, n), plate, "zinc")
    out = np.stack([np.cos(a), 0 * a, np.sin(a)], -1)
    for rr, flip, t0, t1 in ((r1 + 0.01, 1, 0.03, -0.13), (r1 - 0.0, -1, -0.04, -0.13)):
        bag.add(np.stack([ring(rr, deck + t0), ring(rr, deck + t1)]), np.stack([out, out]) * flip, quads(2, n), STEELWORK, "paint")
    if mid:
        for k in range(0, n, 2 if full else 5):  # brackets
            c, t = np.cos(a[k]), np.sin(a[k])
            bag.put(beam((r * c, deck - 0.08, r * t), (r1 * c, deck - 0.08, r1 * t), 0.05, 0.08, STEELWORK, "paint", 0))
            bag.put(beam((r * c, deck - 0.85, r * t), (r1 * 0.93 * c, deck - 0.10, r1 * 0.93 * t), 0.05, 0.05, STEELWORK, "paint", 0))
        rail = [ring(r1 - 0.03, deck + y) for y in (1.08, 0.56)]
        for k, line in enumerate(rail):
            bag.put(tube(line, 0.021 if k == 0 else 0.015, 6 if full else 4, (214, 196, 140), "paint"))
        for k in range(0, n, 2 if full else 3):
            p = ring(r1 - 0.03, deck)[k]
            bag.put(tube([p, p + (0, 1.08, 0)], 0.018, 6 if full else 4, (214, 196, 140), "paint", caps=False))
        end = ring(r0 + 0.05, deck)[-1], ring(r1 - 0.03, deck)[-1]
        for y in (1.08, 0.56):
            bag.put(tube([e + (0, y, 0) for e in end], 0.018, 6 if full else 4, (214, 196, 140), "paint"))
        # Stairs along the northern side, down to the west.
        z0, z1 = -2.06, -1.22
        steps = 16
        foot = np.array([-3.05, top, 0])
        run = np.linspace(0, 1, steps + 1)
        for z in (z0, z1):
            pitch = turn((0, 0, 1), np.degrees(np.arctan2(deck - top, 3.1)))
            bag.put(box((np.hypot(3.1, deck - top), 0.19, 0.045), ((foot[0] - 0.05) / 2, (top + deck) / 2, z), STEELWORK, "paint", 0.004 if full else 0, pitch))
        for t in run[1:-1]:
            bag.put(box((0.23, 0.028, z1 - z0 - 0.05), (foot[0] + 3.07 * t, top + (deck - top) * t, (z0 + z1) / 2), plate, "zinc", 0.004 if full else 0))
        for z in (z0, z1):
            for y, rr in ((0.98, 0.021), (0.52, 0.015)):
                p, q = np.array([foot[0], top + y, z]), np.array([0.0, deck + y, z])
                bag.put(tube([p, q], rr, 6 if full else 4, (214, 196, 140), "paint"))
            for t in np.linspace(0, 1, 5):
                p = np.array([foot[0] * (1 - t), top + (deck - top) * t, z])
                bag.put(tube([p, p + (0, 0.98, 0)], 0.018, 6 if full else 4, (214, 196, 140), "paint", caps=False))
        bag.put(box((0.35, 0.025, z1 - z0 + 0.1), (0.14, deck - 0.02, (z0 + z1) / 2), plate, "zinc", 0))
    else:
        bag.put(beam((-3.05, top, -1.64), (0, deck, -1.64), 0.84, 0.12, plate, "zinc", 0, up=(0, 0, 1)))
        bag.put(tube(ring(r1 - 0.03, deck + 1.05), 0.03, 3, (214, 196, 140), "paint", caps=False))
    return bag


def gateway_azimuth(detail=0):
    """What turns about the vertical axis: bearing, fork, drives. Origin on the elevation axis, dish towards +x."""
    bag = Bag()
    full, mid = detail == 0, detail < 2
    s = (40, 20, 10)[detail]
    b = (0.014, 0.012, 0)[detail]
    bag.put(lathe([(0.98, -1.27), (0.98, -1.17), (1.07, -1.16), (1.07, -1.05), (0.98, -1.04), (0.98, -0.94), (0, -0.94)], s, (150, 153, 154), "cast"))
    bag.put(box((1.9, 0.16, 2.5), (-0.10, -0.90, 0), STEELWORK, "paint", b))
    for z in (-1, 1):
        # Fork arm: a box girder that becomes narrower towards the bearing.
        low, high = (-0.95, 0.75), (-0.30, 0.30)
        q, w = np.array([(low[0], -0.83), (low[1], -0.83), (high[1], 0.0), (high[0], 0.0)]), 0.17
        for side in (-1, 1):
            v = np.array([(x, y, z * 1.08 + side * w) for x, y in q])
            bag.add(v, (0, 0, side), [(0, 1, 2), (0, 2, 3)], STEELWORK, "paint")
        for i, j in ((1, 2), (3, 0)):
            e = np.array([(*q[i], z * 1.08 - w), (*q[j], z * 1.08 - w), (*q[j], z * 1.08 + w), (*q[i], z * 1.08 + w)])
            d = q[j] - q[i]
            bag.add(e, (d[1], -d[0], 0), [(0, 1, 2), (0, 2, 3)], STEELWORK, "paint")
        bag.put(lathe([(0.31, -0.19), (0.31, 0.19), (0.27, 0.21), (0.15, 0.21), (0.15, 0.25), (0, 0.25)], (28, 14, 8)[detail], (190, 191, 186), "paint", (0, 0, z * 1.08), (0, 0, z)))
        if full:
            for k in range(8):
                a = k * np.pi / 4
                bag.put(lathe([(0.022, 0), (0.022, 0.02), (0, 0.022)], 6, ZINC, "zinc", (0.22 * np.cos(a), 0.22 * np.sin(a), z * 1.29), (0, 0, z)))
    if mid:
        # Gearboxes with motors: one for each axis, and a box for the controls.
        bag.put(box((0.44, 0.42, 0.40), (-1.18, -0.82, 0.55), (150, 156, 158), "paint", 0.03))
        bag.put(lathe([(0.15, 0), (0.15, 0.42), (0.13, 0.45), (0, 0.45)], 18 if full else 8, (134, 141, 144), "paint", (-1.18, -0.61, 0.55)))
        bag.put(lathe([(0.11, 0), (0.11, 0.18), (0, 0.18)], 14 if full else 7, (120, 124, 126), "cast", (-1.18, -1.03, 0.55), (0, -1, 0)))
        bag.put(box((0.36, 0.40, 0.46), (-0.78, -0.62, -0.28), (150, 156, 158), "paint", 0.03))
        bag.put(lathe([(0.13, 0), (0.13, 0.40), (0.11, 0.43), (0, 0.43)], 18 if full else 8, (134, 141, 144), "paint", (-0.78, -0.62, -0.50), (0, 0, -1)))
        bag.put(box((0.30, 0.85, 0.66), (-1.12, -0.42, -0.95), (206, 206, 200), "paint", 0.014))
        bag.put(tube(bend([(-1.1, -0.82, -0.75), (-1.0, -0.88, -0.4), (-0.4, -0.80, 0.1), (0, -0.82, 0)], 0.2, 3), 0.03, 7, (66, 67, 70), "rubber"))
    return bag


def dish_x(r):
    return VERTEX + r * r / (4 * BIG_F)


def gateway_elevation(detail=0):
    """What tips: hub, back structure, panels, struts, subreflector, feed. Looks along +x from the elevation axis."""
    bag = Bag()
    full, mid = detail == 0, detail < 2
    s = (44, 22, 12)[detail]
    n = (5, 4, 3)[detail]
    # Shaft, box behind the hub and the hub itself.
    bag.put(tube([(0, 0, -0.92), (0, 0, 0.92)], 0.15, (20, 10, 6)[detail], (172, 174, 173), "cast"))
    bag.put(box((0.80, 0.95, 1.50), (0.10, 0, 0), STEELWORK, "paint", 0.02 if mid else 0))
    bag.put(lathe([(0.9, 0.40), (1.18, 0.40), (1.24, 0.44), (1.24, 1.30), (0.6, 1.34)], s, STEELWORK, "paint", axis=(1, 0, 0)))
    # Toothed sector that the elevation drive grips, and the counterweights.
    sector = np.radians(np.linspace(95, 265, (24, 12, 6)[detail] + 1))
    for z0, z1, flip in ((-0.34, -0.34, -1), (-0.22, -0.22, 1)):
        rim = np.stack([np.cos(sector) * 0.86, np.sin(sector) * 0.86, np.full_like(sector, z0)], -1)
        hub = rim * (0.25, 0.25, 1)
        bag.add(np.stack([hub, rim]), (0, 0, flip), quads(2, len(sector)), (196, 197, 192), "paint")
    edge = np.stack([np.stack([np.cos(sector) * 0.86, np.sin(sector) * 0.86, np.full_like(sector, z)], -1) for z in (-0.34, -0.22)])
    bag.add(edge, np.stack([np.stack([np.cos(sector), np.sin(sector), 0 * sector], -1)] * 2), quads(2, len(sector)), (120, 122, 122), "steel")
    for z in (-0.62, 0.62):
        bag.put(beam((-0.2, 0.15, z), (-1.35, 0.35, z), 0.14, 0.24, STEELWORK, "paint", 0.01 if mid else 0))
    bag.put(box((0.42, 0.62, 1.55), (-1.42, 0.36, 0), (176, 178, 175), "paint", 0.02 if mid else 0))

    # Back structure: 24 trusses with rings between them.
    ribs = (24, 24, 12)[detail]
    thin = 0.030 if mid else 0.045
    front = lambda r: dish_x(r) - 0.10  # noqa: E731
    nodes_f = [(r, front(r)) for r in (1.24, 2.3, 3.35, 4.4, 5.36)]
    nodes_b = [(1.24, 0.50), (2.3, 0.82), (3.35, 1.32), (4.4, 2.02)]
    steel = (206, 206, 200)
    if mid:
        for k in range(ribs):
            a = 2 * np.pi * (k + 0.5) / ribs
            c, t = np.cos(a), np.sin(a)
            P = lambda q: (q[1], q[0] * c, q[0] * t)  # noqa: E731, B023
            for p, q in zip(nodes_f, nodes_f[1:]):
                bag.put(tube([P(p), P(q)], thin, n, steel, "paint", caps=False))
            for p, q in zip(nodes_b, nodes_b[1:] + [nodes_f[-1]]):
                bag.put(tube([P(p), P(q)], thin, n, steel, "paint", caps=False))
            for i in range(1, 4):
                bag.put(tube([P(nodes_f[i]), P(nodes_b[i])], thin * 0.75, n, steel, "paint", caps=False))
                if full:
                    bag.put(tube([P(nodes_f[i]), P(nodes_b[i - 1])], thin * 0.75, n, steel, "paint", caps=False))
            a2 = 2 * np.pi * (k + 1.5) / ribs
            Q = lambda q: (q[1], q[0] * np.cos(a2), q[0] * np.sin(a2))  # noqa: E731, B023
            for q in (nodes_f[2], nodes_f[4], nodes_b[1], nodes_b[3]) if full else (nodes_f[4], nodes_b[2]):
                bag.put(tube([P(q), Q(q)], thin * 0.75, n, steel, "paint", caps=False))
            if full and k % 2 == 0:
                bag.put(tube([P(nodes_b[1]), Q(nodes_b[3])], thin * 0.6, 5, steel, "paint", caps=False))
                bag.put(tube([Q(nodes_b[1]), P(nodes_b[3])], thin * 0.6, 5, steel, "paint", caps=False))
    # Panels in three rings with open joints; each is set a hair differently.
    r_ = np.random.default_rng(4)
    rings = (((0.62, 1.95), 12, 5), ((1.97, 3.60), 24, 5), ((3.62, BIG_R), 48 if full else 24, 5))
    if mid:
        for (r0, r1), count, _ in rings:
            m = 3 if full else 2
            for k in range(count):
                gap = 0.011
                rr = np.linspace(r0, r1, m + 1)
                a0, a1 = 2 * np.pi * k / count, 2 * np.pi * (k + 1) / count
                steps = max(1, round((a1 - a0) / (np.pi / 24))) if full else max(1, round((a1 - a0) / (np.pi / 12)))
                f = np.linspace(0, 1, steps + 1)
                aa = a0 + gap / rr[:, None] / 2 + (a1 - a0 - gap / rr[:, None]) * f
                R = np.broadcast_to(rr[:, None], aa.shape)
                lift = r_.uniform(-0.0015, 0.0015)
                grid = np.stack([dish_x(R) + lift, R * np.cos(aa), R * np.sin(aa)], -1)
                # Older and newer panels, and rain that runs to the lowest point and leaves dirt there.
                low = np.clip(-grid[..., 1] / BIG_R, 0, 1) ** 2 * (0.6 + 0.4 * r_.uniform(0, 1, R.shape))
                tone = np.array((229, 228, 222)) * r_.uniform(0.945, 1.0) * (1 - 0.07 * np.array((0.8, 1, 1.35)) * np.round(low * 8)[..., None] / 8)
                normal = unit(np.stack([np.ones_like(R), -R / (2 * BIG_F) * np.cos(aa), -R / (2 * BIG_F) * np.sin(aa)], -1))
                tip = r_.normal(0, 0.004, 3)
                bag.add(grid, normal + tip, quads(*R.shape), tone.reshape(-1, 3), "shell")
                bag.add(grid - (0.045, 0, 0), -normal, quads(*R.shape), (196, 197, 193), "paint")
                if full:
                    loop = np.concatenate([grid[0], grid[1:, -1], grid[-1, -2::-1], grid[-2::-1, 0]])
                    mid_ = grid.mean((0, 1))
                    v = np.stack([loop, loop - (0.045, 0, 0)])
                    away = loop - mid_
                    away[:, 0] = 0
                    bag.add(v, np.stack([unit(away)] * 2), quads(2, len(loop)), tone.mean((0, 1)) * 0.93, "paint")
        if not full:
            # From afar the sky behind the open joints would flicker; a grey skin behind them gives steady lines.
            rr, aa = np.meshgrid((0.62, 1.285, 1.96, 2.785, 3.61, 4.56, BIG_R - 0.02), np.linspace(0, 2 * np.pi, 25), indexing="ij")
            skin = np.stack([dish_x(rr) - 0.02, rr * np.cos(aa), rr * np.sin(aa)], -1)
            normal = unit(np.stack([np.ones_like(rr), -rr / (2 * BIG_F) * np.cos(aa), -rr / (2 * BIG_F) * np.sin(aa)], -1))
            bag.add(skin, normal, quads(*rr.shape), (150, 150, 146), "matt")
    else:
        rr, aa = np.meshgrid(np.linspace(0.4, BIG_R, 5), np.linspace(0, 2 * np.pi, 25), indexing="ij")
        grid = np.stack([dish_x(rr), rr * np.cos(aa), rr * np.sin(aa)], -1)
        normal = unit(np.stack([np.ones_like(rr), -rr / (2 * BIG_F) * np.cos(aa), -rr / (2 * BIG_F) * np.sin(aa)], -1))
        bag.add(grid, normal, quads(*rr.shape), (234, 233, 228), "shell")
        back = grid - (0.25, 0, 0) * (1 - (rr / BIG_R)[..., None] ** 2)
        bag.add(back - (0.02, 0, 0), -normal, quads(*rr.shape), (186, 187, 183), "paint")
        for k in range(ribs):
            a = 2 * np.pi * k / ribs
            bag.add([(0.50, 1.2 * np.cos(a), 1.2 * np.sin(a)), (front(1.24), 1.2 * np.cos(a), 1.2 * np.sin(a)), (front(5.3), 5.3 * np.cos(a), 5.3 * np.sin(a))], (0, -np.sin(a), np.cos(a)), [(0, 1, 2)], steel, "paint")
            bag.add([(0.50, 1.2 * np.cos(a), 1.2 * np.sin(a)), (front(1.24), 1.2 * np.cos(a), 1.2 * np.sin(a)), (front(5.3), 5.3 * np.cos(a), 5.3 * np.sin(a))], (0, np.sin(a), -np.cos(a)), [(0, 1, 2)], steel, "paint")

    # Feed: cone in the middle with a window of foil, a ring of heaters' pipes around its foot.
    v = VERTEX
    bag.put(lathe([(0.62, v - 0.02), (0.60, v + 0.05), (0.47, v + 0.07), (0.44, v + 0.12), (0.31, v + PHASE - 0.22), (0.31, v + PHASE - 0.10), (0.27, v + PHASE - 0.08), (0.27, v + PHASE), (0, v + PHASE + 0.015)], s, (226, 225, 219), "paint", axis=(1, 0, 0)))
    if mid:
        bag.put(lathe([(0.235, v + PHASE + 0.004), (0.235, v + PHASE + 0.02), (0, v + PHASE + 0.03)], s // 2, (196, 194, 186), "gloss", axis=(1, 0, 0)))
    # Subreflector on four struts.
    sub = [(0.0, 3.575), (0.2, 3.592), (0.4, 3.642), (SUB_R, 3.75)]
    prof = [(r, v + h) for r, h in sub] + [(SUB_R + 0.012, v + 3.76), (SUB_R, v + 3.79), (0.34, v + 3.83), (0.30, v + 3.86), (0.30, v + 4.18), (0.26, v + 4.22), (0, v + 4.22)]
    bag.put(lathe(prof, s, (230, 229, 224), "paint", axis=(1, 0, 0)))
    for k in range(4):
        a = np.pi / 4 + k * np.pi / 2
        c, t = np.cos(a), np.sin(a)
        foot = np.array([dish_x(3.0) - 0.02, 3.0 * c, 3.0 * t])
        head = np.array([v + 4.05, 0.31 * c, 0.31 * t])
        bag.put(tube([foot, head], 0.052, (10, 6, 4)[detail], (224, 223, 217), "paint"))
        if mid:
            bag.put(box((0.03, 0.26, 0.26), foot + (0.012, 0, 0), steel, "paint", 0.006, turn((1, 0, 0), np.degrees(a))))
        if full and k == 0:  # cable along one strut
            o = np.array([0.06, 0.02, 0.0])
            bag.put(tube([foot + o, head + o], 0.012, 5, (70, 71, 73), "rubber", caps=False))
    if full:
        # Ladder rungs to the hub, lightning rods at the rim, junction boxes on the hub.
        for a in (np.pi / 2 - 0.35, np.pi / 2 + 0.35):
            q = np.array([dish_x(5.45), 5.45 * np.sin(a), 5.45 * np.cos(a)])
            bag.put(tube([q, q + (0.30, 0.85 * np.sin(a), 0.85 * np.cos(a))], [0.016, 0.006], 6, ZINC, "zinc"))
        bag.put(box((0.30, 0.45, 0.62), (0.22, -0.05, -0.92 + 0.0), (206, 206, 200), "paint", 0.014))
        bag.put(box((0.42, 0.18, 0.50), (0.15, 0.56, 0.30), (206, 206, 200), "paint", 0.014))
    return bag


# ── Ground station for the low orbit ───────────────────────────────────────────
def dome(detail=0):
    """An antenna under its white cover: foot ring, upright wall in six sections, rounded top."""
    r, h = DOME[0] / 2, DOME[1]
    s = (36, 20, 10)[detail]
    bag = Bag()
    wall = 1.72
    arc = [(r * np.cos(t), wall + (h - wall) * np.sin(t)) for t in np.linspace(0, np.pi / 2, (8, 5, 3)[detail] + 1)]
    bag.put(lathe([(r + 0.045, 0.02), (r + 0.045, 0.10), (r, 0.11), (r, 0.9)] + arc[:-1] + [(0, h)], s, (238, 237, 232), "shell", sharp=40))
    if detail < 2:
        n = 18 if detail == 0 else 10
        bag.put(lathe([(r, wall - 0.035), (r + 0.030, wall - 0.028), (r + 0.030, wall + 0.028), (r - 0.004, wall + 0.035)], s, (228, 227, 222), "shell", sharp=50))
        for k in range(6):  # flanges where the sections meet
            a = k * np.pi / 3
            m = turn((0, 1, 0), -np.degrees(a))
            bag.put(box((0.034, wall - 0.14, 0.050), (r * np.cos(a), 0.11 + (wall - 0.14) / 2, r * np.sin(a)), (228, 227, 222), "shell", 0.008 if detail == 0 else 0, m).overlay())
            if detail == 0:
                t = np.linspace(0, np.pi / 2 - 0.2, 7)
                c = np.array([((r + 0.008) * np.cos(q), wall + (h - wall + 0.008) * np.sin(q), 0) for q in t]) @ m.T
                bag.put(tube(c, 0.015, 4, (230, 229, 224), "shell", caps=False).overlay())
        bag.put(lathe([(0.31, 0), (0.30, 0.062), (0.28, 0.072), (0, 0.084)], n, (230, 229, 224), "shell", (0, h - 0.070, 0)))
        if detail == 0:
            for k in range(12):
                a = (k + 0.5) * np.pi / 6
                bag.put(lathe([(0.018, 0), (0, 0.022)], 5, ZINC, "zinc", ((r + 0.025) * np.cos(a), 0.10, (r + 0.025) * np.sin(a))))
        # Hatch, fan that keeps the cover dry, and the cables.
        m = turn((0, 1, 0), -30)
        bag.put(Bag().put(box((0.05, 0.95, 0.72), (r - 0.012, 0.86, 0), (222, 221, 215), "shell", 0.015), m=m))
        if detail == 0:
            for y in (0.5, 1.2):
                bag.put(Bag().put(box((0.02, 0.10, 0.05), (r + 0.022, y, 0.31), STEEL, "steel", 0.004), m=m))
            bag.put(Bag().put(box((0.03, 0.05, 0.14), (r + 0.026, 0.86, -0.27), STEEL, "steel", 0.006), m=m))
        m = turn((0, 1, 0), 90)
        bag.put(Bag().put(box((0.26, 0.40, 0.42), (r + 0.12, 0.40, 0), (214, 213, 207), "paint", 0.014), m=m))
        if detail == 0:
            bag.put(Bag().put(tiled((r + 0.252, 0.25, 0.16), (0, 0, -1), (0, 1, 0), 0.32, 0.30, "louvre", (200, 200, 194), size=(0.4, 0.4)), m=m))
            for k in range(2):
                foot = (r + 0.14, 0, -0.1 + 0.2 * k)  # straight down into the foundation, through a collar
                bag.put(Bag().put(tube([foot + np.array((0, 0.24, 0)), foot + np.array((0, -0.02, 0))], 0.022, 6, (70, 71, 73), "rubber", caps=False), m=m))
                bag.put(Bag().put(lathe([(0.045, 0), (0.045, 0.03), (0.022, 0.04)], 8, ALU, "cast", foot, (0, 1, 0)), m=m))
    return bag


def yard_domes(detail=0):
    """The northern row; the southern one is the same, turned round."""
    bag = Bag()
    for k, (x, z) in enumerate(DOMES[:4]):
        bag.put(dome(detail), (x, 0.30, z), None, 1 + 0.015 * np.sin(k * 2.4))
    return bag


def yard_ground(detail=0):
    y = layout()["yard"]
    bx, _, bz = y["building"]["at"]
    bw, _, bd = y["building"]["size"]
    marks = [(-8.6, 0.0, 8.6, 2.8), (-8.6, 4.8, 8.6, 7.6), (bx - bw / 2, bz - bd / 2, bx + bw / 2, bz + bd / 2)]
    bag = gravel(YARD[0] + 1.6, YARD[1] + 1.6, marks, detail, 7, 0.0, 0.9)
    half = YARD[0] / 2
    for x, z in DOMES:
        bag.put(block((2.75, 0.50, 2.75), (x, -0.20, z), CONCRETE, "concrete", max(detail, 1), 0.03, (1.4, 1.4)))
    for z in (1.4, 6.2):
        for a, b in ((-5.83, -3.78), (-1.02, 1.02), (3.78, 5.83), (8.58, 8.95)):
            bag.put(lids((a, z), (b, z), detail))
    for p, q in (((9.2, 6.45), (9.2, -2.35)), ((9.45, -2.6), (-1.75, -2.6)), ((-2.0, -2.6), (-2.0, -4.35)), ((1.05, -5.6), (9.7, -5.6))):
        bag.put(lids(p, q, detail))
    # Path from the gate to the door.
    if detail < 2:
        for k in range(7):
            for j in range(2):
                bag.put(box((0.97, 0.06, 0.97), (9.2 - k - 0.0, 0.01, -8.2 + j), np.array(CONCRETE) * (0.95 + 0.05 * ((k + j) % 3) / 2), "matt", 0.01 if detail == 0 else 0))
    f = half - 0.15
    bag.put(fence([(f, -6.3), (f, f), (-f, f), (-f, -f), (f, -f), (f, -8.9)], detail, 2.4, 2.45))
    bag.put(gate((f, -8.9), (f, -6.3), detail))
    for at, to in (((8.6, 0, -4.6), (-0.6, 1)), ((-9.0, 0, 8.9), (1, -0.6)), ((-9.0, 0, -3.2), (1, 0.4))):
        bag.put(lamp(at, to, detail, 5.0))
    return bag


def yard_building(detail=0):
    y = layout()["yard"]
    x, _, z = y["building"]["at"]
    w, h, d = y["building"]["size"]
    bag = Bag()
    # Turned so that its door looks at the domes.
    bag.put(shelter(w, h, d, detail), (x, 0, z))
    if detail < 2:
        b = 0.012 if detail == 0 else 0.01
        bag.put(box((1.2, 0.30, 0.6), (3.3, 0.05, -7.9), CONCRETE, "matt", b))
        bag.put(box((1.1, 1.35, 0.45), (3.3, 0.87, -7.9), (196, 200, 197), "paint", 0.015))
        bag.put(box((1.16, 0.05, 0.52), (3.3, 1.57, -7.9), (186, 190, 187), "paint", b))
        if detail == 0:
            for s in (-1, 1):
                bag.put(box((0.52, 1.22, 0.012), (3.3 + s * 0.268, 0.86, -7.67), (202, 206, 203), "paint", 0.004))
                bag.put(box((0.02, 0.16, 0.02), (3.3 + s * 0.04, 0.95, -7.66), STEEL, "steel", 0.004))
            bag.put(mushroom((x + 2.4, h, z - 0.8), detail, 0.5))
            bag.put(mushroom((x + 1.9, h, z - 0.8), detail, 0.8))
            bag.put(box((0.42, 0.62, 0.22), (x + 1.5, 1.5, z + d / 2 + 0.08), (200, 202, 198), "paint", 0.012))
            bag.put(tube([(x + 1.5, 1.2, z + d / 2 + 0.06), (x + 1.5, 0.0, z + d / 2 + 0.06)], 0.02, 6, ZINC, "zinc"))
    return bag


# ── Shade and file ─────────────────────────────────────────────────────────────
def even(v, faces, light, small=0.30, steps=20):
    """One shade for each part smaller than a hand and a half, and coarse steps for the rest.
    That takes the grain out of the shade and a good part of the colours out of the file."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    # Corners at the same place belong together, although their normals differ.
    _, where = np.unique(np.round(v * 2000).astype(np.int64), axis=0, return_inverse=True)
    f = where.ravel()[faces]
    pair = np.concatenate([f[:, :2], f[:, 1:]])
    n = where.max() + 1
    _, part = connected_components(coo_matrix((np.ones(len(pair)), pair.T), shape=(n, n)), False)
    part = part[where.ravel()]
    count = part.max() + 1
    lo, hi = np.full((count, 3), np.inf), np.full((count, 3), -np.inf)
    np.minimum.at(lo, part, v)
    np.maximum.at(hi, part, v)
    mean = np.bincount(part, light, count) / np.bincount(part, minlength=count)
    out = np.where((hi - lo).max(1)[part] < small, mean[part], light)
    return np.round(out * steps) / steps


def shade(things, ghosts=(), distance=1.2, strength=0.8, samples=64, threads=12, floor=None):
    """Multiplies how open each vertex lies into its colour. `things` is a list of (bag, at, m).

    Returns new arrays per thing and material: position, normal, texture place, colour, faces.
    """
    import bpy

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.render.threads_mode = "FIXED"
    scene.render.threads = threads
    scene.world = bpy.data.worlds.new("world")
    scene.world.light_settings.distance = distance
    scene.render.bake.target = "VERTEX_COLORS"
    white = bpy.data.materials.new("white")
    white.use_nodes = True
    obs, out = [], []

    def place(v, f, at, m):
        # Engine axes to Blender axes: x, -z, y.
        w = (v @ np.asarray(m).T if m is not None else v) + np.asarray(at, float)
        me = bpy.data.meshes.new("m")
        me.from_pydata((w[:, [0, 2, 1]] * (1, -1, 1)).tolist(), [], f.tolist())
        ob = bpy.data.objects.new("m", me)
        scene.collection.objects.link(ob)
        me.materials.append(white)
        return ob

    for bag, at, m in things:
        data = {}
        for mat in sorted({p[5] for p in bag.parts}):
            v, n, uv, col, f = bag.arrays(mat)
            data[mat] = [v, n, uv, col, f]
            if mat == "mesh":
                continue
            ob = place(v, f, at, m)
            ob.visible_shadow = not mat.endswith("!")
            nn = n @ np.asarray(m).T if m is not None else n
            ob.data.polygons.foreach_set("use_smooth", [True] * len(f))
            ob.data.normals_split_custom_set_from_vertices((nn[:, [0, 2, 1]] * (1, -1, 1)).tolist())
            ob.data.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
            obs.append((ob, data, mat))
        out.append(data)
    for bag, at, m in ghosts:
        for mat in bag.materials:
            if mat != "mesh" and any(p[5] == mat for p in bag.parts):
                v, _, _, _, f = bag.arrays(mat)
                place(v, f, at, m)
    if floor is not None:
        place(np.array([(-60, floor, -60), (60, floor, -60), (60, floor, 60), (-60, floor, 60)], float), np.array([(0, 2, 1), (0, 3, 2)]), (0, 0, 0), None)
    for ob, data, mat in obs:
        for o in scene.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        ob.data.color_attributes.active_color = ob.data.color_attributes["shade"]
        bpy.ops.object.bake(type="AO")
        c = np.empty(len(ob.data.vertices) * 4, np.float32)
        ob.data.color_attributes["shade"].data.foreach_get("color", c)
        light = even(*data[mat][::4], 1 - strength * (1 - np.clip(c.reshape(-1, 4)[:, 0], 0, 1)))
        data[mat][3] = data[mat][3] * light[:, None]
    for data in out:
        for mat in [m for m in data if m.endswith("!")]:
            over, under = data.pop(mat), data[mat[:-1]]
            over[4] = over[4] + len(under[0])
            data[mat[:-1]] = [np.concatenate(pair) for pair in zip(under, over)]
    return out


def png(array):
    import io

    from PIL import Image

    s = io.BytesIO()
    Image.fromarray(array).save(s, "png", optimize=True)
    return s.getvalue()


def write_glb(path, nodes, materials):
    """`nodes` is a list of (name, arrays by material, rotation). Arrays that occur twice are stored
    once. Instead of a rotation there may be a list of places (shift, rotation) at which the mesh stands."""
    js = {"asset": {"version": "2.0", "generator": "build_space.py"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "materials": [], "textures": [], "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]}
    blob = bytearray()

    def view(data, target=None):
        while len(blob) % 4:
            blob.append(0)
        js["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), **({"target": target} if target else {})})
        blob.extend(data)
        return len(js["bufferViews"]) - 1

    def accessor(a, kind, component, target, **more):
        js["accessors"].append({"bufferView": view(a.tobytes(), target), "componentType": component, "count": len(a), "type": kind, **more})
        return len(js["accessors"]) - 1

    def texture(name, array):
        js["images"].append({"name": name, "mimeType": "image/png", "bufferView": view(png(array))})
        js["textures"].append({"name": name, "sampler": 0, "source": len(js["images"]) - 1})
        return {"index": len(js["textures"]) - 1}

    index = {}
    for name, m in materials.items():
        pbr = {"metallicFactor": m.get("metal", 1.0), "roughnessFactor": m.get("rough", 1.0)}
        entry = {"name": f"space-{name}", "pbrMetallicRoughness": pbr, **m.get("more", {})}
        maps = m["maps"]
        if "base" in maps:
            pbr["baseColorTexture"] = texture(f"space-{name}-base", maps["base"])
        if "orm" in maps:
            pbr["metallicRoughnessTexture"] = texture(f"space-{name}-orm", maps["orm"])
        if "normal" in maps:
            entry["normalTexture"] = texture(f"space-{name}-normal", maps["normal"])
        index[name] = len(js["materials"])
        js["materials"].append(entry)
    stored = {}
    for name, data, rotation in nodes:
        if id(data) not in stored:
            prims = []
            for mat, (v, n, uv, col, f) in data.items():
                v, uv = v.astype("<f4"), uv.astype("<f4")
                c = np.full((len(v), 4), 255, np.uint8)
                c[:, :3] = np.clip(col * 255 + 0.5, 0, 255)
                small = len(v) < 65536
                prims.append({
                    "attributes": {
                        "POSITION": accessor(v, "VEC3", 5126, 34962, min=v.min(0).tolist(), max=v.max(0).tolist()),
                        "NORMAL": accessor(unit(n).astype("<f4"), "VEC3", 5126, 34962),
                        # Rounded to the pixel where a map repeats: these places cannot be stored in short numbers.
                        "TEXCOORD_0": accessor(np.round(uv * 1024) / 1024 if mat != "parts" else uv, "VEC2", 5126, 34962),
                        "COLOR_0": accessor(c, "VEC4", 5121, 34962, normalized=True),
                    },
                    "indices": accessor(f.ravel().astype("<u2" if small else "<u4"), "SCALAR", 5123 if small else 5125, 34963),
                    "material": index[mat],
                })
            stored[id(data)] = len(js["meshes"])
            js["meshes"].append({"name": name, "primitives": prims})
        js["scenes"][0]["nodes"].append(len(js["nodes"]))
        if rotation and isinstance(rotation[0], tuple):
            first = len(js["nodes"]) + 1
            js["nodes"].append({"name": name, "children": list(range(first, first + len(rotation)))})
            for k, (shift, q) in enumerate(rotation):
                js["nodes"].append({"name": f"{name}.{k}", "mesh": stored[id(data)], "translation": list(shift), "rotation": q})
        else:
            js["nodes"].append({"name": name, "mesh": stored[id(data)], **({"rotation": rotation} if rotation else {})})
    while len(blob) % 4:
        blob.append(0)
    js["buffers"] = [{"byteLength": len(blob)}]
    text = json.dumps(js, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"glTF" + np.array([2, total], "<u4").tobytes() + np.array([len(text)], "<u4").tobytes() + b"JSON" + text + np.array([len(blob)], "<u4").tobytes() + b"BIN\0" + bytes(blob))


AS_IS = [0, 0, 0, 1]
HALF_TURN = [0, 1, 0, 0]  # half a turn about y, as a quaternion x, y, z, w
LEVELS = ("", "-mid", "-low")


def materials():
    return {
        "parts": {"maps": part_maps()},
        "foil": {"maps": foil_maps(), "rough": 0.5, "metal": 0.6},
        "gravel": {"maps": gravel_maps(), "rough": 0.96, "metal": 0.0},
        "mesh": {"maps": mesh_map(), "rough": 0.5, "metal": 0.5, "more": {"alphaMode": "BLEND", "doubleSided": True}},
    }


def satellites(quick=False):
    """Nodes of both satellites in three levels."""
    nodes = []
    n = 24 if quick else 96
    for k, level in enumerate(LEVELS[: 1 if quick else 3]):
        body, dishes, wing = geo_body(k), geo_reflectors(k), geo_wing(k)
        mirror = turn((0, 1, 0), 180)
        a, b, c = shade([(body, (0, 0, 0), None), (dishes, (0, 0, 0), None), (wing, (0, 0, BODY[2] / 2), None)], [(wing, (0, 0, -BODY[2] / 2), mirror), (dishes, (0, 0, 0), mirror)], 1.4, 0.85, n)
        nodes += [(f"geo-body{level}", a, None), (f"geo-reflectors{level}", b, [((0, 0, 0), AS_IS), ((0, 0, 0), HALF_TURN)]), (f"geo-wing-south{level}", c, None), (f"geo-wing-north{level}", c, HALF_TURN)]
        if k < 2:
            body, wing = low_body(k), low_wing(k)
            a, b = shade([(body, (0, 0, 0), None), (wing, (*LOW_PIVOT, 0), None)], [(wing, (-LOW_PIVOT[0], LOW_PIVOT[1], 0), mirror)], 0.5, 0.8, n)
            nodes += [(f"low-body{level}", a, None), (f"low-wing-fore{level}", b, None), (f"low-wing-aft{level}", b, HALF_TURN)]
    tiny = low_tiny()
    nodes.append(("low-satellite-tiny", {m: list(tiny.arrays(m)) for m in tiny.materials}, None))
    return nodes


def ground(quick=False):
    """Nodes of both ground stations in three levels."""
    nodes = []
    n = 24 if quick else 96
    a, e = np.radians(90 - POINT["azimuth"]), POINT["elevation"]
    yaw = turn((0, 1, 0), np.degrees(a))
    tip = yaw @ turn((0, 0, 1), e)
    up = (0, AXIS, 0)
    for k, level in enumerate(LEVELS[: 1 if quick else 3]):
        names = ("ground", "buildings", "base", "azimuth", "elevation")
        bags = [f(k) for f in (gateway_ground, gateway_buildings, gateway_base, gateway_azimuth, gateway_elevation)]
        places = [((0, 0, 0), None)] * 3 + [(up, yaw), (up, tip)]
        done = shade([(b, at, m) for b, (at, m) in zip(bags, places)], (), 2.2, 0.78, n)
        nodes += [(f"gateway-{name}{level}", data, None) for name, data in zip(names, done)]
        names = ("ground", "domes", "building")
        bags = [f(k) for f in (yard_ground, yard_domes, yard_building)]
        shift = (0, 0, DOMES[0][1] + DOMES[-1][1])
        done = shade([(b, (0, 0, 0), None) for b in bags], [(bags[1], shift, turn((0, 1, 0), 180))], 1.6, 0.62, n)
        rows = [((0, 0, 0), AS_IS), (shift, HALF_TURN)]
        nodes += [(f"yard-{name}{level}", data, rows if name == "domes" else None) for name, data in zip(names, done)]
    return nodes


def report(nodes):
    for name, data, places in nodes:
        if places and isinstance(places[0], tuple):
            name += f" x{len(places)}"
        print(f"{name:26}{sum(len(d[4]) for d in data.values()):8} triangles {sum(len(d[0]) for d in data.values()):8} vertices  {', '.join(data)}")


def main():
    quick = "--quick" in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    nodes = []
    if not only or "satellites" in only:
        nodes += satellites(quick)
    if not only or "ground" in only:
        nodes += ground(quick)
    report(nodes)
    target = ROOT / ".work/assets/space.glb" if not only and not quick else ROOT / ".work/part-06/space/test.glb"
    write_glb(target, nodes, materials())
    print(target.name, f"{target.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__" and "--layout" not in sys.argv:
    main()
