"""Models the telecommunications building of "How data travels" with its cutaway and equipment.

Dimensions: data/raw/connectivity/networks.json, choices: research/isp-architecture/modelling-exchange.md.
Run:  .venv/bin/python scripts/assets/build_exchange.py && node scripts/assets/optimize.mjs exchange

Three closed pieces, `cut-yard`, `cut-riser` and `cut-wall`, fill the openings of the section.
Parts whose names begin with `hall` or `rack` can only be seen through them. The frame of a
rack has its origin on the floor in the middle of its front; x runs east, z towards the viewer.
"""

import math
import pathlib
import random
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import travel as t  # noqa: E402
from build_cell import Kit, Package, condenser, ladder, louvre  # noqa: E402

L = t.layout["exchange"]
X0, X1 = L["building"]["x"]
Z0, Z1 = L["building"]["z"]
CX, CZ = (X0 + X1) / 2, (Z0 + Z1) / 2
W, D, ROOF = X1 - X0, Z1 - Z0, L["building"]["roof"]
HALL, RISER, VAULT, PIT = L["hall"], L["riser"], L["vault"], L["pit"]
THICK = 0.35
FLOOR, CEILING = HALL["floor"], HALL["ceiling"]
# Axes of the columns on the south side, and the undersides and tops of the slabs.
AXES = (X0, HALL["x"][0], -196, -190, -184, HALL["x"][1], X1)
SLABS = ((4.4, 4.8), (8.9, 9.3), (13.4, 13.8), (17.6, 18.0))
TILE, FRAME = "tile-sand", "concrete"
RACKS = L["racks"]


# ── Facade ─────────────────────────────────────────────────────────────────────
def strip_window(k, x0, y0, x1, y1, panes=3, depth=0.18):
    """A low band of fixed windows with frosted glass, high in the wall."""
    if k.lod == 2:
        k.quad((x0, y0, 0.03), (x1, y0, 0.03), (x1, y1, 0.03), (x0, y1, 0.03), "glass")
        return
    k.reveal(x0, y0, x1, y1, depth, TILE)
    k.quad((x0, y0, -depth), (x1, y0, -depth), (x1, y1, -depth), (x0, y1, -depth), "glass")
    if k.lod == 0:
        b = 0.045
        for i in range(panes + 1):
            x = x0 + (x1 - x0 - b) * i / panes
            k.box((x, y0, -depth), (x + b, y1, -depth + 0.05), "aluminium", "ntb")
        for y in (y0, y1 - b):
            k.box((x0, y, -depth), (x1, y + b, -depth + 0.052), "aluminium", "new")
        k.box((x0 - 0.05, y0 - 0.06, 0), (x1 + 0.05, y0, 0.06), FRAME, "n")


def bay(k, x0, x1, y0, y1, kind):
    """The outer face of one bay between two columns, in the plane z = 0 of a facade."""
    p = 0.35
    a, b = x0 + p, x1 - p
    mid, half = (x0 + x1) / 2, min(2.3, (b - a) / 2 - 0.25)
    hole = None
    if kind == "window":
        hole = (mid - half, y1 - 1.35, mid + half, y1 - 0.65)
    elif kind == "louvre":
        hole = (mid - half, y0 + 0.9, mid + half, y1 - 0.7)
    elif kind == "gate":
        hole = (mid - 1.9, 0.02, mid + 1.9, 3.5)
    elif kind == "door":
        hole = (mid - 0.95, 0.15, mid + 0.95, 2.45)
    k.wall(a, y0, b, y1, TILE, [hole] if hole and k.lod < 2 else [], 3 if k.lod == 0 else None)
    if not hole:
        return
    u0, v0, u1, v1 = hole
    if kind == "window":
        strip_window(k, *hole)
    elif kind == "louvre":
        if k.lod == 2:
            k.quad((u0, v0, 0.03), (u1, v0, 0.03), (u1, v1, 0.03), (u0, v1, 0.03), "grey")
            return
        k.reveal(*hole, 0.12, TILE)
        with k.at(0, 0, -0.12):
            louvre(k, *hole, max(3, round((v1 - v0) / k.pick(0.2, 0.5))), 0.1)
            if k.lod == 0:
                for i in range(1, 3):
                    x = u0 + (u1 - u0) * i / 3
                    k.box((x - 0.03, v0, 0.02), (x + 0.03, v1, 0.1), "aluminium", "ntb")
    elif kind == "gate":
        z = -0.2 if k.lod < 2 else 0.03
        if k.lod < 2:
            k.reveal(*hole, 0.2, TILE)
        n = k.pick(18, 1, 1)
        if n > 1:
            for i in range(n):
                g = (v1 - v0) / n
                k.box((u0, v0 + g * i, z - 0.02), (u1, v0 + g * (i + 0.88), z + 0.02), "galvanised", "nebw")
        k.quad((u0, v0, z), (u1, v0, z), (u1, v1, z), (u0, v1, z), "grey")
    elif kind == "door":
        z = -0.15 if k.lod < 2 else 0.03
        if k.lod < 2:
            k.reveal(*hole, 0.15, TILE)
            k.box((u0 - 0.5, v1 + 0.25, 0), (u1 + 0.5, v1 + 0.4, 1.3), FRAME, "n", k.pick(0.015, 0))
            k.box((u0 - 0.35, 0, 0), (u1 + 0.35, 0.15, 1.3), "concrete", "nb")
        k.quad((u0, v0, z), (u1, v0, z), (u1, v1, z), (u0, v1, z), "grey")
        if k.lod == 0:
            for s in (-1, 1):
                k.box((mid + s * 0.48 - 0.4, v0 + 0.06, z), (mid + s * 0.48 + 0.4, v1 - 0.08, z + 0.02), "grey", "n")
                k.box((mid + s * 0.1 - 0.015, 1.0, z + 0.02), (mid + s * 0.1 + 0.015, 1.35, z + 0.06), "stainless", "n")


# What each bay of the south side holds, from the ground to the top.
SOUTH = (
    ("plain", "door", "louvre", "louvre", "gate", "plain"),
    ("plain", "window", "window", "window", "window", "plain"),
    ("plain", "window", "window", "window", "window", "plain"),
    ("plain", "louvre", "louvre", "louvre", "louvre", "plain"),
)
EAST = (
    ("louvre", "louvre", "plain", "plain"),
    ("plain", "window", "window", "plain"),
    ("plain", "window", "window", "plain"),
    ("plain", "louvre", "louvre", "plain"),
)


def storeys():
    """Lower and upper edge of the walls between the slabs."""
    return ((0, SLABS[0][0]), (SLABS[0][1], SLABS[1][0]), (SLABS[1][1], SLABS[2][0]), (SLABS[2][1], SLABS[3][0]))


def pier(k, x, y0, y1, caps="tb"):
    k.box((x - 0.35, y0, 0), (x + 0.35, y1, 0.14), FRAME, "n" + caps)


def shell(k):
    """Everything of the building that stays when the section opens."""
    hall = (HALL["x"][0], FLOOR, HALL["x"][1], CEILING)
    riser = (RISER["x"][0], RISER["floor"], RISER["x"][1], RISER["ceiling"])
    with k.at(0, 0, Z1):
        for level, (y0, y1) in enumerate(storeys()):
            for i, kind in enumerate(SOUTH[level]):
                a, b = AXES[i], AXES[i + 1]
                inside = (level == 1 and hall[0] <= a and b <= hall[2]) or (level == 0 and riser[0] <= a and b <= riser[2])
                if not inside:
                    bay(k, a, b, y0, y1, kind)
            for x in AXES:
                if level == 1 and hall[0] <= x <= hall[2]:
                    continue
                if level == 0 and riser[0] <= x <= riser[2]:
                    continue
                q = min(max(x, X0 + 0.35), X1 - 0.35)
                pier(k, q, y0, y1)
        for y0, y1 in SLABS:
            k.box((X0 - 0.14, y0, 0), (X1 + 0.14, y1, 0.18), FRAME, "n")
        # What the section lays bare: walls, slabs and columns are solid.
        for (a, y0, b, y1), low in ((hall, 1), (riser, 0)):
            q = THICK
            k.quad((a, y1, -q), (b, y1, -q), (b, y1, 0.14), (a, y1, 0.14), "section")
            k.quad((a, y0, 0.14), (b, y0, 0.14), (b, y0, -q), (a, y0, -q), "section")
            for x, s in ((a, 1), (b, -1)):
                o = 0.35 * s
                # Half of the column at the edge of the opening was taken away with the wall.
                k.box((x - o if s > 0 else x, y0, 0), (x if s > 0 else x - o, y1, 0.14), FRAME, "ntbe" if s > 0 else "ntbw")
                face = [(x, y0, 0.14), (x, y0, -q), (x, y1, -q), (x, y1, 0.14)]
                k.add(face, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "section")
    with k.at(X1, 0, CZ, 90):
        for level, (y0, y1) in enumerate(storeys()):
            for i, kind in enumerate(EAST[level]):
                bay(k, -D / 2 + 6 * i, -D / 2 + 6 * (i + 1), y0, y1, kind)
            for i in range(5):
                x = -D / 2 + 6 * i
                pier(k, min(max(x, -D / 2 + 0.35), D / 2 - 0.35), y0, y1)
        for y0, y1 in SLABS:
            k.box((-D / 2, y0, 0), (D / 2 + 0.14, y1, 0.18), FRAME, "nw")
    for turn, across, at in ((180, W, (CX, 0, Z0)), (270, D, (X0, 0, CZ))):
        with k.at(*at, turn):
            k.wall(-across / 2, 0, across / 2, SLABS[3][0], TILE)
            for y0, y1 in SLABS if k.lod < 2 else SLABS[3:]:
                k.box((-across / 2 - 0.14, y0, 0), (across / 2 + 0.14, y1, 0.18), FRAME, "n")
            if k.lod == 0:
                for i in range(1, round(across / 6)):
                    pier(k, -across / 2 + 6 * i, 0, SLABS[3][0])
    # Roof: parapet with its coping, waterproof floor, stair tower.
    top, p = ROOF + 1.0, 0.18
    k.floor(X0 + p, Z0 + p, X1 - p, Z1 - p, ROOF, "concrete", k.pick(3, 8))
    for cx, cz, turn, across in ((CX, Z1, 0, W), (X1, CZ, 90, D), (CX, Z0, 180, W), (X0, CZ, 270, D)):
        with k.at(cx, 0, cz, turn):
            s = across / 2
            k.wall(-s, ROOF, s, top, TILE)
            with k.at(0, 0, -p, 180):
                k.wall(-s + p, ROOF, s - p, top, "plaster")
            k.box((-s - 0.05, top, -p - 0.04), (s + 0.05, top + 0.08, 0.05), FRAME, "ew" if turn % 180 else "")
    a, b, c, d, h = X0 + 1.2, Z0 + 1.2, X0 + 7.4, Z0 + 6.4, 3.1
    for cx, cz, turn, across in (((a + c) / 2, d, 0, c - a), (c, (b + d) / 2, 90, d - b), ((a + c) / 2, b, 180, c - a), (a, (b + d) / 2, 270, d - b)):
        with k.at(cx, ROOF, cz, turn):
            s = across / 2
            hole = (0.6, 0.15, 1.6, 2.25)
            k.wall(-s, 0, s, h, TILE, [hole] if turn == 0 and k.lod < 2 else [], 1.6 if k.lod == 0 else None)
            if turn == 0 and k.lod < 2:
                k.reveal(*hole, 0.12, TILE)
                k.quad((0.6, 0.15, -0.12), (1.6, 0.15, -0.12), (1.6, 2.25, -0.12), (0.6, 2.25, -0.12), "grey")
                k.box((0.3, 2.45, 0), (1.9, 2.57, 0.9), FRAME, "n")
            if turn == 90 and k.lod < 2:
                louvre(k, -1.2, 1.4, 0.8, 2.4, k.pick(8, 3), 0.06)
    k.box((a - 0.12, ROOF + h, b - 0.12), (c + 0.12, ROOF + h + 0.18, d + 0.12), FRAME, "", k.pick(0.015, 0))
    if k.lod == 2:
        return
    # Pipes of the cooling plant: from the units to the tower, on supports.
    n = k.pick(8, 5)
    for i, r in enumerate((0.11, 0.11, 0.06)):
        z = Z0 + 8.6 + 0.34 * i
        k.cable([(X0 + 5.2 + 0.3 * i, ROOF + 0.0, Z0 + 7.2), (X0 + 5.2 + 0.3 * i, ROOF + 0.5, Z0 + 7.2), (X0 + 5.2 + 0.3 * i, ROOF + 0.5, z), (X1 - 3.4, ROOF + 0.5, z)], 0.2, r, "galvanised", n, k.pick(2, 1), "q")
    if k.lod == 0:
        for i in range(7):
            x = X0 + 7.6 + 2.9 * i
            k.box((x - 0.06, ROOF, Z0 + 8.4), (x + 0.06, ROOF + 0.38, Z0 + 9.5), "galvanised", "b")
        for i in range(1, 5):
            k.box((X0 + W * i / 5 - 0.04, ROOF, Z0 + 0.4), (X0 + W * i / 5 + 0.04, ROOF + 0.01, Z1 - 0.4), "concrete-dark", "bns")
        for x, z in ((-181, -17.5), (-193.5, -18), (-200, -22)):
            with k.at(x, ROOF, z):
                k.lathe([(0.08, 0), (0.08, 0.7), (0.15, 0.74), (0.15, 0.82), (0, 0.9)], "white-matte", 7)
    # Pipes of the split units, up the east wall.
    for z in (-21.6, -30.6):
        for i in range(k.pick(3, 1)):
            x = X1 + 0.05
            k.rod((x, SLABS[1][1] + 0.1, z + 0.09 * i), (x, SLABS[3][0], z + 0.09 * i), 0.03, "white-matte", k.pick(6, 4), "")
            k.rod((x, SLABS[0][1] + 0.1, z + 0.09 * i), (x, SLABS[1][0], z + 0.09 * i), 0.03, "white-matte", k.pick(6, 4), "")


