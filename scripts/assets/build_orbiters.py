"""Two real machines for "Internet from space": .work/assets/orbiters.glb.

Run:  .work/with-blender.sh .venv/bin/python scripts/assets/build_orbiters.py [station] [gps] [--quick]   (model)
      .venv/bin/python scripts/assets/build_orbiters.py --layout                                          (layout only)

The International Space Station as it flew in December 2026, and a navigation satellite of the
generation GPS III, both at true size. Original work: measured in public photographs and drawn
from the published sizes that research/part-07/modelling-orbiters.md lists. No model file of
anybody else was used; there are no logos, flags, names or letters.

Axes are those of the engine, in metres: x forward, y up (away from the Earth), z to the right
(starboard). Origin: the station, middle of the middle truss segment; the satellite, middle of its body.
"""

import json
import pathlib
import re
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build_space as S  # noqa: E402
from build_space import Bag, beam, bend, box, facing, lathe, quads, sheet, strip, tube, turn, unit  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/space/layout/orbiters.json"
LEVELS = ("", "-mid", "-low")

# ── Measures ───────────────────────────────────────────────────────────────────
JOINT = 27.0  # where the outer truss turns with the arrays: |z|
MASTS = (33.5, 48.7)  # axes of the four pairs of wings: |z|
BLANKET = (3.95, 36.35, 4.6, 1.2)  # wing: start and end along the mast, width, half of the gap
ROLL = (3.6, 18.0, 6.0, 10)  # newer array: start, length, width, angle to the older one
AXIS = -4.7  # height of the line of modules below the truss
GPS = (1.7, 3.4, 2.4)  # body: x, y, z
GPS_WING = (1.9, 2.0, 3.56)  # yoke, width of a panel along z, its height along x; two panels


def layout():
    return {
        "about": "The space station and a navigation satellite at true size. Written by scripts/assets/build_orbiters.py --layout; do not edit by hand.",
        "file": "orbiters-1k.glb",
        "rules": [
            "Metres. x forward, y up (away from the Earth), z right. Geometry of an object with a pivot is modelled around that pivot.",
            "Versions with less detail: `-mid` and `-low` behind the same name.",
        ],
        "station": {
            "frame": "origin in the middle of the truss",
            "objects": {
                "station-body": {"holds": "inner truss, modules, large radiators, docked ships"},
                "station-starboard": {"pivot": [0, 0, 0], "axis": [0, 0, 1], "cellsFace": [1, 0, 0]},
                "station-port": {"pivot": [0, 0, 0], "axis": [0, 0, 1], "cellsFace": [1, 0, 0]},
            },
            "wingTurn": "rotation.z = a on both outer parts makes the cells face (cos a, sin a, 0).",
            "size": [71, 73, 109],
            "radius": 62,
        },
        "gps": {
            "frame": "origin in the middle of the body",
            "objects": {
                "gps-body": {"holds": "body, antennas, boom"},
                "gps-wing-south": {"pivot": [0, 0, GPS[2] / 2], "axis": [0, 0, 1], "cellsFace": [0, 1, 0]},
                "gps-wing-north": {"pivot": [0, 0, -GPS[2] / 2], "axis": [0, 0, 1], "cellsFace": [0, 1, 0]},
            },
            "wingTurn": "rotation.z = a on both wings makes the cells face (-sin a, cos a, 0).",
            "body": list(GPS),
            "size": [3.6, 5.2, round(GPS[2] + 2 * (GPS_WING[0] + 2 * GPS_WING[1] + 0.06), 2)],
            "radius": 7.6,
        },
    }


def write_layout():
    text = json.dumps(layout(), indent="\t", ensure_ascii=False)
    text = re.sub(r"\[([^\[\]{}\"]*?)\]", lambda m: "[" + " ".join(m[1].split()) + "]", text)
    LAYOUT.parent.mkdir(parents=True, exist_ok=True)
    LAYOUT.write_text(text + "\n")


# ── Shared map ─────────────────────────────────────────────────────────────────
# The helpers of build_space.py look up their patterns in these tables.
S.SHEET = 2048
S.FIELD.clear()
S.TILE.clear()
for _name, _at, _tile in (
    ("wing", (0, 0, 1024, 384), (4.6, 1.6)), ("wing-back", (0, 384, 1024, 384), (4.6, 1.6)),
    ("roll", (1024, 0, 1024, 384), (6.0, 2.25)), ("shield", (1024, 384, 512, 512), (2.2, 2.2)),
    ("ribs", (1536, 384, 512, 512), (2.2, 2.2)), ("slats", (0, 768, 512, 512), (2.2, 2.2)),
    ("cells", (512, 768, 512, 512), (0.96, 0.96)), ("radiator", (1024, 896, 512, 512), (3.4, 2.8)),
    ("quilt", (1536, 896, 512, 512), (1.5, 1.5)), ("gear", (0, 1280, 512, 512), (1.6, 1.6)),
    ("fan", (512, 1280, 512, 512), (1.9, 1.9)),
):
    S.FIELD[_name], S.TILE[_name] = _at, _tile

WHITE, CLOTH, DULL = (226, 225, 219), (214, 211, 203), (176, 175, 170)
METAL, DARK, BLACK = (188, 192, 196), (74, 74, 76), (34, 34, 37)
TAN, GOLD, ORANGE = (178, 152, 112), (188, 146, 70), (186, 96, 34)
OLIVE, STEEL = (128, 130, 118), (166, 168, 170)
PLAIN = (255, 255, 255)


def part_maps():
    n, pad = S.SHEET, S.PAD
    base, slope = np.ones((n, n, 3)), np.zeros((n, n, 2))
    orm = np.dstack([np.ones((n, n)), np.full((n, n), 0.5), np.zeros((n, n))])

    def place(name, draw):
        x, y, w, h = S.FIELD[name]
        cols, rows = w - 2 * pad, h - 2 * pad
        tw, th = S.TILE[name]
        u, v = np.meshgrid((np.arange(cols) + 0.5) / cols * tw, (rows - np.arange(rows) - 0.5) / rows * th)
        b, rough, metal, height, tilt = draw(u, v, tw / cols, th / rows)
        wrap = lambda a: np.pad(a, [(pad, pad), (pad, pad)] + [(0, 0)] * (a.ndim - 2), mode="wrap")  # noqa: E731
        at = np.s_[y : y + h, x : x + w]
        du, dv = S.slopes(np.broadcast_to(height, (rows, cols)), tw / cols)
        base[at] = wrap(np.broadcast_to(b if np.ndim(b) == 3 else np.broadcast_to(b, (rows, cols))[..., None], (rows, cols, 3)).copy())
        orm[at][..., 1] = wrap(np.broadcast_to(rough, (rows, cols)).copy())
        orm[at][..., 2] = wrap(np.broadcast_to(metal, (rows, cols)).copy())
        slope[at] = wrap(np.dstack([du, dv]) + tilt)

    def line(d, width, px):
        return np.clip((width / 2 - np.abs(d)) / px + 0.5, 0, 1)

    def off(u, pitch, shift=0.0):
        """Distance to the nearest line of a ruled pattern."""
        return (np.asarray(u) / pitch + 0.5 + shift) % 1 * pitch - pitch / 2

    def pick(u, v, pu, pv, seed, spread):
        i, j = np.floor(u / pu).astype(int), np.floor(v / pv).astype(int)
        return np.random.default_rng(seed).normal(0, spread, (j.max() + 1, i.max() + 1))[j, i]

    def wing(u, v, px, py):
        """Older arrays from the front: dark cells, pale gaps, copper-coloured film along the edges."""
        cell = np.array((0.150, 0.120, 0.150)) * (1 + pick(u, v, 0.23, 0.2, 1, 0.10))[..., None]
        gap = np.maximum(0.80 * line(off(v, 0.2), 0.015, py), 0.62 * line(off(u, 0.23), 0.015, px))
        c = cell * (1 - gap[..., None]) + np.array((0.70, 0.66, 0.62)) * gap[..., None]
        fold = line(off(v, 0.4), 0.02, py)[..., None] * 0.5
        c = c * (1 - fold) + np.array((0.62, 0.50, 0.42)) * fold
        edge = np.clip((0.07 - np.minimum(u, 4.6 - u)) / px, 0, 1)
        c = c * (1 - edge[..., None]) + np.array((0.72, 0.38, 0.14)) * edge[..., None]
        return c, 0.34 + 0.25 * np.maximum(gap, edge), 0.10, 0.0, np.dstack([pick(u, v, 2.3, 0.4, 2, 0.004), pick(u, v, 4.6, 0.4, 3, 0.012)])

    def wing_back(u, v, px, py):
        """The same from behind: film the colour of amber, with the cells faint behind it."""
        c = np.array((0.70, 0.40, 0.17)) * (1 + pick(u, v, 0.23, 0.4, 4, 0.05))[..., None]
        web = np.maximum(line(off(v, 0.2), 0.03, py), line(off(u, 0.23), 0.02, px))[..., None]
        c = c * (1 - 0.30 * web) + np.array((0.86, 0.62, 0.34)) * 0.30 * web
        c = c * (1 - 0.45 * line(off(v, 0.4), 0.025, py)[..., None])
        return c, 0.42, 0.15, 0.0, np.dstack([0 * u, pick(u, v, 4.6, 0.4, 5, 0.012)])

    def roll(u, v, px, py):
        """Newer arrays: strings of small cells on a dark mesh, a pale seam in the middle."""
        c = np.array((0.135, 0.088, 0.092)) * (1 + pick(u, v, 0.3, 0.375, 6, 0.10))[..., None]
        grid = np.maximum(0.45 * line(off(u, 0.075), 0.012, px), 0.55 * line(off(v, 0.125), 0.012, py))[..., None]
        c = c * (1 - grid) + np.array((0.42, 0.28, 0.24)) * grid
        bus = line(off(v, 0.75), 0.03, py)[..., None] * 0.7
        c = c * (1 - bus) + np.array((0.62, 0.45, 0.34)) * bus
        seam = np.maximum(line(u - 3.0, 0.16, px), np.clip((0.14 - np.minimum(u, 6 - u)) / px, 0, 1))[..., None]
        c = c * (1 - seam) + np.array((0.66, 0.52, 0.40)) * seam
        return c, 0.36 + 0.2 * seam[..., 0], 0.10, 0.0, np.dstack([pick(u, v, 0.75, 2.25, 7, 0.01), 0 * u])

    def plates(u, v, px, py, seed, pu, pv):
        s = u.shape
        tone = 0.93 + pick(u, v, pu, pv, seed, 0.020) + 0.010 * S.noise(s, 16, seed)
        seam = np.maximum(line(off(u, pu), 0.022, px), line(off(v, pv), 0.022, py))
        bolt = np.clip((0.018 - np.hypot(off(u - 0.06, pu / 4), off(v - 0.06, pv))) / px + 0.5, 0, 1)
        bolt = np.maximum(bolt, np.clip((0.018 - np.hypot(off(u - 0.06, pu), off(v - 0.06, pv / 4))) / px + 0.5, 0, 1))
        return tone * (1 - 0.48 * seam) * (1 - 0.30 * bolt), seam, bolt, pick(u, v, pu, pv, seed + 1, 0.010), pick(u, v, pu, pv, seed + 2, 0.010)

    def shield(u, v, px, py):
        c, seam, _, a, b = plates(u, v, px, py, 10, 1.1, 1.1)
        return c, 0.38 + 0.2 * seam, 0.72 - 0.5 * seam, -0.006 * seam, np.dstack([a, b])

    def ribs(u, v, px, py):
        """The laboratory: plates stiffened by crossed ribs."""
        c, seam, _, a, b = plates(u, v, px, py, 13, 1.1, 2.2)
        rib = np.maximum(line(off(u + v, 1.1) * 0.707, 0.035, px), line(off(u - v, 1.1) * 0.707, 0.035, px))
        rib *= np.clip((np.minimum(np.abs(off(u, 1.1)), np.abs(off(v, 2.2))) - 0.08) / 0.02, 0, 1)
        return c * (1 + 0.05 * rib), 0.38 + 0.2 * seam, 0.72 - 0.5 * seam, -0.006 * seam + 0.008 * rib, np.dstack([a, b])

    def slats(u, v, px, py):
        """The Japanese module: long plates between raised frames."""
        c, seam, _, a, b = plates(u, v, px, py, 16, 1.1, 0.55)
        rail = line(off(u, 1.1, 0.5), 0.07, px)
        return c * (1 - 0.10 * rail), 0.36 + 0.2 * seam, 0.72 - 0.5 * seam, -0.006 * seam + 0.010 * rail, np.dstack([a, b])

    def cells(u, v, px, py):
        c = np.array((0.085, 0.105, 0.215)) * (1 + pick(u, v, 0.08, 0.04, 19, 0.12))[..., None]
        gap = np.maximum(line(off(u, 0.08), 0.005, px), line(off(v, 0.04), 0.004, py))[..., None] * 0.75
        c = c * (1 - gap) + np.array((0.50, 0.53, 0.60)) * gap
        seam = np.maximum(line(off(u, 0.48), 0.014, px), line(off(v, 0.96), 0.014, py))[..., None]
        c = c * (1 - 0.6 * seam) + np.array((0.55, 0.55, 0.56)) * 0.6 * seam
        return c, 0.26 + 0.3 * gap[..., 0], 0.15, 0.0, np.dstack([pick(u, v, 0.48, 0.48, 20, 0.008), pick(u, v, 0.48, 0.48, 21, 0.008)])

    def radiator(u, v, px, py):
        """White paint over eleven flow tubes; barely visible, and slightly soiled."""
        s = u.shape
        tube_ = line(off(u - 0.15, 0.31), 0.05, px)
        c = 0.955 + 0.010 * S.noise(s, 30, 22) - 0.030 * tube_
        rim = np.clip((0.05 - np.minimum(np.minimum(u, 3.4 - u), np.minimum(v, 2.8 - v))) / px, 0, 1)
        return c * (1 - 0.22 * rim), 0.34, 0.0, 0.0016 * tube_, 0.0

    def quilt(u, v, px, py):
        """Woven blankets of the Russian modules: sewn squares, soft between the seams."""
        s = u.shape
        a, b = off(u, 0.5), off(v, 0.5)
        puff = np.cos(np.pi * a / 0.5) * 0 + (np.abs(a) * np.abs(b)) ** 0.5
        seam = np.maximum(line(a, 0.016, px), line(b, 0.016, py))
        soft = S.noise(s, 14, 23)
        c = 0.90 + 0.020 * S.noise(s, 24, 24) - 0.16 * seam + pick(u, v, 0.5, 0.5, 25, 0.025)
        return np.dstack([c, c * 0.985, c * 0.955]), 0.80, 0.0, 0.10 * puff + 0.006 * soft, 0.0

    def gear(u, v, px, py):
        """Equipment of the truss seen from a distance: plates, openings, covers with screws."""
        c, seam, _, a, b = plates(u, v, px, py, 27, 0.4, 0.8)
        dark = np.zeros_like(u)
        r = np.random.default_rng(28)
        for _ in range(7):
            x, y = r.uniform(0.12, 1.48, 2)
            w, h = r.uniform(0.05, 0.14), r.uniform(0.04, 0.10)
            dark = np.maximum(dark, np.clip(np.minimum(w - np.abs(u - x), h - np.abs(v - y)) / px, 0, 1) * r.uniform(0.35, 0.75))
        for _ in range(5):
            x, y, q = *r.uniform(0.15, 1.45, 2), r.uniform(0.05, 0.11)
            dark = np.maximum(dark, np.clip((q - np.hypot(u - x, v - y)) / px, 0, 1) * 0.6)
        return c * (1 - 0.75 * dark), 0.60, 0.10, -0.006 * seam - 0.012 * dark, np.dstack([a, b])

    def fan(u, v, px, py):
        """A round array that opens like a fan: ten leaves with cells, amber film between them."""
        x, y = u - 0.95, v - 0.95
        r, a = np.hypot(x, y), np.arctan2(y, x)
        leaf = off(a, 2 * np.pi / 10)
        inside = np.clip((0.105 + 0.16 * r - np.abs(leaf) * r) / px, 0, 1) * np.clip((r - 0.22) / px, 0, 1)
        cell = np.array((0.10, 0.085, 0.15)) * (1 + pick(u, v, 0.05, 0.05, 30, 0.12))[..., None]
        film = np.array((0.74, 0.37, 0.11))
        mesh = np.maximum(line(off(r, 0.10), 0.008, px), line(leaf * r, 0.010, px))[..., None] * 0.6
        c = film * (1 - inside[..., None]) + cell * inside[..., None]
        c = c * (1 - mesh * inside[..., None]) + film * 0.8 * mesh * inside[..., None]
        return c, 0.38, 0.1, 0.0, 0.0

    for name, draw in {
        "wing": wing, "wing-back": wing_back, "roll": roll, "shield": shield, "ribs": ribs, "slats": slats,
        "cells": cells, "radiator": radiator, "quilt": quilt, "gear": gear, "fan": fan,
    }.items():
        place(name, draw)
    for i, (rough, metal) in enumerate(S.FINISH.values()):
        orm[n - 64 :, i * 64 : i * 64 + 64, 1:] = (rough, metal)
    return {
        "base": np.uint8(np.clip(base, 0, 1) * 255 + 0.5),
        "normal": S.to_normal(slope[..., 0], slope[..., 1]),
        "orm": np.uint8(np.clip(orm, 0, 1) * 255 + 0.5),
    }