def cut_wall(k):
    """The wall in front of the hall: outer face, inner face, and its cut edges."""
    a, b = HALL["x"]
    with k.at(0, 0, Z1):
        for i in range(1, 5):
            bay(k, AXES[i], AXES[i + 1], FLOOR, CEILING, SOUTH[1][i])
        for x in AXES[2:5]:
            pier(k, x, FLOOR, CEILING)
        k.box((a, FLOOR, 0), (a + 0.35, CEILING, 0.14), FRAME, "ntbw")
        k.box((b - 0.35, FLOOR, 0), (b, CEILING, 0.14), FRAME, "ntbe")
        edges(k, a, FLOOR, b, CEILING)


def edges(k, a, y0, b, y1):
    """Back and rim of a piece of wall that was sawn out between a and b."""
    with k.at((a + b) / 2, 0, -THICK, 180):
        k.wall(-(b - a) / 2, y0, (b - a) / 2, y1, "plaster")
    q, o = -THICK, 0.14
    for x, s in ((a, -1), (b, 1)):
        face = [(x, y0, o), (x, y0, q), (x, y1, q), (x, y1, o)]
        k.add(face, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "section")
    k.quad((a, y0, q), (b, y0, q), (b, y0, o), (a, y0, o), "section")
    k.quad((a, y1, o), (b, y1, o), (b, y1, q), (a, y1, q), "section")


def cut_riser(k):
    a, b = RISER["x"]
    y0, y1 = RISER["floor"], RISER["ceiling"]
    with k.at(0, 0, Z1):
        for i in range(2, 4):
            bay(k, AXES[i], AXES[i + 1], y0, y1, SOUTH[0][i])
        pier(k, -190, y0, y1)
        k.box((a, y0, 0), (a + 0.35, y1, 0.14), FRAME, "ntbw")
        k.box((b - 0.35, y0, 0), (b, y1, 0.14), FRAME, "ntbe")
        edges(k, a, y0, b, y1)


# ── Ground ─────────────────────────────────────────────────────────────────────
LOT = L["lot"]
# Layers of the ground, from the paving down: lower edge and finish.
LAYERS = ((-0.12, "paving"), (-0.45, "gravel"), (-1.7, "soil"), (None, "soil-deep"))
YARD = 0.0


def layered(k, x0, x1, bottom):
    """A cut through the ground in the plane z = 0, with its layers."""
    top = YARD
    for low, finish in LAYERS:
        low = bottom if low is None else max(low, bottom)
        k.wall(x0, low, x1, top, "section" if finish == "paving" else finish, step=k.pick(1.6, None, None))
        top = low


def yard(k):
    """The yard with its wall and gate, and the pit that shows the ducts."""
    (a, b), (c, d) = LOT["x"], LOT["z"]
    (px0, px1), (pz0, pz1), deep = PIT["x"], PIT["z"], PIT["bottom"]
    holes = [(X0, Z0, X1, Z1), (px0, pz0, px1, pz1)]
    k.floor(a, c, b, d, YARD, "paving", k.pick(4, None, None), holes)
    # Sides and floor of the pit.
    with k.at((px0 + px1) / 2, 0, pz1, 180):
        layered(k, -(px1 - px0) / 2, (px1 - px0) / 2, deep)
    for x, turn in ((px0, 90), (px1, 270)):
        with k.at(x, 0, (pz0 + pz1) / 2, turn):
            layered(k, -(pz1 - pz0) / 2, (pz1 - pz0) / 2, deep)
    k.floor(px0, pz0, px1, pz1, deep, "soil-deep", k.pick(1.6, None, None))
    # Boundary wall towards the street, with a sliding gate.
    z, gate = d - 0.35, (-183.5, -178.3)
    h = 1.9
    for x0, x1 in ((a, gate[0]), (gate[1], b)):
        k.box((x0, 0, z - 0.1), (x1, h, z + 0.1), TILE, "b")
        k.box((x0 - 0.02, h, z - 0.14), (x1 + 0.02, h + 0.07, z + 0.14), FRAME, "b")
    for x in (a, b):
        k.box((x - 0.1, 0, Z1), (x + 0.1, h, z), TILE, "bns")
        if k.lod < 2:
            k.box((x - 0.14, h, Z1), (x + 0.14, h + 0.07, z), FRAME, "bns")
    for x in gate:
        k.box((x - 0.2, 0, z - 0.2), (x + 0.2, h + 0.3, z + 0.2), FRAME, "b", k.pick(0.015, 0, 0))
    if k.lod == 2:
        k.quad((gate[0], 0.1, z), (gate[1], 0.1, z), (gate[1], 1.6, z), (gate[0], 1.6, z), "grey")
        return
    for y in (0.14, 1.66):
        k.box((gate[0] + 0.2, y - 0.04, z - 0.03), (gate[1] - 0.2, y + 0.04, z + 0.03), "graphite")
    n = k.pick(34, 14)
    for i in range(n):
        x = gate[0] + 0.28 + (gate[1] - gate[0] - 0.56) * i / (n - 1)
        k.box((x - 0.015, 0.18, z - 0.015), (x + 0.015, 1.62, z + 0.015), "graphite", "tb")
    if k.lod:
        return
    # Joints of the paving, a drain, covers of chambers.
    for x in range(int(a) + 4, int(b), 4):
        if not px0 - 0.2 < x < px1 + 0.2:
            k.box((x - 0.012, YARD, Z1 + 0.2), (x + 0.012, YARD + 0.004, d - 0.6), "concrete-dark", "bns")
    k.box((a + 0.4, YARD, -1.5), (b - 0.4, YARD + 0.008, -1.2), "concrete-dark", "bew")
    for x in (-198.4, -181.4):
        k.box((x - 0.5, YARD, -5.0), (x + 0.5, YARD + 0.012, -4.2), "grey", "b")
        k.box((x - 0.42, YARD + 0.012, -4.92), (x + 0.42, YARD + 0.018, -4.28), "galvanised", "b")


def cut_yard(k):
    """The block of ground in front of the cable vault, with the vault's wall behind it."""
    (x0, x1), (z0, z1), deep = PIT["x"], PIT["z"], PIT["bottom"]
    k.floor(x0, z0, x1, z1, YARD, "paving", k.pick(4, None, None))
    with k.at((x0 + x1) / 2, 0, z1):
        layered(k, -(x1 - x0) / 2, (x1 - x0) / 2, deep)
    with k.at((x0 + x1) / 2, 0, z0, 180):
        layered(k, -(x1 - x0) / 2, (x1 - x0) / 2, deep)
    for x, turn in ((x0, 270), (x1, 90)):
        with k.at(x, 0, (z0 + z1) / 2, turn):
            layered(k, -(z1 - z0) / 2, (z1 - z0) / 2, deep)


# ── Ducts, vault and riser ─────────────────────────────────────────────────────
def duct(k, p, q, r=0.055, finish="duct", sides=None):
    k.rod(p, q, r, finish, sides or k.pick(12, 6, 4), "pq" if k.lod == 0 else "")


def trough(k, line, r, finish):
    """A duct whose upper half was cut away, so that the cable in it can be seen."""
    n = k.pick(8, 4, 3)
    p = [np.asarray(q, float) for q in line]
    d = (p[-1] - p[0]) / np.linalg.norm(p[-1] - p[0])
    side = np.cross(d, (0, 1, 0))
    side /= np.linalg.norm(side)
    up = np.cross(side, d)
    arc = [(math.cos(a), math.sin(a)) for a in np.linspace(math.pi, 2 * math.pi, n + 1)]
    for radius, sign in ((r, 1), (r * 0.86, -1)):
        points, normals = [], []
        for e in (p[0], p[-1]):
            for c, s in arc:
                v = side * c + up * s
                points.append(e + v * radius)
                normals.append(v * sign)
        faces = [(i, i + 1, n + 2 + i, n + 1 + i)[::-sign] for i in range(n)]
        k.add(points, faces, finish, normals)
    for c in (-1, 1):
        a, b = side * c * r, side * c * r * 0.86
        q = [p[0] + a, p[0] + b, p[-1] + b, p[-1] + a]
        k.add(q, [(0, 1, 2, 3) if c > 0 else (3, 2, 1, 0)], "section")


def between(line, z):
    """The point of a line at a given z."""
    for a, b in zip(line, line[1:]):
        if (a[2] - z) * (b[2] - z) <= 0 and a[2] != b[2]:
            return a + (b - a) * (z - a[2]) / (b[2] - a[2])
    raise ValueError(z)


def curve(key, corner=8):
    c = t.layout["cables"][key]
    return t.rounded(c["points"], c["bend"], corner)


def below(k):
    """Ground floor behind the section, the cable vault, and the ducts that enter it."""
    (x0, x1), z0, z1 = RISER["x"], RISER["z"][0], Z1 - THICK
    y0, y1 = RISER["floor"], RISER["ceiling"]
    slot = (-192.5, -17.0, -191.95, -16.62)
    for a, b, lo, hi, bottom, top in ((x0, x1, y0, y1, 0.0, None), (*VAULT["x"], VAULT["floor"], VAULT["ceiling"], None, None)):
        holes = [slot] if k.lod < 2 else []
        k.floor(a, z0, b, z1, lo, "concrete-dark" if bottom is None else "tile-grey", k.pick(1.2, 4, None), holes if bottom is not None else [])
        k.floor(a, z0, b, z1, hi, "ceiling", k.pick(1.8, 4, None), holes, down=True)
        with k.at((a + b) / 2, 0, z0):
            k.wall(-(b - a) / 2, lo, (b - a) / 2, hi, "plaster", step=k.pick(1.2, 4, None))
        for x, turn in ((a, 90), (b, 270)):
            with k.at(x, 0, (z0 + z1) / 2, turn):
                k.wall(-(z1 - z0) / 2, lo, (z1 - z0) / 2, hi, "plaster", step=k.pick(1.2, None, None))
    # Section through the vault: walls, floor plate, the slab of the ground floor.
    (a, b), lo, hi, s = VAULT["x"], VAULT["floor"], VAULT["ceiling"], 0.3
    (px0, px1), deep = PIT["x"], PIT["bottom"]
    with k.at(0, 0, Z1):
        for q in ((a - s, lo - s, a, hi), (b, lo - s, b + s, hi), (a, lo - s, b, lo)):
            k.wall(*q, "section")
        k.wall(min(px0, x0), hi, max(px1, x1), y0, "section")
        k.quad((a, lo, 0), (b, lo, 0), (b, lo, -THICK), (a, lo, -THICK), "concrete-dark")
        k.quad((a, hi, -THICK), (b, hi, -THICK), (b, hi, 0), (a, hi, 0), "ceiling")
        k.quad((a, lo, 0), (a, lo, -THICK), (a, hi, -THICK), (a, hi, 0), "plaster")
        k.quad((b, lo, -THICK), (b, lo, 0), (b, hi, 0), (b, hi, -THICK), "plaster")
        for u0, u1 in ((px0, a - s), (b + s, px1)):
            if u1 > u0:
                k.wall(u0, deep, u1, hi, "soil-deep")
        k.wall(a - s, deep, b + s, lo - s, "soil-deep")
    # Ducts: one bank for what comes in, one for what goes out. The duct of the signal is cut open.
    zs, zn = PIT["z"][1] + 0.0, Z1 + 0.25
    for key, offsets in (("fiber-main", ((0, 0), (0.15, 0), (-0.15, 0), (0, -0.15), (0.15, -0.15), (-0.15, -0.15))), ("fiber-out", ((0, 0), (-0.15, 0), (0, -0.15), (-0.15, -0.15)))):
        line = curve(key)
        p, q = between(line, zs), between(line, zn)
        m0, m1 = p + (q - p) * 0.1, p + (q - p) * 0.88
        for dx, dy in offsets if k.lod < 2 else offsets[:3]:
            o = np.array([dx, dy, 0])
            if (dx, dy) == (0, 0):
                duct(k, p, m0, finish="duct")
                trough(k, (m0, m1), 0.055, "duct")
                duct(k, m1, q + (0, 0, -0.5), finish="duct")
            else:
                duct(k, p + o, q + o + (0, 0, -0.5), finish="duct" if dy == 0 else "duct-grey")
        if k.lod < 2:
            # Spacers that hold the bank together, and the seal in the wall of the vault.
            xs = [o[0] for o in offsets]
            for f in (0.06, 0.92):
                c = p + (q - p) * f
                k.box((c[0] + min(xs) - 0.09, c[1] - 0.25, c[2] - 0.05), (c[0] + max(xs) + 0.09, c[1] - 0.07, c[2] + 0.05), "concrete")
    if k.lod == 2:
        return
    # Racks of the vault with their arms, as in real ones: uprights, arms, cables on them.
    zr = -16.62
    posts = np.arange(a + 0.6, b, 1.25)
    for x in posts:
        k.box((x - 0.025, lo, zr - 0.05), (x + 0.025, hi, zr), "galvanised", "tb")
        for y in (-2.25, -1.55, -2.9) if k.lod == 0 else (-2.25, -1.55):
            k.box((x - 0.02, y - 0.03, zr), (x + 0.02, y, zr + 0.42), "galvanised", "nb")
    for y, n in ((-2.25, 4), (-2.9, 5)) if k.lod == 0 else ((-2.25, 2),):
        for i in range(n):
            z = zr + 0.33 - 0.07 * i
            if y == -2.25 and i == 2:
                continue
            k.cable([(a, y + 0.02, z), (a + 2.5, y + 0.02, z), (a + 5, y + 0.02, z + 0.015), (b, y + 0.02, z)], 0.4, 0.014 + 0.003 * (i % 3), "cable-black", k.pick(6, 4), 2, "")
    if k.lod == 0:
        # Splice closures on the rack behind.
        for x in (-193.6, -188.2, -186.6):
            with k.at(x, -1.5, zr + 0.2):
                k.rod((-0.3, 0, 0), (0.3, 0, 0), 0.075, "black", 10)
                for s in (-0.31, -0.1, 0.1, 0.31):
                    k.rod((s - 0.012, 0, 0), (s + 0.012, 0, 0), 0.084, "graphite", 10)
                k.rod((-1.1, 0.0, 0), (-0.3, 0, 0), 0.012, "cable-black", 6, "")
                k.rod((0.3, 0.0, 0), (1.1, 0, 0), 0.012, "cable-black", 6, "")
        # A lamp, and a sump with its pump in the corner.
        k.box((-190.7, hi - 0.1, -17.6), (-189.3, hi - 0.03, -17.45), "white")
        for x in (-193, -187):
            k.box((x - 0.7, y1 - 0.12, -17.4), (x + 0.7, y1 - 0.05, -17.2), "white")
    # Vertical ladder of the riser, behind the two cables that go up to the frame.
    x = -192.215
    ladder(k, (x, lo + 0.9, -16.88), (x, y1, -16.88), 0.4, 0.3)
    if k.lod == 0:
        for y in np.arange(0.6, 4.2, 0.6):
            k.box((x - 0.12, y - 0.015, -16.87), (x + 0.12, y + 0.015, -16.79), "graphite", "nb")


# ── Hall ───────────────────────────────────────────────────────────────────────
ROWS = L["rows"]


def vault(k):
    below(k)
    risers(k)


def hall(k):
    """Floor, walls, beams, lights and cooling of the equipment room."""
    (x0, x1), (z0, z1) = HALL["x"], HALL["z"]
    slot = (-192.5, -17.0, -191.95, -16.62)
    k.floor(x0, z0, x1, z1, FLOOR, "tile-grey", k.pick(1.5, 6, None), [slot] if k.lod < 2 else [])
    k.floor(x0, z0, x1, z1, CEILING, "ceiling", k.pick(3, None, None), down=True)
    with k.at((x0 + x1) / 2, 0, z0):
        k.wall(-(x1 - x0) / 2, FLOOR, (x1 - x0) / 2, CEILING, "plaster", step=k.pick(2, 6, None))
        if k.lod < 2:
            # Double door at the back.
            k.box((8.2, FLOOR, 0), (10.0, FLOOR + 2.25, 0.05), "grey", "nb")
    for x, turn in ((x0, 90), (x1, 270)):
        with k.at(x, 0, (z0 + z1) / 2, turn):
            k.wall(-(z1 - z0) / 2, FLOOR, (z1 - z0) / 2, CEILING, "plaster", step=k.pick(2, 6, None))
    for x in AXES[2:5]:
        k.box((x - 0.2, CEILING - 0.5, z0), (x + 0.2, CEILING, z1), "ceiling", "tns")
        k.box((x - 0.3, FLOOR, z0), (x + 0.3, CEILING - 0.5, z0 + 0.5), "plaster", "ntb")
    if k.lod == 2:
        return
    # Joints of the floor covering: one line for every second sheet.
    if k.lod == 0:
        for i in range(1, 20):
            x = x0 + 1.2 * i
            k.box((x - 0.004, FLOOR, z0 + 0.1), (x + 0.004, FLOOR + 0.002, z1), "concrete-dark", "bnsew")
        for z in np.arange(z1 - 0.6, z0, -1.2):
            k.box((x0, FLOOR, z - 0.004), (x1, FLOOR + 0.002, z + 0.004), "concrete-dark", "bnsew")
        k.box((x0, FLOOR, z0 + 0.001), (x1, FLOOR + 0.1, z0 + 0.015), "grey", "bnew")
        for s, x in ((1, x0), (-1, x1)):
            k.box((min(x, x + 0.015 * s), FLOOR, z0), (max(x, x + 0.015 * s), FLOOR + 0.1, z1), "grey", "bns")
    # Lamps over the aisles.
    for z in (-15.5, *[(a + b) / 2 - 0.3 for a, b in zip(ROWS[:-1], ROWS[1:])], ROWS[-1] - 1.6):
        for i in range(6 if k.lod == 0 else 4):
            n = 6 if k.lod == 0 else 4
            x = x0 + 1.5 + (x1 - x0 - 3) * i / (n - 1)
            k.box((x - 0.7, 8.2, z - 0.05), (x + 0.7, 8.26, z + 0.05), "white", "t")
            if k.lod == 0:
                for s in (-0.5, 0.5):
                    k.rod((x + s, 8.26, z), (x + s, CEILING, z), 0.004, "steel", 3, "")
    # Room coolers along the back wall, with their ducts under the ceiling.
    for x in (-200, -193.1, -187, -181):
        a, b, c, d = x - 0.9, x + 0.9, z0 + 0.55, z0 + 1.45
        k.box((a, FLOOR + 0.08, c), (b, FLOOR + 2.0, d), "white-matte", "nb", k.pick(0.012, 0))
        k.box((a + 0.04, FLOOR, c), (b - 0.04, FLOOR + 0.08, d - 0.04), "graphite", "ntb")
        with k.at(x, FLOOR, d):
            for s in (-0.45, 0.45):
                louvre(k, s - 0.36, 1.1, s + 0.36, 1.75, k.pick(8, 3), 0.015, "white-matte")
                if k.lod == 0:
                    k.box((s + 0.3 * np.sign(-s) - 0.01, 0.5, 0), (s + 0.3 * np.sign(-s) + 0.01, 0.75, 0.02), "graphite", "n")
            if k.lod == 0:
                k.box((-0.004, 0.1, 0), (0.004, 1.98, 0.002), "graphite", "n")
                k.box((0.1, 1.84, 0), (0.32, 1.94, 0.004), "screen", "n")
        k.box((x - 0.6, FLOOR + 2.0, c + 0.1), (x + 0.6, CEILING - 0.5, d - 0.1), "galvanised", "ntb")
    # Extinguishers and a breaker box on the side walls.
    if k.lod == 0:
        for z in (-16.0, -25.2):
            with k.at(x0 + 0.1, FLOOR + 0.35, z):
                k.lathe([(0.07, 0), (0.07, 0.42), (0.03, 0.5), (0.03, 0.55), (0, 0.55)], "marking-red", 10)
        k.box((x0, FLOOR + 1.1, -18.4), (x0 + 0.16, FLOOR + 1.9, -17.8), "white", "w", 0.008)