# ── Parts that several things share ────────────────────────────────────────────
def skin(radius, y0, y1, field, sides, around, paint=PLAIN, r1=None):
    """Outside of a cylinder or cone about y, paved with a field `around` times."""
    r1 = radius if r1 is None else r1
    _, th = S.TILE[field]
    rows = max(1, round((y1 - y0) / th))
    step = max(1, round(sides / around))
    a = np.linspace(0, 2 * np.pi, around * step + 1)
    k = np.arange(around * step)
    v, n, uv, f = [], [], [], []
    slant = (radius - r1) / max(y1 - y0, 1e-6)
    for row in range(rows):
        s0, s1 = row / rows, (row + 1) / rows
        q = np.empty((len(k), 4, 3))
        m = np.empty_like(q)
        t = np.empty((len(k), 4, 2))
        for c, (da, s) in enumerate(((0, s0), (1, s0), (1, s1), (0, s1))):
            r, ang = radius + (r1 - radius) * s, a[k + da]
            q[:, c] = np.stack([r * np.cos(ang), np.full(len(k), y0 + (y1 - y0) * s), -r * np.sin(ang)], -1)
            m[:, c] = np.stack([np.cos(ang), np.full(len(k), slant), -np.sin(ang)], -1)
            t[:, c] = S.field_uv(field, (k % step + da) / step, np.full(len(k), float(s == s1)))
        first = sum(len(x) for x in v)
        v.append(q.reshape(-1, 3))
        n.append(m.reshape(-1, 3))
        uv.append(t.reshape(-1, 2))
        i = first + 4 * k[:, None]
        f.append(np.concatenate([i + (0, 1, 2), i + (0, 2, 3)]))
    return Bag().add(np.concatenate(v), np.concatenate(n), np.concatenate(f), paint, uv=np.concatenate(uv))


def pave(size, at, field, paint=PLAIN, m=None, bevel=0.0):
    """A block whose six sides carry a pattern."""
    w, h, d = size
    bag = Bag()
    for o, right, up, a, b in (
        ((-w / 2, -h / 2, d / 2), (1, 0, 0), (0, 1, 0), w, h), ((w / 2, -h / 2, -d / 2), (-1, 0, 0), (0, 1, 0), w, h),
        ((w / 2, -h / 2, d / 2), (0, 0, -1), (0, 1, 0), d, h), ((-w / 2, -h / 2, -d / 2), (0, 0, 1), (0, 1, 0), d, h),
        ((-w / 2, h / 2, d / 2), (1, 0, 0), (0, 0, -1), w, d), ((-w / 2, -h / 2, -d / 2), (1, 0, 0), (0, 0, 1), w, d),
    ):
        tw, th = S.TILE[field]
        bag.put(S.tiled(o, right, up, a, b, field, paint, size=(a / max(1, round(a / tw)), b / max(1, round(b / th))), most=99))
    return Bag().put(bag, at, m)


def cloth(origin, right, up, width, height, seed, paint=CLOTH, detail=0, puff=0.07, step=0.42):
    """White blankets of the truss: the crumpled sheet of build_space.py, matt and at a larger scale."""
    if detail == 2:
        o, r, u = np.asarray(origin, float), unit(right) * width, unit(up) * height
        return Bag().add([o, o + r, o + r + u, o + u], np.cross(r, u), [(0, 1, 2), (0, 2, 3)], paint, uv=[(0, 0), (width, 0), (width, height), (0, height)], mat="cloth")
    r = np.random.default_rng(seed)
    pins = [(x + r.uniform(-0.1, 0.1), y) for x in np.arange(0.2, width, 1.15) for y in (0.06, height - 0.06)]
    bag = S.blanket(origin, right, up, width, height, seed, paint, 1, pins, puff, step / 2.4 * (1, 2.2)[detail])
    bag.parts = [(*p[:5], "cloth") for p in bag.parts]
    return bag


def wrapped(size, at, seed, paint=CLOTH, detail=0, m=None):
    """A box under a blanket."""
    w, h, d = size
    bag = Bag()
    for k, (o, right, up, a, b) in enumerate((
        ((-w / 2, -h / 2, d / 2), (1, 0, 0), (0, 1, 0), w, h), ((w / 2, -h / 2, -d / 2), (-1, 0, 0), (0, 1, 0), w, h),
        ((w / 2, -h / 2, d / 2), (0, 0, -1), (0, 1, 0), d, h), ((-w / 2, -h / 2, -d / 2), (0, 0, 1), (0, 1, 0), d, h),
        ((-w / 2, h / 2, d / 2), (1, 0, 0), (0, 0, -1), w, d), ((-w / 2, -h / 2, -d / 2), (1, 0, 0), (0, 0, 1), w, d),
    )):
        bag.put(cloth(o, right, up, a, b, seed * 7 + k, paint, detail, 0.05, 0.5))
    return Bag().put(bag, at, m)


def rod(p, q, r, paint=DULL, finish="paint", sides=4):
    return tube([p, q], r, sides, paint, finish, caps=False)