# ── Overhead ───────────────────────────────────────────────────────────────────
TRAY_Y, TRAY_H, TRAY_W = FLOOR + 2.3, 0.102, 0.305
TRAY_Z = ROWS[0] - 0.05
# Cords rise this far in front of a rack.
RISE = 0.045
LADDER_Y = FLOOR + 2.55


def channel(k, x0, x1, z, fill):
    """A yellow fibre channel, open above, with the cords that lie in it."""
    y, w, h, s = TRAY_Y, TRAY_W, TRAY_H, 0.004
    parts = (((x0, y, z - w / 2), (x1, y + s, z + w / 2)), ((x0, y, z + w / 2 - s), (x1, y + h, z + w / 2)), ((x0, y, z - w / 2), (x1, y + h, z - w / 2 + s)))
    for lo, hi in parts if k.lod < 2 else (((x0, y, z - w / 2), (x1, y + h, z + w / 2)),):
        k.box(lo, hi, "fiber-yellow")
    if k.lod == 2 or not fill:
        return
    rng = random.Random(round(z * 100))
    n, count = k.pick(6, 2), k.pick(10, 5)
    for i in range(n):
        c = z - w / 2 + 0.045 + (w - 0.09) * i / (n - 1)
        line = [(x0 + (x1 - x0) * j / count, y + 0.032 + 0.012 * rng.random(), c + 0.03 * (rng.random() - 0.5)) for j in range(count + 1)]
        k.tube(line, 0.021 if k.lod == 0 else 0.034, "fiber-yellow", k.pick(5, 3), "")


def over_row(k, front, main):
    """Ladder, channel and their hangers over one row whose racks stand with their fronts at `front`."""
    x0, x1 = L["row"]
    z = front - 0.42
    ladder(k, (x0, LADDER_Y, z), (x1, LADDER_Y, z), 0.305, (0.3 if main else 0.6) if k.lod == 0 else 0.5)
    channel(k, x0, x1, front - 0.05, main)
    if k.lod == 2:
        return
    # Power and earth cables on the ladder.
    for i in range(k.pick(4, 2) if main else k.pick(2, 1)):
        c = z - 0.1 + 0.06 * i
        r = (0.017, 0.013, 0.011, 0.015)[i]
        line = [(x0 + (x1 - x0) * j / 6, LADDER_Y + r, c + 0.012 * (-1) ** j) for j in range(7)]
        k.tube(line, r, ("cable-black", "cable-grey", "cable-grey", "cable-black")[i], k.pick(6, 3), "")
    # Trapezes: a channel bar on two threaded rods.
    count = k.pick(8 if main else 6, 4)
    for i in range(count):
        x = x0 + 0.35 + (x1 - x0 - 0.7) * i / (count - 1)
        k.box((x - 0.02, LADDER_Y - 0.075, z - 0.24), (x + 0.02, LADDER_Y - 0.035, front + 0.15), "galvanised")
        for q in (z - 0.22, front + 0.13):
            k.rod((x, LADDER_Y - 0.1, q), (x, CEILING, q), 0.005, "steel", k.pick(4, 3), "")
        k.box((x - 0.02, TRAY_Y - 0.02, front - 0.22), (x + 0.02, TRAY_Y, front + 0.13), "galvanised", "t")


def row(k):
    """What hangs over each of the rows behind. Origin: floor, middle of the row, its front."""
    with k.at(-sum(L["row"]) / 2, -FLOOR, 0):
        over_row(k, 0, False)


def overhead(k):
    """What hangs over the first row, and the ladders that tie the rows together."""
    x0, x1 = L["row"]
    over_row(k, ROWS[0], True)
    for x in (x0 - 0.35, x1 + 0.35):
        ladder(k, (x, LADDER_Y + 0.12, ROWS[0] + 0.1), (x, LADDER_Y + 0.12, ROWS[-1] - 0.9), 0.305, 0.6)
        if k.lod < 2:
            for i in range(3):
                c = x - 0.09 + 0.07 * i
                k.rod((c, LADDER_Y + 0.14, ROWS[0]), (c, LADDER_Y + 0.14, ROWS[-1] - 0.8), 0.014, "cable-black" if i else "cable-grey", k.pick(6, 3), "")
    if k.lod == 2:
        return
    # Outlets of the first channel over the racks whose cords rise in front.
    for key, offsets in (("frame", (0.385,)), ("access", (-0.283, 0.283)), ("router", (-0.33, 0.33))):
        for o in offsets:
            spout(k, RACKS[key]["at"][0] + o)
    for x in L["spouts"]:
        spout(k, x)


def spout(k, x):
    """A rounded outlet in the floor of the channel, through which cords drop into a rack."""
    with k.at(x, TRAY_Y, ROWS[0] + RISE):
        ring = [(0.05 * sx, 0.05 * sz) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for (xa, za), (xb, zb) in zip(ring, ring[1:] + ring[:1]):
            k.add([(xa * 1.25, -0.07, za * 1.25), (xb * 1.25, -0.07, zb * 1.25), (xb, 0, zb), (xa, 0, za)], [(3, 2, 1, 0)], "fiber-yellow", both=True)


# ── Racks ──────────────────────────────────────────────────────────────────────
def cabinet(k, w, d, h=2.2, finish="white-matte", inner="grey", doors=False):
    """A rack: posts, side plates, top, base. Its front is open."""
    s = 0.03
    if k.lod == 2:
        k.box((-w / 2, 0, -d), (w / 2, h, -0.004), finish, "b")
        return
    k.box((-w / 2, 0, -d), (-w / 2 + s, h, 0), finish, "b")
    k.box((w / 2 - s, 0, -d), (w / 2, h, 0), finish, "b")
    k.box((-w / 2 + s, h - 0.05, -d), (w / 2 - s, h, 0), finish, "ew")
    k.box((-w / 2 + s, 0, -d), (w / 2 - s, 0.1, -0.015), "graphite", "ewnb")
    z = -min(d - 0.02, 0.26)
    k.quad((-w / 2 + s, 0.1, z), (w / 2 - s, 0.1, z), (w / 2 - s, h - 0.05, z), (-w / 2 + s, h - 0.05, z), inner)


def cord(k, points, bend=0.04, r=0.0016, finish="fiber-yellow", corner=2, sides=3):
    k.cable(points, bend, r, finish, sides, corner, "")


# Distribution frame: six chassis of twelve trays. The chassis are equal; their middle slot is
# filled by the frame, or, where the signal passes, by a tray that is pulled out (`cords`).
CHASSIS, TRAYS, SLOT = 0.311, 12, 5
PITCH = 0.0242
PULL = 0.12
TRAY_X = (-0.275, 0.125)
TRAY_FRONT = -0.035
FOOT = 0.17


def tray_y(chassis, i):
    return FOOT + CHASSIS * chassis + 0.016 + PITCH * i


OPEN = {"in": 3, "out": 2}


def frame_port(which):
    """The front of the connector on the open trays, in the frame of the rack."""
    return (-0.04 if which == "in" else 0.004, round(tray_y(OPEN[which], SLOT) + 0.006, 4), PULL + 0.006)


def closed_tray(k, v, top=False):
    """Front of a tray at height v: label, six adapters of two ports."""
    x0, x1 = TRAY_X
    z = TRAY_FRONT
    k.box((x0, v - 0.008, -0.18), (x1, v + 0.012, z), "white", "nbew")
    k.quad((x0 + 0.006, v - 0.004, z + 0.001), (x0 + 0.1, v - 0.004, z + 0.001), (x0 + 0.1, v + 0.009, z + 0.001), (x0 + 0.006, v + 0.009, z + 0.001), "white-matte")
    k.box((-0.15, v - 0.004, z), (0.11, v + 0.008, z + 0.01), "connector-green", "nb")
    for j in range(5):
        x = -0.12 + 0.046 * j
        k.quad((x, v - 0.004, z + 0.0103), (x + 0.016, v - 0.004, z + 0.0103), (x + 0.016, v + 0.008, z + 0.0103), (x, v + 0.008, z + 0.0103), "white")


def rack_chassis(k):
    """One chassis of the distribution frame with its trays and their cords. Origin: its foot."""
    x0, x1 = TRAY_X
    z = TRAY_FRONT
    if k.lod == 2:
        k.quad((x0, 0, z), (-0.15, 0, z), (-0.15, 0.3, z), (x0, 0.3, z), "white")
        k.quad((-0.15, 0, z), (x1, 0, z), (x1, 0.3, z), (-0.15, 0.3, z), "connector-green")
        return
    k.box((x0, -0.008, -0.2), (x1, 0.003, -0.012), "grey", "nbew")
    rng = random.Random(5)
    for i in range(TRAYS):
        v = tray_y(0, i) - FOOT
        if i == SLOT:
            continue
        if k.lod == 1:
            if i % 2 == 0:
                k.quad((x0, v - 0.008, z), (-0.15, v - 0.008, z), (-0.15, v + 0.03, z), (x0, v + 0.03, z), "white")
                k.quad((-0.15, v - 0.004, z), (x1, v - 0.004, z), (x1, v + 0.012, z), (-0.15, v + 0.012, z), "connector-green")
            continue
        closed_tray(k, v)
        for j in sorted(rng.sample(range(6), 2 if i % 4 else 1)):
            # A cord bends to the right and hangs down to the reels.
            x = -0.143 + 0.046 * j + 0.009 * rng.randrange(2)
            q = z + 0.008
            k.box((x - 0.004, v - 0.002, q), (x + 0.004, v + 0.006, q + 0.02), "white", "n")
            f = q + 0.035 + 0.012 * rng.random()
            end, drop = 0.17 + 0.03 * rng.random(), min(0.16, v + 0.04) * (0.7 + 0.3 * rng.random())
            k.tube([(x, v + 0.002, q + 0.018), (x + 0.006, v + 0.002, f), ((x + end) / 2, v - 0.008, f + 0.008), (end, v - 0.03, f), (end + 0.02, v - drop, 0.012)], 0.0016, "fiber-yellow", 3, "")
    if k.lod == 1:
        k.add([(0.135, 0.0, 0.0), (0.18, -0.03, 0.02), (0.18, 0.24, 0.02), (0.135, 0.28, 0.0)], [(0, 1, 2, 3)], "fiber-yellow")


def rack_frame(k):
    """The rack of the distribution frame: columns for cables on the left, for cords on the right."""
    w, d, h = 0.9, 0.3, 2.2
    cabinet(k, w, d, h)
    x0, x1 = TRAY_X
    if k.lod == 2:
        k.quad((0.15, 0.17, 0), (0.42, 0.17, 0), (0.42, 2.04, 0), (0.15, 2.04, 0), "fiber-yellow")
        return
    k.box((x0 - 0.02, 0.15, -0.2), (x0 - 0.008, 2.05, -0.13), "white-matte", "nb")
    k.box((x1 + 0.008, 0.15, -0.2), (x1 + 0.02, 2.05, 0), "white-matte", "nb")
    if k.lod == 0:
        for c in (0, 1, 4, 5):
            closed_tray(k, tray_y(c, SLOT))
    # Two rows of reels, and the cords that go round them.
    for c in range(10):
        for x in (0.215, 0.335):
            y = 0.3 + 0.185 * c + (0.09 if x > 0.3 else 0)
            if y > 2.02:
                continue
            with k.at(x, y, -0.07, tilt=90):
                k.lathe([(0.026, 0), (0.026, 0.054), (0.036, 0.057), (0, 0.062)], "white", k.pick(10, 5))
    n = k.pick(13, 5)
    for i in range(n):
        s = i / (n - 1)
        x = 0.16 + 0.25 * s
        wave = 0.018 if i % 2 else -0.018
        line = [(x, 0.2 + 0.1 * (i % 3), -0.02 + 0.016 * (i % 3))]
        for j in range(1, 6):
            line.append((x + wave * (-1) ** j, 0.2 + 0.35 * j, -0.012 + 0.014 * ((i + j) % 3)))
        line += [(0.36 + 0.03 * (s - 0.5), 2.1, 0.03), (0.385 + 0.04 * (s - 0.5), 2.32, RISE)]
        if k.lod == 0:
            cord(k, line, 0.12, 0.0034, corner=1)
        else:
            k.tube(line[::2] + line[-1:], 0.011, "fiber-yellow", 3, "")
    # Cables from below with their clamps, and the white tubes that lead to every chassis.
    for i, x in enumerate((-0.41, -0.36, -0.31)):
        k.rod((x, 0.02, -0.2), (x, 0.62 + 0.5 * i, -0.2), 0.008, "cable-black", k.pick(8, 4), "q")
    if k.lod:
        return
    for y in (0.35, 0.68):
        k.box((-0.43, y - 0.012, -0.22), (-0.29, y + 0.012, -0.185), "galvanised")
    for c in range(6):
        y = FOOT + CHASSIS * c + 0.05
        for i in range(2):
            x = -0.41 + 0.08 * i
            cord(k, [(x, min(0.3 + 0.22 * c, y - 0.12), -0.19), (x, y + 0.04, -0.14), (-0.33 + 0.01 * i, y + 0.1 + 0.04 * i, -0.06), (x0 - 0.014, y + 0.02 + 0.05 * i, -0.06)], 0.06, 0.003, "fiber-white", 1, 4)


def open_tray(k, y):
    """A tray that is pulled out: twelve adapters, a loop of fibre, the holder of the splices."""
    x0, x1 = TRAY_X
    o = PULL - 0.004
    k.box((x0, y - 0.007, -0.04), (x1, y - 0.004, o), "white")
    k.box((x0, y - 0.004, o - 0.002), (x1, y + 0.013, o), "white", "b")
    for s in (x0, x1 - 0.002):
        k.box((s, y - 0.004, -0.04), (s + 0.002, y + 0.008, o), "white", "b")
    k.quad((x0 + 0.006, y - 0.004, o + 0.001), (x0 + 0.1, y - 0.004, o + 0.001), (x0 + 0.1, y + 0.009, o + 0.001), (x0 + 0.006, y + 0.009, o + 0.001), "white-matte")
    if k.lod:
        return
    for j in range(12):
        x = -0.15 + 0.022 * j - 0.0055
        k.box((x, y - 0.0035, o - 0.014), (x + 0.011, y + 0.0085, o + 0.01), "connector-green", "b")
    k.box((x0 + 0.03, y - 0.003, 0.005), (x0 + 0.09, y + 0.003, 0.055), "grey", "b")
    for i in range(6):
        k.box((x0 + 0.034, y + 0.003, 0.009 + 0.008 * i), (x0 + 0.086, y + 0.0055, 0.012 + 0.008 * i), "white-matte", "b")
    for q, r in enumerate((0.034, 0.039)):
        ring = [(-0.06 + 1.7 * r * math.cos(a), y - 0.002 + 0.001 * q, -0.0 + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 17)]
        k.tube(ring, 0.0008, "fiber-white", 3, "")


# Line terminal: seventeen upright boards, 486 mm high, in a rack 300 mm deep.
SHELF_Y, SHELF_LOW, SHELF_H, SHELF_W, BOARDS = 1.02, 0.33, 0.486, 0.493, 17
CONTROL, POWER = (8, 9), (0, 16)
SWITCH_Y, SWITCH_H = 1.6, 0.088
SHELF_Z = 0.012
# The port that takes the cord of the signal has no other cord, on any board.
FREE = (11, 14, 15)


def board_x(b):
    return -SHELF_W / 2 + SHELF_W * (b + 0.5) / BOARDS


def access_port(which):
    """Ports of the line terminal and of the aggregation switch, in the frame of the rack."""
    return {
        "in": (round(board_x(3), 4), SHELF_Y + 0.065 + 0.0235 * 11, 0.032),
        "up": (round(board_x(8), 4), SHELF_Y + 0.385, 0.032),
        "switch-in": (-0.05, SWITCH_Y + 0.061, 0.032),
        "switch-out": (0.172, SWITCH_Y + 0.061, 0.032),
    }[which]


def port(k, x, y, w, h, z, filled=None, lead=0.012):
    """An opening for an optical module; `filled` adds the module that sticks out of it."""
    k.quad((x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z), "black")
    if filled:
        k.box((x - w * 0.42, y - h * 0.42, z), (x + w * 0.42, y + h * 0.42, z + lead), filled, "nb")


def board_face(k, x, tone):
    """The front plate of a board with its levers."""
    pitch, z = SHELF_W / BOARDS, SHELF_Z
    lo, hi = 0.022, SHELF_H - 0.022
    k.box((x - pitch / 2 + 0.0008, lo, z - 0.006), (x + pitch / 2 - 0.0008, hi, z), tone, "n" if k.lod == 0 else "ntbew")
    if k.lod == 0:
        for e, s in ((lo, 1), (hi, -1)):
            k.box((x - 0.009, min(e + 0.004 * s, e + 0.03 * s), z), (x + 0.009, max(e + 0.004 * s, e + 0.03 * s), z + 0.01), "graphite", "nb")
        k.quad((x - 0.002, hi - 0.042, z + 0.0006), (x + 0.002, hi - 0.042, z + 0.0006), (x + 0.002, hi - 0.036, z + 0.0006), (x - 0.002, hi - 0.036, z + 0.0006), "lamp-green")


def rack_board(k):
    """A board of the line terminal with sixteen ports and their cords. Origin: foot of the shelf."""
    z = SHELF_Z
    if k.lod == 2:
        k.quad((-0.0145, 0.02, z), (0.0145, 0.02, z), (0.0145, 0.46, z), (-0.0145, 0.46, z), "white-matte")
        return
    board_face(k, 0, "white-matte")
    if k.lod == 1:
        k.quad((-0.005, 0.06, z + 0.012), (0.005, 0.06, z + 0.012), (0.005, 0.43, z + 0.012), (-0.005, 0.43, z + 0.012), "connector-green")
        k.add([(-0.004, -0.05, z + 0.03), (0.004, -0.05, z + 0.03), (0.004, 0.38, z + 0.05), (-0.004, 0.38, z + 0.05)], [(0, 1, 2, 3)], "fiber-yellow")
        return
    for j in range(16):
        y = 0.065 + 0.0235 * j
        port(k, 0, y, 0.0135, 0.0095, z + 0.0006)
        if j in FREE:
            continue
        k.box((-0.0045, y - 0.0045, z), (0.0045, y + 0.0045, z + 0.024), "connector-green", "n")
        o = 0.0035 * (1 if j % 2 else -1) + 0.0008 * (j % 5 - 2)
        k.tube([(0, y, z + 0.022), (o * 0.6, y - 0.003, z + 0.034 + 0.0014 * j), (o, y - 0.022, z + 0.039 + 0.0014 * j), (o, -0.045, z + 0.028 + 0.001 * j)], 0.0014, "fiber-yellow", 3, "")


def shelf(k, y0):
    """The frame of a line terminal with its control and power boards; the others are `rack-board`."""
    w, h, z = SHELF_W, SHELF_H, SHELF_Z
    k.box((-w / 2, y0, -0.25), (w / 2, y0 + h, z - 0.006), "graphite", "nb" if k.lod else "n")
    for s in (-1, 1):
        k.box((-0.2675 if s < 0 else w / 2, y0, 0), (-w / 2 if s < 0 else 0.2675, y0 + h, 0.004), "aluminium", "n")
    if k.lod == 2:
        return
    with k.at(0, y0):
        for b in (*CONTROL, *POWER):
            x = board_x(b)
            board_face(k, x, "grey")
            if k.lod:
                continue
            if b in POWER:
                k.box((x - 0.009, 0.1, z), (x + 0.009, 0.16, z + 0.018), "black", "n")
                k.rod((x, 0.12, z + 0.018), (x, 0.12, z + 0.05), 0.005, "cable-black", 6, "q")
                continue
            for j in range(4):
                port(k, x, 0.385 - 0.02 * j, 0.0135, 0.0095, z + 0.0006, "steel" if j < 2 else None, 0.008)
            for y in (0.25, 0.2):
                port(k, x, y, 0.014, 0.012, z + 0.0006)


def guide(k, y, w=0.535, h=0.044, d=0.07):
    """A horizontal guide for cords: a plate with hooks."""
    k.box((-w / 2, y, 0), (w / 2, y + h, 0.003), "white-matte", "n")
    if k.lod:
        return
    for i in range(5):
        x = -w / 2 + 0.05 + (w - 0.1) * i / 4
        k.box((x - 0.003, y + 0.004, 0.003), (x + 0.003, y + 0.009, d), "graphite", "n")
        k.box((x - 0.003, y + 0.004, d - 0.005), (x + 0.003, y + h - 0.004, d), "graphite", "b")


def rack_access(k):
    """Line terminals with the aggregation switch above them."""
    w = 0.6
    cabinet(k, w, 0.3)
    if k.lod == 2:
        for y in (SHELF_LOW, SHELF_Y):
            k.quad((-0.25, y, 0), (0.25, y, 0), (0.25, y + SHELF_H, 0), (-0.25, y + SHELF_H, 0), "graphite")
        k.quad((-0.25, SWITCH_Y, 0), (0.25, SWITCH_Y, 0), (0.25, SWITCH_Y + SWITCH_H, 0), (-0.25, SWITCH_Y + SWITCH_H, 0), "graphite")
        return
    for y in (SHELF_Y, SHELF_LOW):
        shelf(k, y)
        # A trough under the shelf takes the cords to the sides.
        y -= 0.09
        k.box((-0.2675, y, -0.02), (0.2675, y + 0.006, 0.085), "white-matte", "n")
        k.box((-0.2675, y, 0.081), (0.2675, y + 0.05, 0.085), "white-matte", "b")
        k.tube([(-0.262, y + 0.028, 0.05), (0, y + 0.02, 0.055), (0.262, y + 0.028, 0.05)], 0.016, "fiber-yellow", k.pick(6, 3), "")
    # The aggregation switch: 2 units, small ports on the left, large ones on the right.
    y = SWITCH_Y
    k.box((-0.2675, y, -0.25), (0.2675, y + SWITCH_H, 0.012), "graphite", "n" if k.lod == 0 else "nb")
    if k.lod == 0:
        for s in (-1, 1):
            k.box((min(s * 0.2425, s * 0.2675), y + 0.004, 0.012), (max(s * 0.2425, s * 0.2675), y + SWITCH_H - 0.004, 0.016), "aluminium", "n")
        k.box((-0.235, y + 0.012, 0.012), (0.1, y + 0.076, 0.0135), "steel", "n")
        k.box((0.115, y + 0.012, 0.012), (0.235, y + 0.076, 0.0135), "steel", "n")
        rng = random.Random(2)
        for row in (0, 1):
            for i in range(20):
                x = -0.226 + 0.0176 * i if i != 10 else -0.05
                yy = y + 0.027 + 0.034 * row
                mine = row == 1 and i == 10
                used = not mine and rng.random() < 0.45
                port(k, x, yy, 0.0138, 0.0105, 0.014)
                if used or mine:
                    k.quad((x - 0.002, yy + 0.009, 0.014), (x + 0.002, yy + 0.009, 0.014), (x + 0.002, yy + 0.0115, 0.014), (x - 0.002, yy + 0.0115, 0.014), "lamp-green")
                if used:
                    far = 0.04 + 0.012 * rng.random()
                    k.box((x - 0.005, yy - 0.004, 0.014), (x + 0.005, yy + 0.004, 0.034), "white", "n")
                    k.tube([(x, yy, 0.03), (x - 0.004, yy, 0.016 + far), (x - 0.04, yy + 0.014, 0.02 + far), (-0.268, y + 0.09 + 0.02 * row, 0.02 + far), (-0.285, y + 0.2, 0.03)], 0.0014, "fiber-yellow", 3, "")
            for i in range(5):
                port(k, 0.128 + 0.022 * i, y + 0.027 + 0.034 * row, 0.0185, 0.0105, 0.014, "steel" if row and i == 3 else None, 0.006)
    # Cords at both sides, up to the channel.
    for s in (-1, 1):
        for i in range(k.pick(4, 1)):
            x = s * (0.279 + 0.004 * (i % 2)) if k.lod == 0 else s * 0.283
            k.tube([(x, SHELF_Y - 0.06, 0.04), (x, 1.3, 0.02 + 0.008 * i), (x, 1.8, 0.016 + 0.008 * i), (x, 2.1, 0.03), (x, 2.31, RISE)], 0.003 if k.lod == 0 else 0.009, "fiber-yellow", 4 if k.lod == 0 else 3, "")
    # Power distribution: two rows of breakers.
    k.box((-0.2675, 1.84, -0.2), (0.2675, 2.1, 0.004), "grey", "n")
    if k.lod:
        k.quad((-0.2, SWITCH_Y + 0.02, 0.013), (0.2, SWITCH_Y + 0.02, 0.013), (0.2, SWITCH_Y + 0.07, 0.013), (-0.2, SWITCH_Y + 0.07, 0.013), "steel")
        return
    breakers(k, 1.87, 0.034, 0.11, 0.004)
    for i in range(6):
        yy = 1.2 + 0.16 * i
        for s in (-1, 1):
            # Hooks that hold the cords at the side.
            k.box((s * 0.2685 - 0.0015, yy, 0.0), (s * 0.2685 + 0.0015, yy + 0.008, 0.055), "graphite", "nb")
            k.box((min(s * 0.2685, s * 0.2985), yy, 0.052), (max(s * 0.2685, s * 0.2985), yy + 0.008, 0.055), "graphite", "nb")
    guide(k, 1.735)
    k.box((-0.2675, 0.11, -0.2), (0.2675, 0.22, 0.004), "grey", "n")


def breakers(k, y, pitch, row_pitch, z, count=12, rows=2):
    """Rows of circuit breakers: one bar with joints and black levers."""
    for row in range(rows):
        yy = y + row_pitch * row
        x0 = -pitch * count / 2
        k.box((x0, yy, z), (-x0, yy + 0.07, z + 0.018), "white-matte", "nb")
        for i in range(count):
            x = x0 + pitch * (i + 0.5)
            k.box((x - 0.005, yy + 0.028, z + 0.018), (x + 0.005, yy + 0.046, z + 0.028), "graphite", "nb")
            if i:
                k.quad((x - pitch / 2 - 0.001, yy, z + 0.0185), (x - pitch / 2 + 0.001, yy, z + 0.0185), (x - pitch / 2 + 0.001, yy + 0.07, z + 0.0185), (x - pitch / 2 - 0.001, yy + 0.07, z + 0.0185), "graphite")


def fan(k, x, y, z, r):
    """The grille of a small fan: a dark disc, its hub and two rings of wire."""
    n = 14
    with k.at(x, y, z):
        for q, finish, lift in ((r, "black", 0.0006), (r * 0.36, "graphite", 0.0016)):
            ring = [(q * math.cos(a), q * math.sin(a), lift) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
            k.add(ring, [tuple(range(n))], finish)
        a = r * 0.68
        for p, q in (((-a, -a), (a, a)), ((-a, a), (a, -a))):
            d = 0.0012 * np.array([1, -1 if (p[1] < 0) else 1])
            k.add([(p[0] - d[0], p[1] - d[1], 0.002), (p[0] + d[0], p[1] + d[1], 0.002), (q[0] + d[0], q[1] + d[1], 0.002), (q[0] - d[0], q[1] - d[1], 0.002)], [(0, 1, 2, 3)], "grey", both=True)


# Core router: half a rack high, 441 mm wide, 940 mm deep, in a cabinet 1.2 m deep.
ROUTER_Y, ROUTER_W, ROUTER_Z = 0.92, 0.441, 0.02
CARD, CARDS = 0.06, 8
SIGNAL_CARD = 5


def card_y(c):
    return ROUTER_Y + 0.11 + CARD * c


def router_port(which):
    """Two neighbouring ports of one line card, in the frame of the rack."""
    y = card_y(SIGNAL_CARD)
    return {"in": (-0.1895, y + 0.041, 0.044), "out": (-0.1675, y + 0.041, 0.044)}[which]


def rack_card(k):
    """A line card with two rows of optical modules and their cords. Origin: its foot."""
    half, z = ROUTER_W / 2, ROUTER_Z
    if k.lod == 2:
        k.quad((-half, 0, z), (half, 0, z), (half, CARD - 0.002, z), (-half, CARD - 0.002, z), "grey")
        return
    k.box((-half + 0.002, 0.001, z - 0.008), (half - 0.002, CARD - 0.002, z), "grey", "nb" if k.lod else "n")
    if k.lod:
        k.quad((-0.195, 0.008, z + 0.001), (0.195, 0.008, z + 0.001), (0.195, 0.05, z + 0.001), (-0.195, 0.05, z + 0.001), "black")
        k.quad((-0.14, 0.012, z + 0.02), (0.19, 0.012, z + 0.02), (0.19, 0.022, z + 0.02), (-0.14, 0.022, z + 0.02), "white")
        for s in (-1, 1):
            k.add([(s * 0.05, 0.015, z + 0.04), (s * 0.28, 0.005, z + 0.03), (s * 0.28, 0.035, z + 0.03), (s * 0.05, 0.03, z + 0.04)], [(0, 1, 2, 3)[::s]], "fiber-yellow")
        return
    for s in (-1, 1):
        # Ejector levers.
        k.box((min(s * 0.203, s * 0.216), 0.006, z), (max(s * 0.203, s * 0.216), 0.052, z + 0.012), "graphite", "n")
    k.box((-0.2, 0.009, z), (0.2, 0.05, z + 0.002), "steel", "n")
    rng = random.Random(21)
    for row in (0, 1):
        for i in range(18):
            x, y = -0.1895 + 0.022 * i, 0.019 + 0.022 * row
            port(k, x, y, 0.0185, 0.0095, z + 0.0025)
            # The ports of the signal stay free on every card.
            if rng.random() > 0.72 or (row == 1 and i in (0, 1)):
                continue
            k.box((x - 0.0065, y - 0.004, z + 0.002), (x + 0.0065, y + 0.004, z + 0.03), "white", "n")
            s = -1 if i < 9 else 1
            f = z + 0.046 + 0.022 * rng.random()
            k.tube([(x, y, z + 0.028), (x + 0.006 * s, y - 0.002, f), (s * 0.268, y - 0.014 + 0.016 * rng.random(), f - 0.004), (s * 0.31, y + 0.05, 0.02)], 0.0015, "fiber-yellow", 3, "")
    k.quad((0.206, 0.054, z + 0.0005), (0.21, 0.054, z + 0.0005), (0.21, 0.0575, z + 0.0005), (0.206, 0.0575, z + 0.0005), "lamp-green")


# Heights of the patch panels above the router, and in the racks for patching.
ROUTER_PANELS = (1.735, 1.83)
PATCH_PANELS = tuple(round(0.76 + 0.141 * i + o, 4) for i in range(6) for o in (0, 0.093))


def rack_router(k):
    """The deep cabinet with the router; its line cards are `rack-card`."""
    w, d, h = 0.8, 1.2, 2.2
    cabinet(k, w, d, h, "graphite", "black")
    half, z = ROUTER_W / 2, ROUTER_Z
    top = card_y(CARDS)
    if k.lod == 2:
        for a, b in ((ROUTER_Y, ROUTER_Y + 0.1), (top, top + 0.11)):
            k.quad((-half, a, z), (half, a, z), (half, b, z), (-half, b, z), "grey")
        return
    # Posts of the 19-inch rack, and blank panels above and below the equipment.
    for s in (-1, 1):
        k.box((s * 0.233 - 0.012, 0.1, -0.04), (s * 0.233 + 0.012, 2.15, -0.002), "grey", "ntb")
    for y0, units in ((0.12, 6), (0.4, 4), (0.585, 7), (1.88, 5)):
        k.box((-0.2413, y0, -0.02), (0.2413, y0 + 0.04445 * units - 0.001, 0.002), "graphite", "nb")
    k.box((-half, ROUTER_Y, -0.9), (half, top + 0.112, z - 0.008), "aluminium", "n")
    # Power supplies, each with its fan.
    n = 6
    for i in range(n):
        a = -half + ROUTER_W * i / n + 0.002
        b = a + ROUTER_W / n - 0.004
        k.box((a, ROUTER_Y + 0.004, z - 0.008), (b, ROUTER_Y + 0.1, z), "grey", "nb" if k.lod else "n")
        if k.lod == 0:
            fan(k, (a + b) / 2 - 0.008, ROUTER_Y + 0.052, z, 0.023)
            k.box((b - 0.014, ROUTER_Y + 0.02, z), (b - 0.009, ROUTER_Y + 0.084, z + 0.022), "graphite", "n")
            k.quad((a + 0.004, ROUTER_Y + 0.088, z + 0.0005), (a + 0.008, ROUTER_Y + 0.088, z + 0.0005), (a + 0.008, ROUTER_Y + 0.092, z + 0.0005), (a + 0.004, ROUTER_Y + 0.092, z + 0.0005), "lamp-green")
    # Two control modules, and the intake of the fans above them.
    y = top + 0.004
    for s in (-1, 1):
        a, b = (-half + 0.002, -0.002) if s < 0 else (0.002, half - 0.002)
        k.box((a, y, z - 0.008), (b, y + 0.042, z), "grey", "nb" if k.lod else "n")
        if k.lod == 0:
            for i in range(4):
                port(k, a + 0.04 + 0.02 * i, y + 0.02, 0.014, 0.012, z + 0.001)
            k.box((b - 0.03, y + 0.008, z), (b - 0.012, y + 0.034, z + 0.01), "graphite", "n")
            for i in range(3):
                k.quad((a + 0.13 + 0.008 * i, y + 0.028, z + 0.0005), (a + 0.134 + 0.008 * i, y + 0.028, z + 0.0005), (a + 0.134 + 0.008 * i, y + 0.032, z + 0.0005), (a + 0.13 + 0.008 * i, y + 0.032, z + 0.0005), "lamp-green")
    y += 0.046
    k.box((-half + 0.002, y, z - 0.008), (half - 0.002, y + 0.058, z), "graphite", "n")
    if k.lod == 0:
        for i in range(30):
            x = -0.2 + 0.4 * i / 29
            k.quad((x - 0.0035, y + 0.006, z + 0.001), (x + 0.0035, y + 0.006, z + 0.001), (x + 0.0035, y + 0.052, z + 0.001), (x - 0.0035, y + 0.052, z + 0.001), "grey")
    guide(k, ROUTER_PANELS[0] + 0.0465, 0.482)
    # Managers for cords at both sides: fingers, and the bundles behind them.
    for s in (-1, 1):
        bundle = [(s * 0.335, 0.95, -0.02), (s * 0.335, 1.4, -0.015), (s * 0.33, 1.9, 0.0), (s * 0.33, 2.12, RISE), (s * 0.33, 2.32, RISE)]
        k.tube(bundle, 0.021, "fiber-yellow", k.pick(7, 4), "p")
        if k.lod == 0:
            for i in range(20):
                yy = 0.62 + 0.072 * i
                for x in (0.262, 0.372):
                    k.box((s * x - 0.002, yy, -0.06), (s * x + 0.002, yy + 0.01, 0.045), "graphite", "nb")


def rack_panel(k):
    """A patch panel of 19 inches, one unit high, with one row of ports. Origin: its foot."""
    h, ports, y = 0.0434, 24, 0
    if k.lod == 2:
        k.quad((-0.2413, 0, 0.003), (0.2413, 0, 0.003), (0.2413, h, 0.003), (-0.2413, h, 0.003), "white-matte")
        return
    rng = random.Random(8)
    k.box((-0.2413, y, -0.02), (0.2413, y + h, 0.003), "white-matte", "nb" if k.lod else "n")
    if k.lod:
        k.quad((-0.2, y + 0.012, 0.004), (0.2, y + 0.012, 0.004), (0.2, y + h - 0.014, 0.004), (-0.2, y + h - 0.014, 0.004), "graphite")
        return
    for i in range(ports):
        x = -0.205 + 0.41 * i / (ports - 1)
        yy = y + h / 2 - 0.003
        port(k, x, yy, 0.0125, 0.0115, 0.0036)
        if rng.random() < 0.35:
            k.box((x - 0.005, yy - 0.005, 0.003), (x + 0.005, yy + 0.005, 0.02), "white", "n")
            s = -1 if i < ports / 2 else 1
            f = 0.045 + 0.015 * rng.random()
            k.tube([(x, yy, 0.018), (x + 0.004 * s, yy - 0.003, f), (s * 0.262, yy - 0.03 + 0.02 * rng.random(), f - 0.005), (s * 0.279, yy + 0.05, 0.02)], 0.0017, "fiber-yellow", 3, "")


def rack_patch(k):
    """A rack for patching: guides and blank plates; the panels are `rack-panel`."""
    cabinet(k, 0.6, 0.3)
    if k.lod == 2:
        k.quad((-0.24, 0.5, 0), (0.24, 0.5, 0), (0.24, 2.0, 0), (-0.24, 2.0, 0), "white-matte")
        return
    for s in (-1, 1):
        k.box((s * 0.25 - 0.01, 0.1, -0.03), (s * 0.25 + 0.01, 2.15, -0.002), "grey", "ntb")
    for y in PATCH_PANELS[::2]:
        guide(k, y + 0.0465, 0.482)
    k.box((-0.2413, 0.12, -0.02), (0.2413, 0.75, 0.002), "white-matte", "nb")
    k.box((-0.2413, PATCH_PANELS[-1] + 0.048, -0.02), (0.2413, 2.14, 0.002), "white-matte", "nb")
    for s in (-1, 1):
        k.tube([(s * 0.282, 0.6, 0.0), (s * 0.282, 1.5, 0.004), (s * 0.282, 2.1, 0.03), (s * 0.282, 2.32, RISE)], 0.012, "fiber-yellow" if s > 0 else "cable-grey", k.pick(6, 3), "")


def rack_power(k):
    """Power for the row: rectifiers with their fans, breakers, and batteries behind plain doors."""
    cabinet(k, 0.6, 0.6)
    if k.lod == 2:
        k.quad((-0.26, 0.2, 0), (0.26, 0.2, 0), (0.26, 2.0, 0), (-0.26, 2.0, 0), "grey")
        return
    k.box((-0.268, 0.12, -0.05), (0.268, 0.86, 0.004), "white-matte", "n")
    for row in range(2):
        y = 0.9 + 0.14 * row
        for i in range(5):
            x = -0.214 + 0.107 * i
            k.box((x - 0.051, y, -0.05), (x + 0.051, y + 0.13, 0.006), "grey", "nb" if k.lod else "n")
            if k.lod == 0:
                fan(k, x + 0.006, y + 0.066, 0.006, 0.038)
                k.box((x - 0.047, y + 0.02, 0.006), (x - 0.041, y + 0.11, 0.03), "graphite", "n")
                k.quad((x + 0.04, y + 0.118, 0.0065), (x + 0.044, y + 0.118, 0.0065), (x + 0.044, y + 0.122, 0.0065), (x + 0.04, y + 0.122, 0.0065), "lamp-green")
    for y in (1.2, 1.42, 1.64):
        k.box((-0.268, y, -0.05), (0.268, y + 0.2, 0.004), "white-matte", "n")
        if k.lod == 0:
            breakers(k, y + 0.065, 0.037, 0, 0.004, 13, 1)
        else:
            k.quad((-0.23, y + 0.06, 0.005), (0.23, y + 0.06, 0.005), (0.23, y + 0.14, 0.005), (-0.23, y + 0.14, 0.005), "grey")
    k.box((-0.268, 1.87, -0.05), (0.268, 2.12, 0.004), "white-matte", "n")
    if k.lod == 0:
        k.box((-0.06, 1.95, 0.004), (0.06, 2.04, 0.008), "screen", "n")
        for x in (0.11, 0.14, 0.17):
            k.rod((x, 1.99, 0.004), (x, 1.99, 0.01), 0.006, "grey", 6, "q")


def rack_closed(k):
    """A rack with a perforated door."""
    w, d, h = 0.6, 0.6, 2.2
    k.box((-w / 2 + 0.002, 0.04, -d), (w / 2 - 0.002, h, -0.03), "white-matte", "b")
    if k.lod == 2:
        k.quad((-0.22, 0.25, -0.02), (0.22, 0.25, -0.02), (0.22, 2.0, -0.02), (-0.22, 2.0, -0.02), "concrete-dark")
        return
    k.box((-w / 2 + 0.03, 0, -d + 0.03), (w / 2 - 0.03, 0.04, -0.06), "graphite", "tb")
    k.box((-w / 2 + 0.006, 0.07, -0.03), (w / 2 - 0.006, h - 0.01, 0), "white-matte", "n", k.pick(0.005, 0))
    for a, b in ((0.2, 1.08), (1.14, 2.04)):
        k.box((-0.235, a, 0), (0.215, b, 0.001), k.pick("grey", "concrete-dark"), "nb" if k.lod == 0 else "nbew")
        for i in range(k.pick(9, 0)):
            x = -0.225 + 0.43 * i / 8
            k.box((x - 0.008, a + 0.01, 0.001), (x + 0.012, b - 0.01, 0.0015), "graphite", "nbtew")
    if k.lod == 0:
        k.box((0.245, 0.98, 0), (0.27, 1.2, 0.02), "graphite", "n")
        for y in (0.3, 1.9):
            k.rod((-0.293, y, -0.005), (-0.293, y + 0.07, -0.005), 0.006, "stainless", 5, "")


def rack_open(k):
    """A rack of mixed equipment for the rows behind."""
    cabinet(k, 0.6, 0.6)
    if k.lod == 2:
        k.quad((-0.24, 0.3, 0), (0.24, 0.3, 0), (0.24, 1.9, 0), (-0.24, 1.9, 0), "graphite")
        return
    rng = random.Random(4)
    y = 0.16
    for units, finish, ports in ((6, "white-matte", 0), (4, "grey", 1), (2, "graphite", 1), (1, "white-matte", 0), (2, "graphite", 1), (5, "grey", 1), (2, "white-matte", 1), (2, "white-matte", 1), (6, "graphite", 1), (3, "grey", 0), (4, "white-matte", 0)):
        h = 0.04445 * units - 0.003
        k.box((-0.2413, y, -0.1), (0.2413, y + h, 0.002), finish, "nb")
        if ports:
            if k.lod == 0:
                for row in range(max(1, units // 2)):
                    yy = y + 0.03 + 0.075 * row
                    k.quad((-0.2, yy, 0.003), (0.17, yy, 0.003), (0.17, yy + 0.022, 0.003), (-0.2, yy + 0.022, 0.003), "black" if finish != "graphite" else "steel")
                    k.quad((0.19, yy + 0.008, 0.003), (0.195, yy + 0.008, 0.003), (0.195, yy + 0.012, 0.003), (0.19, yy + 0.012, 0.003), "lamp-green")
                    x = -0.15 + 0.3 * rng.random()
                    k.tube([(x, yy + 0.01, 0.003), (x + 0.004, yy + 0.005, 0.05), (0.27, yy - 0.02, 0.035), (0.283, yy + 0.06, 0.01)], 0.0026, "fiber-yellow" if units > 2 else "cable-grey", 3, "")
            else:
                k.quad((-0.2, y + h * 0.3, 0.003), (0.17, y + h * 0.3, 0.003), (0.17, y + h * 0.6, 0.003), (-0.2, y + h * 0.6, 0.003), "steel" if finish == "graphite" else "graphite")
        y += 0.04445 * units
    for s, finish in ((1, "fiber-yellow"), (-1, "cable-grey")):
        k.tube([(s * 0.283, 0.4, 0), (s * 0.283, 1.4, 0.0), (s * 0.283, 2.1, 0.02), (s * 0.283, 2.32, RISE)], 0.012, finish, k.pick(5, 3), "")


# ── Cables of the signal ───────────────────────────────────────────────────────
CLAMP = FLOOR + 0.7


def world(name, p):
    x, y, z = RACKS[name]["at"]
    return np.array([x + p[0], y + p[1], z + p[2]])


def halves(line, inside):
    """Splits a line at the first point where `inside` holds."""
    i = next(i for i, p in enumerate(line) if inside(p))
    return line[: i + 1], line[i:]


def cords(k):
    """The patch cords of the signal and its fibres on the open trays, at true size."""
    corner, sides = k.pick(3, 2, 1), k.pick(5, 3, 3)
    if k.lod < 2:
        for which, chassis in OPEN.items():
            with k.at(*RACKS["frame"]["at"]):
                open_tray(k, tray_y(chassis, SLOT))
    for key in ("patch-access", "patch-router", "patch-frame"):
        k.tube(curve(key, corner), t.layout["cables"][key]["diameter"] / 2, "fiber-yellow", sides, "")
    for key in ("fiber-exchange", "fiber-out"):
        line = curve(key, corner)
        line = line if key == "fiber-out" else line[::-1]
        thin, _ = halves(line, lambda p: p[1] < CLAMP)
        k.tube(thin, 0.0015, "fiber-white", sides, "")
    if k.lod:
        return
    # Connectors in both ends of every cord.
    for key, a, b in (("patch-access", "connector-green", "connector-green"), ("patch-router", "white", "white"), ("patch-frame", "white", "connector-green")):
        points = [np.array(p) for p in t.layout["cables"][key]["points"]]
        for p, finish in ((points[0], a), (points[-1], b)):
            w = 0.0045
            k.box((p[0] - w, p[1] - w, p[2] - 0.012), (p[0] + w, p[1] + w, p[2] + 0.014), finish, "", 0.0008)
            k.rod((p[0], p[1], p[2] + 0.014), (p[0], p[1], p[2] + 0.034), 0.0034, finish, 6, "", 0.002)
    for which in ("switch-in", "switch-out"):
        p = world("access", access_port(which))
        k.box((p[0] - 0.0065, p[1] - 0.0045, p[2] - 0.014), (p[0] + 0.0065, p[1] + 0.0045, p[2] + 0.012), "white", "n", 0.0008)
        k.rod((p[0], p[1], p[2] + 0.012), (p[0], p[1], p[2] + 0.03), 0.0034, "white", 8, "", 0.002)


def risers(k):
    """The two outside cables between the vault and the distribution frame."""
    corner, sides = k.pick(4, 2, 1), k.pick(8, 4, 3)
    for key in ("fiber-exchange", "fiber-out"):
        c = t.layout["cables"][key]
        line = curve(key, corner)
        line = line[::-1] if key == "fiber-exchange" else line
        _, thick = halves(line, lambda p: p[1] < CLAMP)
        if key == "fiber-out":
            # Beyond the pit nobody sees it.
            keep = [p for p in thick if p[2] < PIT["z"][1]]
            thick = np.array([*keep, between(thick, PIT["z"][1] + 0.3)])
        k.tube(thick, c["diameter"] / 2, "cable-black", sides, "p")
    # What arrives from the street runs on in the pit, up to the point where the two lines meet.
    line = curve("fiber-main")
    i = next(i for i, p in enumerate(line) if p[0] < -189.9 and p[2] < PIT["z"][1])
    k.tube([between(line, PIT["z"][1] + 0.3), *line[i:]], t.layout["cables"]["fiber-main"]["diameter"] / 2, "cable-black", sides, "")


# ── Cooling plant ──────────────────────────────────────────────────────────────
def chiller(k):
    """A dry cooler, 3.2 × 1.6 × 1.7 m, with two fans on top. Origin: middle of its foot."""
    w, d, h = 3.2, 1.6, 1.5
    if k.lod == 2:
        k.box((-w / 2, 0, -d / 2), (w / 2, h + 0.15, d / 2), "white-matte", "b")
        return
    k.box((-w / 2, 0.22, -d / 2), (w / 2, h, d / 2), "white-matte", "b", k.pick(0.015, 0))
    for x in (-w / 2 + 0.1, 0, w / 2 - 0.1):
        k.box((x - 0.05, 0, -d / 2 + 0.05), (x + 0.05, 0.22, d / 2 - 0.05), "galvanised", "tb")
    for turn, across, out in ((0, w, d / 2), (180, w, d / 2), (90, d, w / 2), (270, d, w / 2)):
        with k.at(*((0, 0, out), (0, 0, -out), (out, 0, 0), (-out, 0, 0))[(0, 180, 90, 270).index(turn)], turn):
            s = across / 2 - 0.1
            louvre(k, -s, 0.36, s, h - 0.14, k.pick(9, 4), 0.02, "grey", "graphite")
    n = k.pick(16, 10)
    for x in (-0.8, 0.8):
        with k.at(x, h, 0):
            k.lathe([(0.68, 0), (0.62, 0.16), (0.6, 0.04), (0, 0.04)], "graphite" if k.lod else "grey", n)
            if k.lod == 0:
                # Guard of the fan: two rings and four bars over the blades' hub.
                for r in (0.24, 0.43):
                    k.lathe([(r, 0.15), (r - 0.012, 0.16), (r - 0.024, 0.15)], "graphite", 14)
                for a in range(4):
                    with k.at(turn=45 * a):
                        k.box((-0.6, 0.142, -0.008), (0.6, 0.15, 0.008), "graphite", "bew")
                k.lathe([(0.1, 0.04), (0.1, 0.14), (0, 0.145)], "graphite", 10)


FINISHES = [
    "tile-sand", "concrete", "concrete-dark", "section", "plaster", "ceiling", "paving", "tile-grey", "gravel", "soil", "soil-deep",
    "white", "white-matte", "grey", "graphite", "black", "screen", "glass", "aluminium", "steel", "stainless", "galvanised",
    "duct", "duct-grey", "cable-grey", "cable-black", "fiber-yellow", "fiber-white", "connector-green", "lamp-green", "marking-red",
]


def main():
    package = Package("exchange", FINISHES)
    package.part("exchange-shell", shell, 1.2, 0.75, steps=12)
    package.part("exchange-yard", yard, 1.2, 0.75, steps=12)
    package.part("exchange-chiller", chiller, 0.6, 0.75, steps=8)
    package.part("exchange-condenser", condenser, 0.4, 0.7, steps=8)
    package.part("cut-wall", cut_wall, 1.2, 0.75, steps=12)
    package.part("cut-riser", cut_riser, 1.2, 0.75, steps=12)
    package.part("cut-yard", cut_yard, 1.2, 0.75, steps=12)
    package.part("hall", hall, 1.5, 0.7, True, 12)
    package.part("hall-below", vault, 0.9, 0.75, True, 12)
    package.part("hall-overhead", overhead, 0.3, 0.7, True, 8)
    package.part("hall-row", row, 0.3, 0.7, True, 8)
    package.part("hall-cords", cords, 0.05, 0.5, True, 6)
    package.part("rack-frame", rack_frame, 0.12, 0.65, True, 10)
    package.part("rack-chassis", rack_chassis, 0.1, 0.65, True, 10)
    package.part("rack-board", rack_board, 0.1, 0.65, True, 10)
    package.part("rack-card", rack_card, 0.1, 0.65, True, 10)
    package.part("rack-access", rack_access, 0.12, 0.65, True, 10)
    package.part("rack-router", rack_router, 0.12, 0.65, True, 10)
    package.part("rack-patch", rack_patch, 0.12, 0.8, True, 10)
    package.part("rack-panel", rack_panel, 0.1, 0.65, True, 10)
    package.part("rack-power", rack_power, 0.12, 0.8, True, 10)
    package.part("rack-closed", rack_closed, 0.3, 0.7, True, 10)
    package.part("rack-open", rack_open, 0.12, 0.8, True, 10)
    package.export("--plain" not in sys.argv)


if __name__ == "__main__":
    main()