def lattice(z0, z1, bays, size, detail, bars=(0.10, 0.07, 0.05), paint=WHITE, centre=(0, 0)):
    """Open framework along z: four corner bars, frames and crossed struts."""
    hx, hy = size[0] / 2, size[1] / 2
    bag = Bag()
    c = [np.array((centre[0] + sx * hx, centre[1] + sy * hy)) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    at = lambda p, z: (p[0], p[1], z)  # noqa: E731
    z = np.linspace(z0, z1, bays + 1)
    b = 0.02 if detail == 0 else 0
    for p in c:
        bag.put(beam(at(p, z0), at(p, z1), bars[0] * 2, bars[0] * 2, paint, "paint", b))
    if detail == 2:
        return bag
    for i, s in enumerate(z):
        for k in range(4):
            bag.put(beam(at(c[k], s), at(c[(k + 1) % 4], s), bars[1] * 2, bars[1] * 2, paint, "paint", 0))
        if i < bays and detail == 0:
            for k in range(4):
                a, d = (c[k], c[(k + 1) % 4]) if (i + k) % 2 else (c[(k + 1) % 4], c[k])
                bag.put(rod(at(a, s), at(d, z[i + 1]), bars[2], paint, "paint", 5))
    return bag


def rails(bag, r, y0, y1, count, detail, seed=0, rise=0.11):
    """Handrails and small boxes on the outside of a module about y."""
    if detail:
        return
    g = np.random.default_rng(seed)
    for _ in range(count):
        a, y = g.uniform(0, 2 * np.pi), g.uniform(y0 + 0.5, y1 - 0.5)
        out = np.array([np.cos(a), 0, np.sin(a)])
        along = np.array([0, 1.0, 0]) if g.random() < 0.6 else np.cross(out, (0, 1, 0))
        p = out * (r + rise) + (0, y, 0)
        l = g.uniform(0.25, 0.5)
        bag.put(rod(p - along * l, p + along * l, 0.022, TAN, "anodised", 4))
        for s in (-1, 1):
            q = p + along * l * s * 0.9
            bag.put(rod(q, q - out * rise * 1.1, 0.018, STEEL, "paint", 3))
        if g.random() < 0.5:
            o = out * (r + 0.05) + (0, g.uniform(y0 + 0.4, y1 - 0.4), 0)
            bag.put(box(g.uniform(0.12, 0.42, 3) * (1, 1, 0.5), o, (DULL, WHITE, TAN, DARK)[g.integers(4)], "paint", 0.01, facing(out)))


def module(r, length, field, detail, seed=0, paint=METAL, ends=(1.25, 1.25), cone=0.62, finish="anodised", fittings=26):
    """A pressurised module about y, from 0 to `length`: plated cylinder with a cone at each end."""
    sides = (36, 18, 12)[detail]
    bag = Bag()
    bag.put(skin(r, cone, length - cone, field, sides, 6, paint))
    for y, s, e in ((cone, -1, ends[0]), (length - cone, 1, ends[1])):
        prof = [(r + 0.03, y - 0.10 * s), (r + 0.03, y), (r - 0.10, y + 0.02 * s), (e, y + cone * 0.88 * s), (e, y + cone * s), (0, y + cone * s)]
        tone = np.asarray(paint, float) * 0.86
        bag.put(lathe(prof[:2] + prof[2:] if detail < 2 else prof[1:], sides, tone, finish, sharp=20))
    rails(bag, r, cone, length - cone, fittings, detail, seed)
    return bag


def ring(y, r, width, high, sides, paint=STEEL, finish="cast"):
    return lathe([(r, y), (r + high, y), (r + high, y + width), (r, y + width)], sides, paint, finish)


def port(detail, r=1.15, l=0.35, paint=METAL):
    """A round docking port with its hatch and the petals around it."""
    sides = (28, 14, 8)[detail]
    bag = Bag().put(lathe([(r + 0.12, 0), (r + 0.12, l * 0.7), (r, l), (r * 0.82, l), (r * 0.80, l * 0.55), (0.42, l * 0.55), (0.40, l * 0.75), (0, l * 0.75)], sides, paint, "anodised"))
    if detail == 0:
        for k in range(8):
            a = k * np.pi / 4
            out = np.array([np.cos(a), 0, np.sin(a)])
            bag.put(box((0.30, 0.16, 0.30), out * r * 0.93 + (0, l + 0.02, 0), (DULL, TAN)[k % 2], "paint", 0.01, facing((0, 1, 0), out)))
    return bag


def adapter(detail, l=1.86):
    """Mating adapter: a black crooked cone with a bright ring in front."""
    sides = (28, 14, 8)[detail]
    n = (5, 3, 2)[detail]
    t = np.linspace(0, 1, n)
    a = np.linspace(0, 2 * np.pi, sides + 1)
    r = 1.15 - 0.42 * t
    v = np.stack([r[:, None] * np.cos(a) + 0.16 * t[:, None], np.repeat(t[:, None] * l * 0.72, sides + 1, 1), -r[:, None] * np.sin(a)], -1)
    bag = Bag().put(sheet(v, True, DARK, "matt", wrap=True))
    if np.einsum("ij,ij->", bag.parts[0][1], bag.parts[0][0] * (1, 0, 1)) < 0:
        bag = Bag().put(sheet(v, False, DARK, "matt", wrap=True))
    bag.put(lathe([(0.78, l * 0.70), (0.92, l * 0.72), (0.92, l * 0.92), (0.80, l), (0.62, l), (0.60, l * 0.9), (0, l * 0.9)], sides, WHITE, "paint"), (0.16, 0, 0))
    if detail == 0:
        g = np.random.default_rng(3)
        for k in range(14):
            b, y = g.uniform(0, 6.28), g.uniform(0.15, l * 0.6)
            q = 1.17 - 0.42 * y / (l * 0.72)
            out = np.array([np.cos(b), 0, -np.sin(b)])
            bag.put(box(g.uniform(0.10, 0.34, 3) * (1, 1, 0.6), out * q + (0.16 * y / l, y, 0), (WHITE, DULL, TAN)[k % 3], "paint", 0.01, facing(out)))
    return bag


def panels(width, length, count, detail, field="cells", paint=PLAIN, back=DARK, thick=0.05, fold=0.0, gap=0.06):
    """Solar panels in a row along z: cells on +y; `fold` degrees turn them alternately, like a screen."""
    bag, at = Bag(), np.zeros(3)
    l = length / count - gap
    for k in range(count):
        m = turn((1, 0, 0), fold * (1 if k % 2 else -1))
        one = box((width, thick, l), (0, 0, l / 2), back, "paint", 0)
        one.put(S.tiled((-width / 2 + 0.03, thick / 2 + 0.004, l - 0.03), (1, 0, 0), (0, 0, -1), width - 0.06, l - 0.06, field, paint, size=(S.TILE[field][0], S.TILE[field][1]) if detail < 2 else (width - 0.06, l - 0.06), most=99))
        bag.put(one, at, m)
        at = at + m @ np.array([0, 0, l + gap])
    if detail < 2:
        bag.put(beam((0, -thick, -0.3), (0, -thick, length if not fold else 0.1), 0.06, 0.06, STEEL, "paint", 0))
    return bag


def ship(kind, detail):
    """A Russian ship about y, docked at 0 and pointing up: round compartment, capsule or tanks, engines, two wings."""
    soyuz = kind == "soyuz"
    sides = (28, 14, 8)[detail]
    wrap = OLIVE if soyuz else (150, 150, 140)
    bag = Bag()
    bag.put(lathe([(0.0, 0.0), (0.62, 0.0), (0.66, 0.22), (0.45, 0.30)], sides, STEEL, "cast"))
    if soyuz:
        ball = [(1.12 * np.cos(t), 1.42 + 1.12 * np.sin(t)) for t in np.radians(np.linspace(-66, 62, (9, 6, 4)[detail]))]
        bag.put(lathe(ball, sides, wrap, "matt", sharp=50))
        bag.put(lathe([(0.55, 2.4), (0.62, 2.62), (0.95, 3.05), (1.09, 3.7), (1.09, 4.35)], sides, np.array(wrap) * 0.82, "matt", sharp=50))
    else:
        bag.put(lathe([(0.45, 0.3), (0.95, 0.55), (1.12, 1.0), (1.12, 2.15), (0.86, 2.6), (1.08, 2.75), (1.08, 4.35)], sides, wrap, "matt", sharp=30))
    bag.put(skin(1.10, 4.35, 5.35, "quilt", sides, 4, (232, 232, 226)))
    bag.put(lathe([(1.10, 5.35), (1.36, 6.35), (1.36, 6.75), (1.22, 6.80), (1.10, 6.62), (0.5, 6.62), (0.36, 6.5), (0.42, 6.9), (0.36, 6.9), (0, 6.6)], sides, (214, 216, 212), "paint", sharp=20))
    for s in (-1, 1):
        wing = panels(1.35, 4.15, 4, detail, "cells", back=(168, 152, 118))
        bag.put(wing, (0, 5.9, s * 1.45), turn((0, 1, 0), 0 if s > 0 else 180) @ turn((0, 0, 1), 0))
    if detail == 0:
        g = np.random.default_rng(len(kind))
        for k in range(18):
            b, y = g.uniform(0, 6.28), g.uniform(2.8, 6.3)
            out = np.array([np.cos(b), 0, np.sin(b)])
            bag.put(box(g.uniform(0.08, 0.30, 3), out * (1.12 + 0.2 * max(0, y - 5.35)) + (0, y, 0), (WHITE, DULL, DARK)[k % 3], "paint", 0.01, facing(out)))
        for b in (0.7, 3.84):
            out = np.array([np.cos(b), 0, np.sin(b)])
            bag.put(rod(out * 0.8 + (0, 0.9, 0), out * 1.9 + (0, 0.3, 0), 0.03, STEEL, "steel", 5))
            bag.put(S.small_dish(out * 1.9 + (0, 0.3, 0), (0, -1, 0), 0.24, 1))
    return bag


# ── The station ────────────────────────────────────────────────────────────────
def inner_truss(detail):
    """The middle 54 metres, which do not turn."""
    bag = Bag()
    size, end = (3.0, 3.9), 20.4
    bays = 18
    bag.put(lattice(-end, end, bays, size, detail, (0.10, 0.07, 0.045)))
    z = np.linspace(-end, end, bays + 1)
    g = np.random.default_rng(40)
    tones = (WHITE, CLOTH, DULL, (160, 156, 146), (98, 98, 98), WHITE)
    for k in range(bays):
        a, b = z[k], z[k + 1]
        mid, l = (a + b) / 2, b - a
        if detail < 2:  # equipment in the bays, seen between the bars
            for y, h in ((-0.95, 1.5), (0.75, 1.5)):
                w = g.uniform(1.5, 2.2)
                bag.put(pave((w, h * g.uniform(0.75, 1), l * g.uniform(0.62, 0.86)), (g.uniform(-0.25, 0.05), y, mid + g.uniform(-0.12, 0.12)), "gear", tones[g.integers(6)]))
        else:
            bag.put(pave((2.0, 3.0, l), (0, 0, mid), "gear", DULL))
        if detail == 0:
            for _ in range(5):
                s = g.uniform(0.15, 0.55, 3)
                face = g.integers(3)
                p = [(1.5, g.uniform(-1.5, 1.0)), (-1.5, g.uniform(-1.5, 1.5)), (g.uniform(-1.2, 1.2), 1.95)][face]
                bag.put(box(s, (*p, mid + g.uniform(-0.9, 0.9)), (WHITE, DULL, TAN, DARK)[g.integers(4)], "paint", 0.015))
    # Blankets: the lower front edge, the top and most of the underside are covered.
    for s in (-1, 1):
        bag.put(cloth((1.56, -1.95, s * 10.3 + 10.0), (0, 0, -1), (0, 1, 0), 20.0, 0.62, 41 + s, detail=detail))
        bag.put(cloth((1.56, 1.15, s * 10.3 + 10.0), (0, 0, -1), (0, 1, 0), 20.0, 0.75, 44 + s, (196, 194, 188), detail))
        bag.put(cloth((-0.9, 2.02, s * 10.3 + 10.0), (0, 0, -1), (1, 0, 0), 20.0, 2.3, 47 + s, detail=detail) if False else cloth((-0.9, 2.02, s * 10.3 + 10.0), (1, 0, 0), (0, 0, -1), 2.3, 20.0, 47 + s, detail=detail))
        bag.put(cloth((1.4, -2.02, s * 10.3 + 10.0), (-1, 0, 0), (0, 0, -1), 2.5, 20.0, 50 + s, detail=detail))
        bag.put(cloth((-1.56, 0.4, s * 10.3 - 10.0), (0, 0, 1), (0, 1, 0), 20.0, 1.3, 53 + s, (204, 201, 192), detail))
    # The white roof over the middle segment, and the rails on which the robot arm travels.
    if detail < 2:
        bag.put(pave((1.6, 0.5, 8.6), (-0.6, 2.3, 0), "gear", WHITE))
        for s in (-1, 1):
            bag.put(pave((1.6, 0.4, 2.2), (-0.6, 2.2, s * 5.2), "gear", WHITE, turn((1, 0, 0), s * 10)))
        for y in (1.02, -1.16):
            bag.put(beam((1.72, y, -26), (1.72, y, 26), 0.13, 0.11, STEEL, "steel", 0))
    # Struts down to the laboratory.
    for sx, sz in ((1, 1), (1, -1), (-1, 1), (-1, -1)) if detail < 2 else ():
        bag.put(rod((sx * 1.3, -1.9, sz * 4.0), (1.9 + sx * 2.0, AXIS + 1.7, sz * 1.5), 0.09, WHITE, sides=6))
        bag.put(rod((sx * 1.3, -1.9, sz * 1.6), (1.9 + sx * 2.0, AXIS + 1.7, sz * 1.5), 0.07, WHITE, sides=6))
    # Between the covered truss and the joint that turns: open bars with platforms for spare parts.
    for s in (-1, 1):
        bag.put(lattice(s * end, s * (JOINT - 1.0), 3, size, detail, (0.10, 0.08, 0.055)))
        sides = (40, 20, 12)[detail]
        wheel = lathe([(0.5, -0.75), (1.35, -0.7), (1.62, -0.55), (1.62, 0.10), (1.40, 0.16), (0.4, 0.2)], sides, (200, 199, 194), "paint", sharp=30)
        bag.put(wheel, (0, 0, s * (JOINT - 0.35)), facing((0, 0, s)))
        if detail < 2:
            for k in range(4):
                bag.put(pave(g.uniform(0.6, 1.3, 3), (g.uniform(-0.6, 0.6), g.uniform(-0.9, 0.9), s * (21.3 + 1.25 * k)), "gear", tones[g.integers(4)]))
        for up, z0, deep, sx in ((1, 24.6, 4.3, 0.2), (-1, 23.6, 4.4, -0.4)):
            if s < 0:
                z0 += 0.6
            bag.put(platform(detail, 60 + s + 3 * up), (sx, up * 2.1, s * z0), facing((0, up, 0), (s, 0, 0)))
    bag.put(detector(detail), (-0.6, 2.0, 18.6))
    bag.put(platform(detail, 71, 3.6), (-0.4, -2.1, 18.2), facing((0, -1, 0), (1, 0, 0)))
    return bag


def platform(detail, seed, high=4.4):
    """A pallet that stands off the truss along +y, with spare parts bolted to both sides."""
    g = np.random.default_rng(seed)
    bag = Bag()
    bag.put(box((0.30, high - 0.6, 3.2), (0, high / 2 + 0.3, 0), DULL, "paint", 0.03 if detail == 0 else 0))
    bag.put(box((0.7, 0.9, 0.9), (0, 0.3, 0), STEEL, "paint", 0))
    for side in (-1, 1):
        for y in np.arange(1.1, high - 0.2, 1.35):
            for z in (-0.85, 0.75):
                if g.random() < 0.18:
                    continue
                s = np.array([g.uniform(0.5, 1.15), g.uniform(0.8, 1.2), g.uniform(0.9, 1.4)])
                at = (side * (0.15 + s[0] / 2), y, z)
                tone = (WHITE, CLOTH, (190, 186, 174), DULL)[g.integers(4)]
                kind = g.random()
                if detail == 2 or kind < 0.45:
                    bag.put(pave(s, at, "gear", tone))
                elif kind < 0.8:
                    bag.put(wrapped(s, at, seed + int(y * 10), tone, detail))
                else:
                    bag.put(lathe([(0, 0), (s[1] / 2, 0.05), (s[1] / 2, s[0]), (s[1] * 0.35, s[0] + 0.12), (0, s[0] + 0.14)], (16, 8, 6)[detail], tone, "paint", (side * 0.15, y, z), (side, 0, 0)))
    return bag


def detector(detail):
    """The large particle detector on the upper side of the truss: a wrapped drum on a frame."""
    sides = (16, 10, 8)[detail]
    bag = Bag()
    bag.put(lathe([(0, 0.5), (1.1, 0.5), (1.55, 1.0), (1.55, 2.6), (1.15, 3.1), (0.25, 3.15), (0.22, 3.0), (0, 3.0)], sides, CLOTH, "matt", sharp=20))
    for s in (-1, 1):
        bag.put(pave((2.6, 2.4, 0.12), (0, 1.8, s * 1.75), "radiator", (236, 236, 232), turn((1, 0, 0), s * -8)))
        bag.put(wrapped((0.7, 1.1, 1.6), (s * 1.75, 1.3, 0), 80 + s, WHITE, detail))
    if detail == 0:
        for sx in (-1, 1):
            for sz in (-1, 1):
                bag.put(rod((sx * 1.4, 0, sz * 1.5), (sx * 1.1, 1.0, sz * 1.1), 0.07, STEEL, sides=6))
    return bag


def radiators(columns, count, size, detail, zig=5.0):
    """White panels that unfold along −x from the truss, hinged to each other, slightly bent at each hinge."""
    w, l = size
    bag = Bag()
    pitch = w + 0.42
    for c in range(columns):
        z = (c - (columns - 1) / 2) * pitch
        at = np.array([0.0, 0.0, z])
        bag.put(box((0.5, 0.4, w), at + (0.2, 0, 0), DULL, "paint", 0))
        for k in range(count):
            m = turn((0, 0, 1), zig * (1 if k % 2 else -1))
            t = 0.05
            right, out = np.array([0, 0, 1.0]), m @ np.array([-1.0, 0, 0])
            up = m @ np.array([0, 1.0, 0])
            for s in (1, -1):
                o = at + up * t / 2 * s - right * (w / 2) * s
                bag.put(S.tiled(o, right * s, out, w, l - 0.07, "radiator", (242, 243, 242), size=(w, l - 0.07), most=99))
            if detail < 2:
                for s in (-1, 1):
                    q = at + right * s * w / 2
                    bag.put(strip_edge(q, q + out * (l - 0.07), right * s, t))
                hinge = at + out * (l - 0.035)
                bag.put(rod(hinge - right * w / 2, hinge + right * w / 2, 0.05, (70, 70, 72), "steel", 4))
            if detail == 0:  # folding arms along both edges
                for s in (-1, 1):
                    q = at + right * s * (w / 2 + 0.09)
                    b = -0.28 if k % 2 else 0.28
                    bag.put(rod(q, q + out * l / 2 + up * b, 0.030, STEEL, "steel", 4))
                    bag.put(rod(q + out * l / 2 + up * b, q + out * l, 0.030, STEEL, "steel", 4))
            at = at + out * l
    return bag


def strip_edge(p, q, n, t):
    p, q = np.asarray(p), np.asarray(q)
    u = np.array([0, t / 2, 0])
    return Bag().add([p - u, p + u, q + u, q - u], n, [(0, 1, 2), (0, 2, 3)], (150, 150, 150), "paint")


def arm(points, detail, r=0.18, paint=WHITE):
    """A robot arm: round booms between fat joints."""
    bag = Bag()
    s = (12, 8, 5)[detail]
    p = [np.asarray(q, float) for q in points]
    for a, b in zip(p, p[1:]):
        bag.put(tube([a, b], r, s, paint, "matt", caps=False))
        if detail == 0:
            d = unit(b - a)
            for t in (0.12, 0.5, 0.88):
                q = a + (b - a) * t
                bag.put(tube([q - d * 0.10, q + d * 0.10], r * 1.16, s, DULL, "paint"))
    for q, d in zip(p, [p[1] - p[0]] + [b - a for a, b in zip(p, p[1:])]):
        side = unit(np.cross(d, (0.2, 1, 0.1)))
        bag.put(lathe([(0, -0.34), (r * 1.5, -0.34), (r * 1.5, 0.34), (0, 0.34)], s, (206, 204, 196), "matt", q, side))
        bag.put(box((r * 2.6, r * 2.6, r * 3), q, WHITE, "matt", 0.04 if detail == 0 else 0, facing(d)))
    return bag


def robots(detail):
    """The carriage on the front of the truss with the large arm and the two-handed robot."""
    bag = Bag()
    z = 5.6
    bag.put(wrapped((1.1, 2.4, 3.6), (2.35, 0.1, z), 90, CLOTH, detail))
    bag.put(pave((0.5, 3.4, 1.2), (2.2, 0, z), "gear", DULL))
    bag.put(arm([(2.9, 0.9, z - 0.8), (3.9, 2.2, z - 1.0), (3.4, 4.6, z - 6.6), (5.0, 1.4, z - 2.6), (5.7, 0.6, z - 2.4)], detail))
    body = np.array([4.0, -0.2, z + 2.4])
    bag.put(wrapped((0.75, 2.4, 0.9), body, 92, WHITE, detail))
    for s in (-1, 1):
        q = body + (0.2, 0.9, s * 0.6)
        bag.put(arm([q, q + (0.8, 0.2, s * 0.9), q + (1.3, -0.9, s * 0.7), q + (1.5, -1.5, s * 0.5)], max(detail, 1) if detail else 0, 0.11, WHITE))
    if detail < 2:
        g = np.random.default_rng(93)
        for _ in range(12):
            bag.put(box(g.uniform(0.2, 0.7, 3), (g.uniform(2.7, 3.4), g.uniform(-1.4, 1.5), z + g.uniform(-2, 2)), (WHITE, DULL, TAN)[g.integers(3)], "paint", 0.015 if detail == 0 else 0))
    return bag


def modules(detail):
    bag = Bag()
    fwd, aft, up, down, port_, star = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, -1), (0, 0, 1))

    def put(thing, at, axis, roll=0):
        bag.put(thing, at, facing(axis) @ turn((0, 1, 0), roll))

    y = AXIS
    # Laboratory, the node in front of it, the European and the Japanese laboratory.
    put(module(2.15, 8.5, "ribs", detail, 1, (186, 189, 192)), (-2.35, y, 0), fwd)
    put(module(2.15, 6.7, "shield", detail, 2, (190, 192, 194)), (6.15, y, 0), fwd)
    for axis in (port_, star, up, down):
        put(port(detail), np.array([10.6, y, 0]) + 2.05 * np.array(axis), axis)
    put(module(2.24, 6.9, "shield", detail, 3, (186, 194, 202), ends=(1.2, 1.5)), (10.6, y, 2.45), star)
    put(module(2.2, 11.2, "slats", detail, 4, (196, 200, 204), ends=(1.2, 1.9), cone=0.5), (10.6, y, -2.45), port_)
    put(module(2.2, 3.9, "shield", detail, 5, (192, 198, 204), ends=(1.6, 1.9), cone=0.4, fittings=10), (10.6, y + 2.1, -10.9), up)
    g = np.random.default_rng(100)
    # Outside platform of the Japanese laboratory, with experiments plugged in around it.
    plate = (10.6, y - 0.4, -17.4)
    bag.put(pave((3.8, 1.3, 5.0), plate, "gear", (206, 205, 198)))
    bag.put(box((1.5, 1.4, 1.4), (10.6, y - 0.1, -14.3), DULL, "paint", 0.03 if detail == 0 else 0))
    for sx, zs in ((1, (-15.8, -17.5, -19.2)), (-1, (-15.8, -17.5, -19.2))):
        for k, z in enumerate(zs):
            bag.put(pave((1.9, g.uniform(0.8, 1.1), g.uniform(0.75, 1.0)), (10.6 + sx * 2.95, plate[1] + 0.2, z), "gear", (WHITE, CLOTH, (196, 196, 190))[k]))
    for x in (9.6, 11.6):
        bag.put(pave((0.9, 0.8, 1.9), (x, plate[1] + 0.1, -20.9), "gear", WHITE))
    if detail < 2:
        bag.put(arm([(11.6, y + 1.5, -13.9), (12.6, y + 3.4, -14.6), (12.9, y + 0.6, -18.6), (12.6, y + 0.2, -19.4)], detail, 0.14))
        for x, z in ((9.4, -15.0), (12.0, -15.1), (9.3, -19.7), (11.9, -19.8)):
            bag.put(lathe([(0, 0), (0.16, 0), (0.16, 0.26), (0, 0.26)], 10, (206, 164, 52), "paint", (x, plate[1] + 0.62, z)))
        # Platforms outside the European laboratory.
        bag.put(lattice(9.1, 10.2, 1, (2.6, 2.4), detail, (0.05, 0.04, 0.03), DULL, (10.6, y + 0.3)))
        for x, dy in ((9.6, 1.0), (11.7, 0.9), (10.7, -0.9)):
            bag.put(pave(g.uniform(0.8, 1.25, 3), (x, y + dy, 10.3), "gear", (WHITE, CLOTH)[int(dy > 0.95)]))
    # Front: mating adapters, one with a crew ship.
    put(adapter(detail), (12.85, y, 0), fwd)
    put(adapter(detail), (10.6, y + 2.35, 0), up)
    put(capsule(detail), (14.72, y - 0.1, 0), fwd, 20)
    # The first node with the airlock, the third node, the store and the rest around them.
    put(module(2.15, 5.5, "shield", detail, 6, (178, 180, 180)), (-7.85, y, 0), fwd)
    for axis in (port_, star, up, down):
        put(port(detail, paint=DULL), np.array([-5.1, y, 0]) + 2.05 * np.array(axis), axis)
    put(module(2.0, 3.2, "shield", detail, 7, (196, 194, 186), cone=0.45, fittings=12), (-5.1, y, 2.45), star)
    put(module(1.15, 2.6, "quilt", detail, 8, (214, 212, 204), ends=(1.0, 0.9), cone=0.25, fittings=8), (-5.1, y, 5.6), star)
    for k in range(4):
        a = np.radians(45 + 90 * k)
        bag.put(lathe([(0, 0), (0.42, 0.12), (0.46, 0.4), (0.46, 0.75), (0.40, 1.0), (0, 1.12)], (16, 8, 6)[detail], WHITE, "matt", (-5.1 + 2.2 * np.cos(a) - 0.5, y + 2.2 * np.sin(a), 4.1), fwd))
    put(module(2.15, 6.7, "shield", detail, 9, (188, 190, 190)), (-5.1, y, -2.45), port_)
    put(cupola(detail), (-5.1, y - 2.1, -7.2), down)
    put(module(2.25, 6.4, "shield", detail, 10, (182, 188, 194), ends=(1.2, 1.35), fittings=8), (-2.7, y, -7.2), fwd)
    put(balloon(detail), (-7.35, y, -7.2), aft)
    put(lathe([(0.95, 0), (1.0, 0.1), (1.0, 1.25), (0.7, 1.7), (0.2, 1.8), (0, 1.8)], (24, 12, 8)[detail], (206, 206, 200), "anodised", sharp=25), (-5.1, y, -9.15), port_)
    put(cargo(detail), (-5.1, y - 2.45, 0), down)
    # On top of the first node: the first piece of truss, gyroscopes, the two dishes to the relay satellites.
    bag.put(pave((3.4, 2.3, 3.4), (-5.3, y + 3.55, 0), "gear", (196, 192, 182)))
    if detail < 2:
        bag.put(wrapped((2.6, 1.0, 2.6), (-5.3, y + 5.2, 0), 101, WHITE, detail))
        for k in range(4):
            bag.put(lathe([(0, 0), (0.62, 0.05), (0.66, 0.5), (0.45, 0.95), (0, 1.05)], (18, 10, 6)[detail], (206, 204, 196), "matt", (-7.0, y + 3.0 + 1.1 * (k // 2), (k % 2 - 0.5) * 1.5), aft))
    for s, hi, look in ((1, 5.4, (0.25, 1, 0.1)), (-1, 4.9, (0.1, 1, -0.5))):
        foot, head = np.array([-5.9, y + 5.0, s * 1.0]), np.array([-6.4, y + 3.2 + hi, s * 3.2])
        bag.put(rod(foot, head, 0.09, TAN, "paint", (8, 6, 4)[detail]))
        bag.put(dish(0.92, detail), head + (0, 0.35, 0), facing(look))
    # The Russian half.
    put(adapter(detail), (-7.85, y, 0), aft)
    put(functional(detail, "zarya"), (-9.7, y, 0), aft)
    put(service(detail), (-22.6, y, 0), aft)
    put(functional(detail, "nauka"), (-23.9, y - 1.35, 0), down)
    bottom = y - 1.35 - 12.9
    ball = [(1.65 * np.cos(t), 1.75 + 1.65 * np.sin(t)) for t in np.radians(np.linspace(-65, 90, (10, 6, 4)[detail]))]
    put(lathe(ball, (28, 14, 8)[detail], (206, 203, 192), "matt", sharp=50), (-23.9, bottom, 0), down)
    for k in range(4 if detail < 2 else 0):
        a = np.radians(45 + 90 * k)
        out = np.array([np.cos(a), 0, np.sin(a)])
        put(lathe([(0.75, 0), (0.75, 0.35), (0.6, 0.42), (0, 0.4)], (18, 10, 6)[detail], DULL, "paint"), np.array([-23.9, bottom - 1.75, 0]) + out * 1.45, out)
    put(ship("soyuz", detail), (-23.9, bottom - 3.4, 0), down, 25)
    put(small_module(6.0, detail, 11), (-12.0, y - 1.6, 0), down)
    put(ship("progress", detail), (-12.0, y - 7.6, 0), down, 40)
    put(small_module(4.6, detail, 12), (-23.9, y + 1.35, 0), up)
    put(ship("progress", detail), (-23.9, y + 5.95, 0), up, 35)
    put(ship("progress", detail), (-35.7, y, 0), aft, 45)
    return bag


def dish(r, detail):
    """A dish that looks along +y, with its small mirror on three legs."""
    s = (28, 14, 8)[detail]
    q = np.linspace(0, 1, (6, 4, 2)[detail]) * r
    bowl = [(x, x * x / (4 * 0.4 * 2 * r)) for x in q]
    bag = Bag().put(lathe(bowl + [(r, bowl[-1][1] + 0.02)] + [(x, h - 0.03) for x, h in bowl[::-1]], s, (222, 220, 212), "paint", sharp=50))
    if detail < 2:
        top = np.array([0, r * 0.75, 0])
        bag.put(lathe([(0, 0.05), (0.13, 0.04), (0.13, 0), (0, -0.04)], 10, WHITE, "paint", top))
        for k in range(3):
            a = k * 2.094
            bag.put(rod((r * 0.8 * np.cos(a), bowl[-1][1] * 0.64, r * 0.8 * np.sin(a)), top, 0.02, DULL, sides=3))
    return bag


def cupola(detail):
    """Seven windows in a low dome, their covers open."""
    bag = Bag()
    s = 6
    bag.put(lathe([(1.45, 0), (1.45, 0.35)], (24, 12, 8)[detail], DULL, "paint"))
    a = np.arange(s + 1) * 2 * np.pi / s
    lo, hi = np.stack([1.42 * np.cos(a), 0 * a + 0.35, 1.42 * np.sin(a)], -1), np.stack([0.62 * np.cos(a), 0 * a + 1.15, 0.62 * np.sin(a)], -1)
    for k in range(s):
        q = np.array([lo[k], lo[k + 1], hi[k + 1], hi[k]])
        n = np.cross(q[1] - q[0], q[3] - q[0])
        n = unit(n * np.sign(np.dot(n, q.mean(0) - (0, 0.3, 0))))
        bag.put(Bag().add(q, n, [(0, 1, 2), (0, 2, 3)], WHITE, "paint"))
        c = q.mean(0)
        bag.put(Bag().add(c + (q - c) * 0.66 + n * 0.01, n, [(0, 1, 2), (0, 2, 3)], (20, 26, 36), "glass"))
        if detail < 2:  # cover, folded out from the lower edge
            out = unit((lo[k] + lo[k + 1]) / 2 * (1, 0, 1))
            m = facing(unit(out * 0.5 - (0, 0.9, 0)), out)
            bag.put(box((0.9, 0.06, 0.75), (lo[k] + lo[k + 1]) / 2 + out * 0.42 + (0, 0.1, 0), (60, 60, 64), "matt", 0.01, m))
    bag.put(lathe([(0.62, 1.15), (0.5, 1.22), (0.42, 1.2)], (20, 12, 6)[detail], WHITE, "paint", sharp=10))
    bag.put(lathe([(0.42, 1.2), (0, 1.2)], (20, 12, 6)[detail], (20, 26, 36), "glass"))
    return bag


def balloon(detail):
    """The inflated room: white cloth between straps that run from end to end."""
    n, rows = (32, 16, 8)[detail], (12, 7, 4)[detail]
    t = np.linspace(0, 1, rows)
    r = 0.95 + 0.66 * np.sin(np.pi * np.clip(t * 1.02, 0, 1)) ** 0.55
    a = np.linspace(0, 2 * np.pi, n + 1)
    fat = 1 - 0.035 * np.abs(np.cos(a * 8)) * (detail == 0)
    v = np.stack([r[:, None] * np.cos(a) * fat, np.repeat(0.25 + 3.6 * t[:, None], n + 1, 1), -r[:, None] * np.sin(a) * fat], -1)
    uv = np.stack(np.broadcast_arrays(a * 1.4 / S.FOIL_TILE, (3.6 * t / S.FOIL_TILE)[:, None]), -1)
    bag = sheet(v, True, (214, 208, 194), uv=uv, mat="cloth", wrap=True)
    if np.einsum("ij,ij->", bag.parts[0][1], bag.parts[0][0] * (1, 0, 1)) < 0:
        bag = sheet(v, False, (214, 208, 194), uv=uv, mat="cloth", wrap=True)
    bag.put(lathe([(1.1, 0), (1.1, 0.3), (0.9, 0.3)], n, DULL, "paint"))
    bag.put(lathe([(0.95, 3.83), (0.9, 3.95), (0, 3.95)], n, (190, 186, 174), "paint"))
    return bag


def cargo(detail):
    """A cargo ship with two round arrays that opened like fans."""
    s = (32, 16, 10)[detail]
    bag = Bag()
    bag.put(lathe([(1.2, 0), (1.25, 0.25), (1.53, 0.55)], s, (180, 180, 178), "anodised", sharp=20))
    bag.put(skin(1.53, 0.55, 6.1, "shield", s, 4, (186, 190, 194)))
    bag.put(lathe([(1.53, 6.1), (1.60, 6.15), (1.60, 7.5), (1.45, 7.75), (0.45, 7.75), (0.30, 7.6), (0.50, 8.25), (0.44, 8.25), (0.0, 7.7)], s, (168, 176, 184), "tape", sharp=25))
    for k in (-1, 1):
        mid = np.array([0, 6.9, k * 3.75])
        bag.put(rod((0, 6.9, k * 1.5), (0, 6.9, k * 5.5), 0.05, STEEL, "steel", (6, 4, 3)[detail]))
        a = np.arange(20) * 2 * np.pi / 20
        for side in (1, -1):
            rim = np.stack([1.85 * np.cos(a), 0 * a + side * 0.025, 1.85 * np.sin(a)], -1)
            uv = S.field_uv("fan", 0.5 + 0.488 * np.cos(a), 0.5 + 0.488 * np.sin(a))
            face = Bag().add(np.vstack([[0, side * 0.025, 0], rim]), (0, side, 0), [(0, i + 1, (i + 1) % 20 + 1) for i in range(20)], PLAIN if side < 0 else (200, 150, 100), uv=np.vstack([S.field_uv("fan", 0.5, 0.5), uv]))
            bag.put(face, mid)
    rails(bag, 1.53, 0.6, 6.0, 8, detail, 20)
    return bag


def capsule(detail):
    """A crew ship: white cone, and a trunk half covered with cells. Docked at 0, pointing down at it."""
    s = (40, 20, 12)[detail]
    bag = Bag()
    bag.put(lathe([(0.70, 0), (0.78, 0.25), (0.95, 0.45), (1.25, 0.95), (1.72, 2.6), (1.86, 3.55), (1.98, 4.1), (1.98, 4.35), (1.85, 4.5)], s, (232, 232, 230), "gloss", sharp=30))
    v = 4.5
    a = np.linspace(0, 2 * np.pi, s + 1)
    for half, paint, finish in ((0, (228, 228, 226), "gloss"), (1, (26, 27, 33), "glass")):
        b = a[: s // 2 + 1] + half * np.pi
        g = np.stack([np.stack([1.85 * np.cos(b), np.full(len(b), y), 1.85 * np.sin(b)], -1) for y in (v, v + 1.8, v + 3.6)])
        n = np.stack([np.stack([np.cos(b), 0 * b, np.sin(b)], -1)] * 3)
        bag.put(Bag().add(g, n, quads(3, len(b)), paint, finish))
    bag.put(lathe([(1.85, v + 3.6), (1.72, v + 3.6), (1.72, v + 0.6), (0, v + 0.6)], s, (120, 120, 120), "matt"))
    bag.put(box((0.10, 1.3, 1.3), (1.5, 0.15, 0), (226, 226, 224), "gloss", 0.02 if detail == 0 else 0, turn((0, 0, 1), 35)))  # nose, folded open
    if detail < 2:
        for k in range(4):
            q = np.radians(45 + 90 * k)
            out = np.array([np.cos(q), 0, np.sin(q)])
            bag.put(box((0.9, 1.5, 0.28), out * 1.78 + (0, 3.2, 0), (232, 232, 230), "gloss", 0.05, facing((0, 1, 0), np.cross((0, 1, 0), out)) @ turn((0, 0, 1), 0)))
            bag.put(box((0.5, 0.35, 0.30), out * 1.80 + (0, 3.05, 0), BLACK, "matt", 0.02, facing(out)))
    return bag


def small_module(length, detail, seed):
    """A short Russian docking module."""
    s = (28, 14, 8)[detail]
    bag = Bag()
    bag.put(lathe([(0.75, 0), (0.8, 0.4), (1.12, 0.75)], s, DULL, "paint", sharp=20))
    bag.put(skin(1.15, 0.75, length - 0.8, "quilt", s, 4, (222, 219, 208)))
    bag.put(lathe([(1.12, length - 0.8), (0.82, length - 0.35), (0.75, length)], s, DULL, "paint", sharp=20))
    rails(bag, 1.15, 0.5, length - 0.4, 12, detail, seed)
    return bag


def functional(detail, kind):
    """The two Russian modules of the same family: a stepped body with long fairings over its tanks."""
    s = (32, 16, 10)[detail]
    nauka = kind == "nauka"
    paint = (226, 223, 212)
    bag = Bag()
    bag.put(lathe([(0.8, 0), (0.95, 0.25), (1.2, 0.9), (1.45, 1.5), (1.45, 2.2)], s, (190, 186, 174), "matt", sharp=25))
    bag.put(skin(1.47, 2.2, 8.2, "quilt", s, 6, paint))
    bag.put(lathe([(1.47, 8.2), (2.05, 8.9)], s, (214, 210, 198), "matt"))
    bag.put(skin(2.05, 8.9, 11.9, "quilt", s, 8, paint))
    bag.put(lathe([(2.05, 11.9), (1.5, 12.4), (0.85, 12.7), (0.8, 12.95)], s, (180, 177, 166), "matt", sharp=25))
    for k in range(4):  # fairings along the narrower half
        a = np.radians(45 + 90 * k)
        out = np.array([np.cos(a), 0, np.sin(a)])
        bag.put(pave((1.25, 5.3, 0.55), out * 1.62 + (0, 5.5, 0), "quilt", (236, 235, 228), facing((0, 1, 0), np.cross((0, 1, 0), out))))
    for side in (-1, 1):
        m = turn((0, 1, 0), 0 if side > 0 else 180)
        if nauka:  # blue wings, open
            bag.put(rod((0, 7.4, side * 1.4), (0, 7.4, side * 3.2), 0.12, WHITE, sides=6))
            for dx in (-1.05, 1.05):
                bag.put(panels(1.95, 8.4, 6, detail, "cells", (150, 190, 255), WHITE), (dx, 7.4, side * 3.2), turn((0, 0, 1), 90) @ turn((0, 1, 0), 0) if False else m)
        else:  # arrays folded again, like a screen
            bag.put(panels(3.0, 4.2 / np.cos(np.radians(62)), 8, detail, "cells", (150, 130, 116), (170, 160, 140), fold=62, gap=0.05), (0, 4.6, side * 1.6), m)
    rails(bag, 2.05, 8.6, 12.2, 14, detail, 30 + nauka)
    rails(bag, 1.9, 2.2, 8.4, 10, detail, 32 + nauka, 0.06)
    if detail == 0:
        g = np.random.default_rng(34 + nauka)
        for k in range(16):
            a, y = g.uniform(0, 6.28), g.choice([1.2, 1.8, 8.6, 12.2]) + g.uniform(-0.2, 0.2)
            out = np.array([np.cos(a), 0, np.sin(a)])
            bag.put(lathe([(0, 0), (0.16, 0), (0.2, 0.35), (0.12, 0.45), (0, 0.45)], 8, (TAN, DULL, ORANGE if nauka else DARK)[k % 3], "paint", out * (1.35 if y < 2 else 1.95) + (0, y, 0), out))
    return bag


def service(detail):
    """The oldest living quarters: round node, narrow and wide cylinder, two dark wings."""
    s = (32, 16, 10)[detail]
    bag = Bag()
    ball = [(1.25 * np.cos(t), 1.3 + 1.25 * np.sin(t)) for t in np.radians(np.linspace(-50, 45, (8, 5, 3)[detail]))]
    bag.put(lathe(ball, s, (186, 182, 170), "matt", sharp=50))
    bag.put(skin(1.45, 2.3, 5.2, "quilt", s, 6, (220, 217, 206)))
    bag.put(lathe([(0.9, 2.2), (1.45, 2.3)], s, DULL, "matt"))
    bag.put(lathe([(1.45, 5.2), (2.07, 6.3)], s, (206, 203, 192), "matt"))
    bag.put(skin(2.07, 6.3, 10.6, "quilt", s, 8, (226, 223, 212)))
    bag.put(lathe([(2.07, 10.6), (2.07, 12.6), (1.9, 12.7), (1.4, 12.5), (0.75, 12.6), (0.7, 13.1)], s, (196, 192, 180), "matt", sharp=25))
    for side in (-1, 1):
        m = turn((0, 1, 0), 0 if side > 0 else 180) @ turn((0, 0, 1), 32)
        bag.put(rod((0, 5.6, side * 1.5), (0, 5.6, side * 2.9), 0.14, WHITE, sides=6))
        for dx in (-0.86, 0.86):
            bag.put(panels(1.6, 11.8, 4, detail, "cells", (116, 116, 140), (150, 148, 140)), np.array([0, 5.6, side * 2.9]) + m @ np.array([dx, 0, 0]), m)
    rails(bag, 2.07, 6.4, 12.4, 22, detail, 36)
    rails(bag, 1.45, 2.4, 5.2, 8, detail, 37)
    if detail < 2:
        for k in range(8):
            a = k * np.pi / 4 + 0.2
            out = np.array([np.cos(a), 0, np.sin(a)])
            bag.put(box((0.5, 0.9, 0.35), out * 2.12 + (0, 11.6, 0), (WHITE, DULL, TAN)[k % 3], "paint", 0.03 if detail == 0 else 0, facing((0, 1, 0), np.cross((0, 1, 0), out))))
    return bag


def outer_truss(side, detail):
    """The outer truss with its two pairs of wings' foundations and the two narrow radiators; turns about z."""
    bag = Bag()
    g = np.random.default_rng(110 + side)
    tones = (WHITE, CLOTH, (200, 198, 190), DULL)
    wheel = lathe([(0.4, 0.25), (1.40, 0.28), (1.62, 0.36), (1.62, 0.95), (1.2, 1.1), (0.4, 1.1)], (40, 20, 12)[detail], (206, 205, 200), "paint", sharp=30)
    bag.put(wheel, (0, 0, side * (JOINT - 0.35)), facing((0, 0, side)))
    for a, b, bays, size in ((27.9, 35.0, 3, (2.9, 2.9)), (35.0, 38.2, 1, (1.9, 1.9)), (38.2, 50.4, 5, (2.6, 2.6))):
        bag.put(lattice(side * a, side * b, bays, size, detail, (0.09, 0.06, 0.04)))
    # Electronics in the bays next to the wings, long covered boxes between them.
    for m, start in zip(MASTS, (28.2, 43.6)):
        l = m - 1.2 - start
        bag.put(pave((2.3, 2.3, l), (0, 0, side * (start + l / 2)), "gear", (204, 203, 196)))
        if detail < 2:
            for k in range(4):
                for y in (-1, 1):
                    bag.put(pave((g.uniform(0.6, 1.0), 0.45, 0.85), ((k % 2 - 0.5) * 1.2, y * 1.3, side * (start + 0.7 + l * (k // 2) / 2)), "gear", tones[g.integers(4)]))
            bag.put(box((2.0, 2.0, 1.1), (0, 0, side * m), DULL, "paint", 0.04 if detail == 0 else 0))
    for z, l in ((39.8, 2.7), (42.0, 1.6)):
        bag.put(wrapped((2.4, 2.4, l), (0, 0, side * z), 112 + side + int(z), WHITE, detail))
    bag.put(wrapped((1.3, 1.5, 1.5), (0.2, 0.3, side * 36.5), 118 + side, CLOTH, detail))
    for z in (30.2, 45.4):
        bag.put(radiators(1, 7, (3.4, 1.9), detail, 4.0), (-1.75, -0.3, side * z))
    return bag


def wing(detail):
    """One of the eight old arrays along +y with the newer, smaller one in front of it; cells look to +x."""
    y0, y1, w, gap = BLANKET
    bag = Bag()
    s = (20, 10, 6)[detail]
    bag.put(lathe([(0.60, 0.9), (0.72, 1.0), (0.72, 1.5), (0.60, 1.6), (0.60, 3.5), (0.66, 3.55), (0.66, 3.8), (0, 3.85)], s, (190, 190, 186), "cast", sharp=25))
    if detail == 0:
        for y in (1.9, 2.4, 2.9):
            bag.put(lathe([(0.60, y), (0.66, y), (0.66, y + 0.08), (0.60, y + 0.08)], s, STEEL, "steel"))
    _, th = S.TILE["wing"]
    rows = round((y1 - y0) / th)
    for k in (-1, 1):
        z = k * (gap + w / 2)
        bag.put(box((0.34, 0.42, w), (0, y0 - 0.24, z), (206, 200, 186), "paint", 0.03 if detail == 0 else 0))
        bag.put(box((0.26, 0.24, w), (0, y1 + 0.12, z), (214, 212, 204), "paint", 0.03 if detail == 0 else 0))
        for face, field in ((1, "wing"), (-1, "wing-back")):
            x = 0.012 * face
            n = 4 if detail == 0 else (1 if detail == 1 else 0.25)
            cuts = np.linspace(0, rows, max(1, round(rows * n)) + 1)
            v, uv, f = [], [], []
            r = np.random.default_rng(int(z * 10) % 97)
            for a, b in zip(cuts, cuts[1:]):
                q = len(v)
                wave = r.normal(0, 0.004 if detail == 0 else 0, 2)
                if b - a > 1.001:
                    a0, b0 = 0.0, 1.0
                else:
                    a0 = a - np.floor(a + 1e-6)
                    b0 = a0 + (b - a)
                for (sz, t, h) in ((-1, a, a0), (1, a, a0), (1, b, b0), (-1, b, b0)):
                    v.append((x + wave[int(t == b)] * face, y0 + t * th, z + sz * w / 2))
                    uv.append(S.field_uv(field, (sz * face + 1) / 2, h))
                f += [(q, q + 1, q + 2), (q, q + 2, q + 3)]
            bag.add(v, (face, 0, 0), f, PLAIN, uv=uv)
            if detail < 2:  # bare film next to both boxes
                for a, b in ((y0 - 0.02, y0 + 0.42), (y1 - 0.40, y1 + 0.01)):
                    m = strip((b - a, w), ((0), 0, 0), (0, 1, 0), (206, 120, 44) if face > 0 else (190, 110, 44), "gloss")
                    bag.put(m, (0.022 * face, (a + b) / 2, z), facing((face, 0, 0), (0, 0, 1)))
    # The mast between the two blankets: three long bars in a web of thin ones.
    r = 0.42
    c = [np.array([r * np.cos(a), 0, r * np.sin(a)]) for a in (0, 2.094, 4.189)]
    web = (86, 84, 82)
    if detail < 2:
        bays = (30, 12)[detail]
        ys = np.linspace(3.8, y1 + 0.2, bays + 1)
        for k in range(3):
            bag.put(rod(c[k] + (0, ys[0], 0), c[k] + (0, ys[-1], 0), 0.035, web, "paint", 3))
            for i in range(bays):
                a, b = c[k], c[(k + 1) % 3]
                bag.put(rod(a + (0, ys[i], 0), b + (0, ys[i], 0), 0.022, web, "paint", 3))
                p, q = (a, b) if i % 2 else (b, a)
                bag.put(rod(p + (0, ys[i], 0), q + (0, ys[i + 1], 0), 0.014, web, "paint", 3))
    else:
        bag.put(tube([(0, 3.8, 0), (0, y1, 0)], 0.16, 3, web, "paint", caps=False))
    bag.put(lathe([(0, y1 - 0.15), (0.5, y1 - 0.15), (0.5, y1 + 0.35), (0, y1 + 0.4)], s, (196, 196, 192), "cast"))
    # The newer array, unrolled between two booms, leaning away from the old one.
    start, length, width, angle = ROLL
    m = turn((0, 0, 1), -angle)
    new = Bag()
    _, th = S.TILE["roll"]
    n = round(length / th) if detail < 2 else 1
    for face in (1, -1):
        v, uv, f = [], [], []
        for k in range(n):
            q = len(v)
            for sz, t in ((-1, k), (1, k), (1, k + 1), (-1, k + 1)):
                v.append((0.01 * face, t * length / n, sz * (width / 2 - 0.14)))
                uv.append(S.field_uv("roll", (sz * face + 1) / 2, t - k))
            f += [(q, q + 1, q + 2), (q, q + 2, q + 3)]
        new.add(v, (face, 0, 0), f, PLAIN if face > 0 else (190, 140, 100), uv=uv)
    for k in (-1, 1):
        new.put(tube([(0, -0.3, k * width / 2), (0, length + 0.1, k * width / 2)], 0.075, (8, 5, 3)[detail], (206, 190, 150), "paint"))
    new.put(tube([(0, length + 0.1, -width / 2 - 0.1), (0, length + 0.1, width / 2 + 0.1)], 0.11, (10, 6, 4)[detail], (204, 160, 66), "paint"))
    new.put(tube([(0, -0.3, -width / 2 - 0.1), (0, -0.3, width / 2 + 0.1)], 0.17, (10, 6, 4)[detail], (206, 204, 196), "paint"))
    bag.put(new, (1.15, start, 0), m)
    if detail < 2:
        for k in (-1, 1):
            bag.put(rod((0.3, 2.2, k * 0.45), (1.1, start - 0.3, k * 1.5), 0.06, STEEL, sides=5))
            bag.put(rod((0.3, 3.4, k * 0.45), (1.1, start - 0.3, k * 0.5), 0.06, STEEL, sides=5))
    return bag


def station_body(detail):
    bag = Bag().put(inner_truss(detail)).put(robots(detail)).put(modules(detail))
    for s in (-1, 1):
        bag.put(lathe([(0, 0), (0.75, 0), (0.8, 0.5), (0.5, 0.8), (0, 0.8)], (20, 10, 6)[detail], WHITE, "paint", (-1.6, 0, s * 14.8), (-1, 0, 0)))
        bag.put(beam((-2.5, 0, s * 14.8 - 5.8), (-2.5, 0, s * 14.8 + 5.8), 0.35, 0.35, DULL, "paint", 0))
        bag.put(radiators(3, 8, (3.4, 2.82), detail), (-2.9, 0, s * 14.8))
    return bag


# ── The navigation satellite ───────────────────────────────────────────────────
def gps_body(detail):
    """A tall box between two dark side walls, wrapped in silver foil in front and behind."""
    lx, ly, lz = GPS
    full, mid = detail == 0, detail < 2
    b = 0.012 if full else 0
    wall, deck = (92, 96, 100), (222, 221, 214)
    bag = Bag()
    core = (lx - 0.36, ly - 0.12, lz - 0.14)
    bag.put(box(core, (0, 0, 0), (150, 150, 148), "matt", b))
    for s in (-1, 1):  # side walls that give off heat, standing out in front and behind
        bag.put(box((lx, ly, 0.06), (0, 0, s * (lz / 2 - 0.03)), wall, "paint", b))
        if mid:
            bag.put(box((lx - 0.02, 0.04, 0.05), (0, ly / 2 + 0.01, s * (lz / 2 - 0.03)), DULL, "paint", 0))
        if full:
            g = np.random.default_rng(130)
            for k in range(9):  # anchor points and small boxes on the wall
                x, y = ((k % 3) - 1) * 0.5 + g.uniform(-0.06, 0.06), (k // 3 - 1) * 0.95 + g.uniform(-0.2, 0.2)
                if abs(x) < 0.3 and abs(y) < 0.3:
                    continue
                for m in (0, 90):
                    bag.put(box((0.16, 0.022, 0.03), (x, y, s * (lz / 2 + 0.012)), BLACK, "paint", 0.004, turn((0, 0, 1), m + 20)))
                bag.put(lathe([(0.028, 0), (0.028, 0.05), (0, 0.055)], 8, GOLD, "tape", (x, y, s * (lz / 2 + 0.01)), (0, 0, s)))
            for k in range(6):
                bag.put(strip((0.012, 0.34), (0.40 + 0.04 * k, -1.2, s * (lz / 2 + 0.004)), (0, 0, s), (52, 54, 58), "paint") if False else box((0.016, 0.34, 0.006), (0.42 + 0.04 * k, -1.25, s * (lz / 2 + 0.002)), (54, 56, 60), "matt", 0))
            bag.put(box((0.42, 0.5, 0.012), (-0.45, 0.75, s * (lz / 2 + 0.004)), (58, 60, 64), "matt", 0.004))
            bag.put(box((0.30, 0.3, 0.012), (0.36, 1.1, s * (lz / 2 + 0.004)), (58, 60, 64), "matt", 0.004))
    # Foil in the hollow between the walls.
    for s in (-1, 1):
        x = s * (core[0] / 2 + 0.01)
        sheet_ = S.blanket((x, -core[1] / 2, -s * -1 * core[2] / 2 * 1), (0, 0, -s), (0, 1, 0), core[2], core[1], 140 + s, (206, 208, 210), detail, None, 0.055, 0.075)
        bag.put(sheet_)
    # Upper end: boxes, small thrusters, the nozzle that brought it to its orbit.
    top = ly / 2
    bag.put(box((lx - 0.2, 0.10, lz - 0.1), (0, top - 0.02, 0), deck, "paint", b))
    bag.put(lathe([(0.10, 0), (0.12, 0.16), (0.09, 0.22), (0.16, 0.38), (0.27, 0.62), (0.25, 0.62), (0.13, 0.36), (0, 0.22)], (24, 12, 8)[detail], (96, 90, 86), "cast", (0, top, 0), sharp=30))
    if mid:
        g = np.random.default_rng(141)
        for k in range(10):
            a = k * 0.628 + 0.2
            bag.put(pave(g.uniform(0.16, 0.42, 3), (0.52 * np.cos(a), top + 0.12, 0.85 * np.sin(a)), "gear", (WHITE, DULL, DARK, GOLD)[g.integers(4)]))
    for sx in (-1, 1):
        for sz in (-1, 1):
            for y in (top - 0.06, -top + 0.1) if mid else ():
                at = np.array([sx * (lx / 2 - 0.05), y, sz * (lz / 2 - 0.16)])
                bag.put(box((0.12, 0.14, 0.16), at, GOLD, "tape", b))
                bag.put(S.thruster(at + (sx * 0.05, 0, 0), (sx, 0.3 * np.sign(y), 0), 0.9, detail))
    # Earth side: white deck with the twelve spiral antennas that send the signal, in two rings.
    low = -top
    bag.put(box((lx - 0.12, 0.10, lz - 0.12), (0, low - 0.03, 0), deck, "paint", b))
    bag.put(lathe([(0, 0), (0.80, 0), (0.80, 0.09), (0, 0.09)], (36, 18, 10)[detail], (210, 209, 202), "paint", (0, low - 0.17, 0)))
    spots = [(0.24, k * np.pi / 2 + np.pi / 4) for k in range(4)] + [(0.64, k * np.pi / 4 + np.pi / 8) for k in range(8)]
    for r, a in spots:
        at = np.array([r * np.cos(a), low - 0.16, r * np.sin(a)])
        s = (14, 8, 5)[detail]
        bag.put(lathe([(0.11, 0), (0.11, 0.05), (0.062, 0.07), (0.058, 0.58), (0.045, 0.63), (0, 0.64)], s, BLACK, "matt", at, (0, -1, 0), 30))
        if full:
            for y in (0.16, 0.30, 0.44):
                bag.put(lathe([(0.064, y), (0.067, y + 0.015), (0.064, y + 0.03)], s, (96, 84, 66), "copper", at, (0, -1, 0)))
            bag.put(lathe([(0.03, 0.63), (0.03, 0.67), (0, 0.67)], 8, GOLD, "tape", at, (0, -1, 0)))
    bag.put(lathe([(0.10, 0), (0.10, 0.22), (0.19, 0.46), (0.17, 0.46), (0.08, 0.2), (0, 0.2)], (20, 12, 8)[detail], (44, 44, 48), "matt", (-0.08, low - 0.12, -0.98), (0, -1, 0)))
    for x, z, h in ((0.62, 0.98, 0.95), (-0.62, 0.98, 0.5), (0.6, -0.98, 0.7)) if mid else ():
        bag.put(lathe([(0.07, 0), (0.05, 0.12), (0.028, 0.16), (0.028, h), (0, h + 0.02)], 10 if full else 6, (64, 60, 56), "matt", (x, low - 0.08, z), (0, -1, 0)))
        bag.put(lathe([(0.05, h - 0.02), (0.05, h + 0.02), (0, h + 0.03)], 8, GOLD, "tape", (x, low - 0.08, z), (0, -1, 0)))
    if full:
        bag.put(box((0.30, 0.09, 0.22), (0.66, low - 0.13, 0.35), GOLD, "tape", 0.01))
        for p, q in (((0.5, low - 0.09, 0.9), (-0.5, low - 0.09, 0.95)), ((0.72, low - 0.09, -0.8), (0.72, low - 0.09, 0.6))):
            bag.put(tube(bend([p, (np.array(p) + q) / 2 + (0, -0.02, 0.05), q], 0.2, 3), 0.014, 5, S.HARNESS, "rubber", caps=False))
    # Antenna at the end of a jointed boom.
    p = [np.array([-0.7, low + 0.05, 0.4]), np.array([-1.35, low - 0.85, 0.62]), np.array([-1.7, low - 1.35, 0.9]), np.array([-1.75, low - 1.65, 1.15])]
    sides = (8, 5, 3)[detail]
    for a, c in zip(p, p[1:]):
        bag.put(tube([a, c], 0.028, sides, (116, 120, 124), "carbon"))
        if mid:
            bag.put(box((0.09, 0.09, 0.09), c, STEEL, "cast", b))
    tip = p[-1]
    bag.put(box((0.10, 0.42, 0.10), tip, (170, 168, 160), "paint", b))
    for y, l in ((0.10, 0.75), (-0.14, 0.38)):
        for d in ((1, 0, 0.4), (-0.4, 0, 1)):
            d = unit(d) * l
            bag.put(tube([tip + (0, y, 0) - d, tip + (0, y, 0) + d], 0.012, (5, 4, 3)[detail], STEEL, "steel", caps=False))
    bag.put(tube([tip - (0, 0.2, 0), tip - (0, 0.75, 0)], 0.03, sides, (66, 66, 70), "carbon"))
    return bag


def gps_wing(detail):
    """The southern wing around the axis it turns about: z runs outwards, cells look to +y."""
    yoke, w, h = GPS_WING
    full, mid = detail == 0, detail < 2
    b = 0.006 if full else 0
    bag = Bag()
    bag.put(lathe([(0.16, 0.0), (0.16, 0.06), (0.075, 0.08), (0.075, 0.30), (0, 0.31)], (20, 10, 6)[detail], (120, 122, 124), "cast", axis=(0, 0, 1)))
    for s in (-1, 1):
        bag.put(beam((0, 0, 0.24), (s * h * 0.36, 0, yoke - 0.04), 0.075, 0.055, (214, 213, 206), "paint", b, up=(0, 1, 0)))
        if mid:
            bag.put(box((0.12, 0.07, 0.10), (s * h * 0.36, 0, yoke - 0.02), STEEL, "cast", b))
            bag.put(box((0.07, 0.09, 0.07), (s * h * 0.18, 0, (0.24 + yoke) / 2), GOLD, "tape", b))
    t = 0.028
    for k in range(2):
        z0 = yoke + k * (w + 0.06)
        one = box((h, t, w), (0, 0, w / 2), (206, 205, 200), "paint", b)
        one.put(S.tiled((-h / 2 + 0.03, t / 2 + 0.002, w - 0.03), (1, 0, 0), (0, 0, -1), h - 0.06, w - 0.06, "cells", size=((h - 0.06) / 4, (w - 0.06) / 2), most=99))
        one.put(Bag().put(box((h - 0.04, 0.002, w - 0.04), (0, -t / 2 - 0.001, w / 2), (46, 47, 51), "carbon", 0)))
        if full:
            for x in (-1.2, -0.4, 0.4, 1.2):
                for z in (0.45, 1.55):
                    one.put(lathe([(0.035, 0), (0.035, 0.005), (0, 0.006)], 10, (216, 214, 206), "paint", (x, t / 2 + 0.002, z)))
            for x in (-1.3, 1.3):
                one.put(strip((0.09, w - 0.1), (x, -t / 2 - 0.005, w / 2), (0, -1, 0), S.HARNESS, "rubber"))
            for z in (0.2, 1.0, 1.8):
                one.put(strip((h - 0.3, 0.05), (0, -t / 2 - 0.006, z), (0, -1, 0), (120, 88, 56), "rubber"))
        bag.put(one, (0, 0, z0), turn((1, 0, 0), (0.5, -0.6)[k] if mid else 0), (1.0, 0.97)[k])
        if mid and k == 0:
            for x in (-1.25, 0, 1.25):
                bag.put(box((0.11, 0.06, 0.14), (x, -0.01, z0 + w + 0.03), STEEL, "cast", b))
    return bag


# ── Shade and file ─────────────────────────────────────────────────────────────
def shade(things, ghosts=(), distance=4.0, strength=0.8, samples=48, threads=12):
    """How open each place lies, multiplied into its colour.

    Like `shade` in build_space.py, but measured inside of the triangles instead of at their corners:
    here bars and modules run into each other, and a corner inside of another part would turn black.
    `things` is a list of (bag, places), each place (at, m); the shade is taken at the first one.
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

    def mesh(v, f, at, m):
        w = (v @ np.asarray(m).T if m is not None else v) + np.asarray(at, float)
        me = bpy.data.meshes.new("m")
        me.from_pydata((w[:, [0, 2, 1]] * (1, -1, 1)).tolist(), [], f.tolist())
        ob = bpy.data.objects.new("m", me)
        scene.collection.objects.link(ob)
        me.materials.append(white)
        return ob

    out, probes = [], []
    for bag, places in things:
        data = {mat: list(bag.arrays(mat)) for mat in bag.materials}
        out.append(data)
        for mat, (v, n, _, _, f) in data.items():
            for at, m in places:
                mesh(v, f, at, m)
            at, m = places[0]
            c = v[f].mean(1, keepdims=True)
            g = unit(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]))
            p = c + (v[f] - c) * 0.62 + g[:, None] * 0.012
            ob = mesh(p.reshape(-1, 3), np.arange(len(f) * 3).reshape(-1, 3), at, m)
            ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = False
            ob.data.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
            probes.append((ob, data, mat))
    for bag, places in ghosts:
        for mat in bag.materials:
            v, _, _, _, f = bag.arrays(mat)
            for at, m in places:
                mesh(v, f, at, m)
    for ob, data, mat in probes:
        for o in scene.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        ob.data.color_attributes.active_color = ob.data.color_attributes["shade"]
        bpy.ops.object.bake(type="AO")
        c = np.empty(len(ob.data.vertices) * 4, np.float32)
        ob.data.color_attributes["shade"].data.foreach_get("color", c)
        light = np.clip(c.reshape(-1, 4)[:, 0], 0, 1)
        v, n, _, _, f = data[mat]
        area = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1)
        _, same = np.unique(np.round(np.hstack([v * 500, n * 8])).astype(np.int64), axis=0, return_inverse=True)
        same = same.ravel()[f.ravel()]
        w = np.repeat(area, 3) + 1e-9
        total = np.bincount(same, w * light) / np.bincount(same, w)
        each = np.ones(len(v))
        each[f.ravel()] = total[same]
        data[mat][3] = data[mat][3] * (np.round((1 - strength * (1 - each)) * 24) / 24)[:, None]
    return out


ORIGIN = [((0, 0, 0), None)]
FLIP = turn((1, 0, 0), 180)


def station(quick=False):
    """Nodes of the station in three levels. One wing is stored and placed eight times."""
    nodes = []
    for k, level in enumerate(LEVELS[: 1 if quick else 3]):
        body, right, left, one = station_body(k), outer_truss(1, k), outer_truss(-1, k), wing(k)
        spots = [[((0, 0, s * z), m) for z in MASTS for m in (None, FLIP)] for s in (1, -1)]
        a, b, c, d = shade([(body, ORIGIN), (right, ORIGIN), (left, ORIGIN), (one, spots[0] + spots[1])], (), 5.0, 0.80, 12 if quick else 48)
        turned = [(np.array(at, float).tolist(), S.AS_IS if m is None else [1, 0, 0, 0]) for at, m in spots[0]], [(np.array(at, float).tolist(), S.AS_IS if m is None else [1, 0, 0, 0]) for at, m in spots[1]]
        nodes.append((f"station-body{level}", [(a, (0, 0, 0), S.AS_IS)]))
        nodes.append((f"station-starboard{level}", [(b, (0, 0, 0), S.AS_IS)] + [(d, *t) for t in turned[0]]))
        nodes.append((f"station-port{level}", [(c, (0, 0, 0), S.AS_IS)] + [(d, *t) for t in turned[1]]))
    return nodes


def gps(quick=False):
    nodes = []
    for k, level in enumerate(LEVELS[: 1 if quick else 3]):
        body, one = gps_body(k), gps_wing(k)
        half = GPS[2] / 2
        a, b = shade([(body, ORIGIN), (one, [((0, 0, half), None), ((0, 0, -half), turn((0, 1, 0), 180))])], (), 0.9, 0.85, 12 if quick else 96)
        nodes.append((f"gps-body{level}", [(a, (0, 0, 0), S.AS_IS)]))
        nodes.append((f"gps-wing-south{level}", [(b, (0, 0, 0), S.AS_IS)]))
        nodes.append((f"gps-wing-north{level}", [(b, (0, 0, 0), S.HALF_TURN)]))
    return nodes


def materials():
    foil = S.foil_maps()
    return {
        "parts": {"maps": part_maps()},
        "cloth": {"maps": foil, "rough": 0.82, "metal": 0.0},
        "foil": {"maps": foil, "rough": 0.31, "metal": 0.85},
    }


def write_glb(path, nodes, looks):
    """Every node is a group of meshes, each with its place; a mesh that occurs twice is stored once."""
    js = {
        "asset": {"version": "2.0", "generator": "build_orbiters.py"}, "scene": 0, "scenes": [{"nodes": []}],
        "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "materials": [], "textures": [], "images": [],
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}],
    }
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

    images = {}

    def texture(name, array):
        if id(array) not in images:
            js["images"].append({"name": name, "mimeType": "image/png", "bufferView": view(S.png(array))})
            js["textures"].append({"name": name, "sampler": 0, "source": len(js["images"]) - 1})
            images[id(array)] = len(js["textures"]) - 1
        return {"index": images[id(array)]}

    used = [m for m in looks if any(m in data for _, parts in nodes for data, _, _ in parts)]
    for name in used:
        m = looks[name]
        pbr = {"metallicFactor": m.get("metal", 1.0), "roughnessFactor": m.get("rough", 1.0)}
        entry = {"name": f"orbiters-{name}", "pbrMetallicRoughness": pbr}
        if "base" in m["maps"]:
            pbr["baseColorTexture"] = texture("orbiters-base", m["maps"]["base"])
        if "orm" in m["maps"]:
            pbr["metallicRoughnessTexture"] = texture("orbiters-orm", m["maps"]["orm"])
        entry["normalTexture"] = texture(f"orbiters-{name}-normal", m["maps"]["normal"])
        js["materials"].append(entry)
    stored = {}
    for name, parts in nodes:
        group = {"name": name, "children": []}
        js["scenes"][0]["nodes"].append(len(js["nodes"]))
        js["nodes"].append(group)
        for data, shift, turned in parts:
            if id(data) not in stored:
                prims = []
                for mat, (v, n, uv, col, f) in data.items():
                    v = v.astype("<f4")
                    c = np.full((len(v), 4), 255, np.uint8)
                    c[:, :3] = np.clip(col * 255 + 0.5, 0, 255)
                    small = len(v) < 65536
                    prims.append({
                        "attributes": {
                            "POSITION": accessor(v, "VEC3", 5126, 34962, min=v.min(0).tolist(), max=v.max(0).tolist()),
                            "NORMAL": accessor(unit(n).astype("<f4"), "VEC3", 5126, 34962),
                            "TEXCOORD_0": accessor((uv if mat == "parts" else np.round(uv * 1024) / 1024).astype("<f4"), "VEC2", 5126, 34962),
                            "COLOR_0": accessor(c, "VEC4", 5121, 34962, normalized=True),
                        },
                        "indices": accessor(f.ravel().astype("<u2" if small else "<u4"), "SCALAR", 5123 if small else 5125, 34963),
                        "material": used.index(mat),
                    })
                stored[id(data)] = len(js["meshes"])
                js["meshes"].append({"name": name, "primitives": prims})
            group["children"].append(len(js["nodes"]))
            js["nodes"].append({"name": f"{name}.{len(group['children'])}", "mesh": stored[id(data)], "translation": list(shift), "rotation": list(turned)})
    while len(blob) % 4:
        blob.append(0)
    js["buffers"] = [{"byteLength": len(blob)}]
    text = json.dumps(js, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"glTF" + np.array([2, total], "<u4").tobytes() + np.array([len(text)], "<u4").tobytes() + b"JSON" + text + np.array([len(blob)], "<u4").tobytes() + b"BIN\0" + bytes(blob))


def main():
    quick = "--quick" in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    nodes = []
    if not only or "station" in only:
        nodes += station(quick)
    if not only or "gps" in only:
        nodes += gps(quick)
    for name, parts in nodes:
        print(f"{name:26}{sum(len(d[4]) for data, _, _ in parts for d in data.values()):8} triangles")
    whole = not only and not quick
    target = ROOT / (".work/assets/orbiters.glb" if whole else ".work/part-07/heights/render/test.glb")
    write_glb(target, nodes, materials())
    print(target.name, f"{target.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    if "--layout" in sys.argv:
        write_layout()
    else:
        main()
