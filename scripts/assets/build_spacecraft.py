"""The spacecraft of "Internet from space": one broadband satellite and its optical terminal in parts.

Sizes stand in src/lib/space/layout/spacecraft.json, each with its basis: published, measured by us,
estimated, or teaching model. Nothing of a source is shipped, and the model bears no mark of a maker.
The inside of the terminal shows how such a device works, after a published NASA terminal. It is not
the inside of the real one.

Axes are those of the engine, in metres: x along the wings, y away from the Earth, z towards the
thruster. What turns is modelled around its own pivot; the viewer puts it in its place. A corner keeps
no colour of its own but three numbers: how open it lies, its tone, and how rough its grain is. The
colours are in one shared sheet of patterns and plain finishes.

`--quick` bakes the shade roughly, `--raw` not at all and needs no Blender.

Run:  .work/with-blender.sh .venv/bin/python scripts/assets/build_spacecraft.py [--quick | --raw]
      node scripts/assets/optimize.mjs spacecraft
"""

import io
import json
import pathlib
import sys

import numpy as np
import shapely

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = json.loads((ROOT / "src/lib/space/layout/spacecraft.json").read_text())
TAU = 2 * np.pi
LEVELS = ("", "-mid", "-low")

# ── The shared sheet ───────────────────────────────────────────────────────────
SHEET, PAD = 2048, 8
# Left, top, width, height in pixels, and the metres that the pattern covers.
FIELD = {
    "cells": ((0, 0, 1040, 896), (0.76, 0.65)),
    "back": ((1040, 0, 432, 1088), (0.76, 1.95)),
    "film": ((1472, 0, 576, 576), (0.65, 0.65)),
    "wrap": ((1472, 576, 288, 288), (0.28276, 0.28276)),
    "board": ((1760, 576, 288, 224), (0.044, 0.034)),
    "chip": ((1760, 800, 128, 128), (0.008, 0.008)),
    "marks": ((1472, 864, 288, 64), (0.05, 0.008)),
    "weave": ((1888, 800, 160, 160), (0.05, 0.05)),
    "folds": ((0, 896, 1040, 1072), (0.9, 0.9)),
    "bench": ((1040, 1088, 432, 432), (0.05, 0.05)),
}
# Plain finishes: colour as sRGB, roughness, metalness, grain.
FINISH = {
    "black": ((60, 61, 65), 0.52, 0.0, 0.5),
    "matt": ((26, 26, 28), 0.92, 0.0, 0.2),
    "cast": ((90, 92, 97), 0.46, 0.3, 1.0),
    "grey": ((140, 142, 144), 0.48, 0.15, 0.8),
    "pale": ((198, 199, 195), 0.62, 0.0, 0.4),
    "edge": ((164, 165, 162), 0.5, 0.2, 0.4),
    "alu": ((196, 197, 198), 0.34, 1.0, 0.4),
    "steel": ((172, 170, 166), 0.28, 1.0, 0.2),
    "dark-steel": ((98, 98, 100), 0.36, 1.0, 0.3),
    "ceramic": ((226, 221, 206), 0.78, 0.0, 0.4),
    "gloss": ((24, 24, 26), 0.2, 0.0, 0.1),
    "rubber": ((40, 40, 43), 0.58, 0.0, 0.3),
    "wire": ((168, 165, 156), 0.5, 0.0, 0.2),
    "tape": ((98, 82, 62), 0.5, 0.0, 0.2),
    "fibre": ((214, 148, 62), 0.42, 0.0, 0.0),
    "copper": ((196, 128, 92), 0.34, 1.0, 0.1),
    "gold": ((238, 190, 116), 0.24, 1.0, 0.0),
    "silver": ((240, 241, 242), 0.1, 1.0, 0.0),
    "frost": ((190, 198, 200), 0.6, 0.0, 0.1),
    "glass": ((255, 255, 255), 0.02, 0.0, 0.0),
    "plug": ((58, 60, 62), 0.42, 0.5, 0.2),
    "bright": ((224, 224, 220), 0.5, 0.0, 0.2),
}


def swatch(name):
    return np.array([(list(FINISH).index(name) * 64 + 32) / SHEET, (SHEET - 32) / SHEET])


def field_uv(name, u, v):
    """Place in the sheet for shares 0 to 1 of a field; v runs upwards."""
    (x, y, w, h), _ = FIELD[name]
    return np.stack([x + PAD + np.asarray(u) * (w - 2 * PAD), y + PAD + (1 - np.asarray(v)) * (h - 2 * PAD)], -1) / SHEET


# ── Shapes ─────────────────────────────────────────────────────────────────────
def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def facing(d, up=(0, 1, 0)):
    """Rotation that takes the y axis to `d`."""
    y = unit(d)
    up = np.array(up, float) if abs(np.dot(y, unit(up))) < 0.98 else np.array([1.0, 0, 0])
    z = unit(np.cross(up, y))
    return np.stack([np.cross(y, z), y, z], -1)


def turn(axis, degrees):
    a = np.radians(degrees)
    x, y, z = unit(axis)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k


def quads(rows, cols):
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols - 1), indexing="ij")
    a = (i * cols + j).ravel()
    b, c, d = a + 1, a + cols + 1, a + cols
    return np.concatenate([np.stack([a, b, c], -1), np.stack([a, c, d], -1)])


class Bag:
    """Triangles with position, normal, place in the sheet, tone and grain for each corner."""

    def __init__(self, *bags):
        self.parts = []
        for b in bags:
            self.put(b)

    def add(self, v, n, faces, finish="black", uv=None, tone=1.0, grain=None, mat="craft"):
        v = np.asarray(v, float).reshape(-1, 3)
        n = unit(np.broadcast_to(np.asarray(n, float).reshape(-1, 3), v.shape))
        faces = np.asarray(faces, int).reshape(-1, 3)
        own = np.broadcast_to(swatch(finish) if uv is None else np.asarray(uv, float).reshape(-1, 2), (len(v), 2))
        g = FINISH[finish][3] if grain is None and uv is None else (grain or 0.0)
        t = np.broadcast_to(np.asarray(tone, float).reshape(-1, 1), (len(v), 1))
        col = np.hstack([np.ones((len(v), 1)), t, np.full((len(v), 1), g)])
        a, b, c = v[faces[:, 0]], v[faces[:, 1]], v[faces[:, 2]]
        cross = np.cross(b - a, c - a)
        keep = np.linalg.norm(cross, axis=1) > 1e-12
        faces, cross = faces[keep], cross[keep]
        # Winding follows the normals, so no shape has to care about it.
        back = np.einsum("ij,ij->i", cross, n[faces].mean(1)) < 0
        self.parts.append((v, n, own, col, np.where(back[:, None], faces[:, ::-1], faces), mat))
        return self

    def put(self, other, at=(0, 0, 0), m=None, tone=1.0):
        for v, n, uv, col, faces, mat in other.parts:
            if m is not None:
                v, n = v @ np.asarray(m).T, n @ np.asarray(m).T
                if np.linalg.det(m) < 0:
                    faces = faces[:, ::-1]
            self.parts.append((v + np.asarray(at, float), n, uv, col * (1, tone, 1), faces, mat))
        return self

    @property
    def triangles(self):
        return sum(len(p[4]) for p in self.parts)

    @property
    def materials(self):
        return sorted({p[5] for p in self.parts})

    def arrays(self, mat):
        rows, count = [], 0
        for p in self.parts:
            if p[5] == mat:
                rows.append((*p[:4], p[4] + count))
                count += len(p[0])
        v, n, uv, col, faces = (np.concatenate([r[k] for r in rows]) for k in range(5))
        key = np.round(np.hstack([v * 4e5, n * 250, uv * 8192, col * 250])).astype(np.int64)
        _, first, index = np.unique(key, axis=0, return_index=True, return_inverse=True)
        order = np.argsort(first)
        rank = np.empty_like(order)
        rank[order] = np.arange(len(order))
        first = first[order]
        faces = rank[index.ravel()][faces]
        a, b, c = faces.T
        return [v[first], n[first], uv[first], col[first], faces[(a != b) & (b != c) & (c != a)]]


# Edges that are broken by less than this stay sharp. Only the middle level of the body raises it.
KEEN = 0.0


def box(size, at=(0, 0, 0), finish="black", bevel=0.004, m=None, tone=1.0, open_=()):
    """A block whose edges look rounded. `open_` names faces that nobody sees: "-y", "+x" and so on."""
    h = np.asarray(size, float) / 2
    b = min(bevel, h.min() * 0.6) if bevel >= KEEN else 0
    bag = Bag()
    hidden = {("xyz".index(f[1]), -1 if f[0] == "-" else 1) for f in open_}
    if b <= 0:
        for k in range(3):
            i, j = [q for q in range(3) if q != k]
            for s in (-1, 1):
                if (k, s) in hidden:
                    continue
                v = np.zeros((4, 3))
                v[:, k] = s * h[k]
                v[:, i] = np.array([-1, 1, 1, -1]) * h[i]
                v[:, j] = np.array([-1, -1, 1, 1]) * h[j]
                bag.add(v, np.eye(3)[k] * s, [(0, 1, 2), (0, 2, 3)], finish, tone=tone)
    else:
        corners = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
        v = np.array([c * (h - b * (1 - np.eye(3)[k])) for c in corners for k in range(3)])
        n = np.array([np.eye(3)[k] * c[k] for c in corners for k in range(3)])

        def at_(c, k):
            return int(sum((c[i] > 0) * (4, 2, 1)[i] for i in range(3)) * 3 + k)

        faces = []
        for k in range(3):
            i, j = [q for q in range(3) if q != k]
            for s in (-1, 1):
                if (k, s) in hidden:
                    continue
                q = []
                for a, c in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
                    p = [0, 0, 0]
                    p[k], p[i], p[j] = s, a, c
                    q.append(at_(p, k))
                faces += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
            for a in (-1, 1):
                for c in (-1, 1):
                    if (i, a) in hidden or (j, c) in hidden:
                        continue
                    p0, p1 = [0, 0, 0], [0, 0, 0]
                    p0[k], p1[k] = -1, 1
                    p0[i] = p1[i] = a
                    p0[j] = p1[j] = c
                    q = [at_(p0, i), at_(p1, i), at_(p1, j), at_(p0, j)]
                    faces += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
        faces += [(at_(c, 0), at_(c, 1), at_(c, 2)) for c in corners if not any((k, c[k]) in hidden for k in range(3))]
        bag.add(v, n, faces, finish, tone=tone)
    return Bag().put(bag, at, m)


def beam(p, q, w, h=None, finish="black", bevel=0.004, up=(0, 1, 0), tone=1.0):
    """A straight bar of rectangular section between two points."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    return box((h or w, np.linalg.norm(q - p), w), (p + q) / 2, finish, bevel, facing(q - p, up), tone)


def rounded(points, r, segments=4):
    """A polygon with round corners, from its corner points or as a shapely polygon."""
    p = points if isinstance(points, shapely.Polygon) else shapely.Polygon(points)
    return p.buffer(-r).buffer(r, quad_segs=segments) if r else p


def rect(w, d, r=0.0, at=(0, 0), segments=4):
    return rounded(shapely.box(at[0] - w / 2, at[1] - d / 2, at[0] + w / 2, at[1] + d / 2), r, segments)


def disc(x, y, r, segments=6):
    return shapely.Point(x, y).buffer(r, quad_segs=segments)


def outline(ring):
    """Points of a ring without the repeated one, and for each the way out of the material."""
    p = np.asarray(ring.coords)[:-1]
    keep = np.linalg.norm(p - np.roll(p, 1, 0), axis=1) > 1e-6
    p = p[keep]
    e = np.roll(p, -1, 0) - p
    length = np.linalg.norm(e, axis=1, keepdims=True)
    n = np.stack([e[:, 1], -e[:, 0]], -1) / length
    if not ring.is_ccw:
        n = -n
    # Long edges decide, so that they stay flat up to where the corner begins.
    weighted = n * length + np.roll(n * length, 1, 0)
    half = unit(n + np.roll(n, 1, 0))
    miter = half / np.maximum(np.einsum("ij,ij->i", half, n), 0.35)[:, None]
    return p, unit(weighted), miter


def plate(poly, y0, y1, finish="black", bevel=0.002, m=None, at=(0, 0, 0), tone=1.0, caps=(True, True)):
    """A flat piece: a polygon in x and z with real thickness from y0 to y1, its edges broken."""
    if isinstance(poly, shapely.MultiPolygon):
        return Bag(*(plate(q, y0, y1, finish, bevel, m, at, tone, caps) for q in poly.geoms))
    poly = shapely.geometry.polygon.orient(poly)
    bag = Bag()
    b = min(bevel, (y1 - y0) * 0.45) if bevel >= KEEN else 0
    rings = [poly.exterior, *poly.interiors]
    loops = []
    for k, ring in enumerate(rings):
        p, n, miter = outline(ring)
        if k:
            n, miter = -n, -miter
        inner = p - miter * b
        loops.append(inner)
        closed = np.arange(len(p) + 1) % len(p)
        lift = lambda q, y: np.stack([q[closed, 0], np.full(len(closed), y), q[closed, 1]], -1)  # noqa: E731
        side = np.stack([n[closed, 0], np.zeros(len(closed)), n[closed, 1]], -1)
        up = np.broadcast_to((0.0, 1.0, 0.0), side.shape)
        rows = [(lift(inner, y0), -up), (lift(p, y0 + b), side), (lift(p, y1 - b), side), (lift(inner, y1), up)]
        if b <= 0:
            rows = [(lift(p, y0), side), (lift(p, y1), side)]
        for (va, na), (vb, nb) in zip(rows, rows[1:]):
            bag.add(np.stack([va, vb]), np.stack([na, nb]), quads(2, len(closed)), finish, tone=tone)
    flat = shapely.Polygon(loops[0], loops[1:])
    if not flat.is_valid:
        flat = flat.buffer(0)
    cut = shapely.constrained_delaunay_triangles(flat)
    corners = np.array([np.asarray(q.exterior.coords)[:3] for q in cut.geoms]).reshape(-1, 2)
    tris = np.arange(len(corners)).reshape(-1, 3)
    for y, way, on in ((y0, -1, caps[0]), (y1, 1, caps[1])):
        if on:
            v = np.stack([corners[:, 0], np.full(len(corners), y), corners[:, 1]], -1)
            bag.add(v, (0, way, 0), tris, finish, tone=tone)
    return Bag().put(bag, at, m)


def lathe(profile, sides=24, finish="black", at=(0, 0, 0), axis=(0, 1, 0), sharp=35, arc=(0, 360), tone=1.0, uv=None, mat="craft", m=None):
    """Turns (radius, height) pairs about `axis`. Corners sharper than `sharp` degrees stay corners."""
    pr = np.asarray(profile, float)
    pr = pr[np.r_[True, np.linalg.norm(np.diff(pr, axis=0), axis=1) > 1e-7]]
    d = unit(np.diff(pr, axis=0))
    flat = np.stack([d[:, 1], -d[:, 0]], -1)
    strips, start = [], 0
    for i in range(1, len(d) + 1):
        if i == len(d) or np.dot(d[i - 1], d[i]) < np.cos(np.radians(sharp)):
            strips.append((start, i))
            start = i
    a = np.radians(np.linspace(arc[0], arc[1], max(3, round(sides * (arc[1] - arc[0]) / 360)) + 1))
    bag = Bag()
    for s, e in strips:
        pts, seg = pr[s : e + 1], flat[s:e]
        ns = unit(np.vstack([seg[:1], (seg[:-1] + seg[1:]) / 2, seg[-1:]]))
        v = np.stack([np.outer(pts[:, 0], np.cos(a)), np.repeat(pts[:, 1:], len(a), 1), np.outer(pts[:, 0], np.sin(a))], -1)
        n = np.stack([np.outer(ns[:, 0], np.cos(a)), np.repeat(ns[:, 1:], len(a), 1), np.outer(ns[:, 0], np.sin(a))], -1)
        bag.add(v, n, quads(len(pts), len(a)), finish, tone=tone, mat=mat, uv=None if uv is None else uv(v))
    return Bag().put(bag, at, facing(axis) if m is None else m)


def tube(points, radius, sides=8, finish="rubber", caps=True, tone=1.0):
    """A round bar or cable along a line; `radius` may change from point to point."""
    p = np.asarray(points, float)
    r = np.broadcast_to(np.asarray(radius, float), len(p))
    d = unit(np.gradient(p, axis=0) if len(p) > 2 else np.repeat(p[1:] - p[:1], 2, 0))
    n = unit(np.cross(d[0], (0, 1, 0) if abs(d[0][1]) < 0.9 else (1, 0, 0)))
    a = np.linspace(0, TAU, sides + 1)
    v, ns = [], []
    for i in range(len(p)):
        n = unit(n - d[i] * np.dot(n, d[i]))
        ring = np.cos(a)[:, None] * n + np.sin(a)[:, None] * np.cross(d[i], n)
        v.append(p[i] + r[i] * ring)
        ns.append(ring)
    bag = Bag().add(np.array(v), np.array(ns), quads(len(p), sides + 1), finish, tone=tone)
    if caps:
        for k, s in ((0, -1), (-1, 1)):
            bag.add(v[k][:-1], d[k] * s, [(0, i, i + 1) for i in range(1, sides - 1)], finish, tone=tone)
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
    return np.array([*out, p[-1]])


def curve(points, steps=8):
    """A smooth line through points."""
    p = np.asarray(points, float)
    g = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, steps, endpoint=False)[:, None]
    out = []
    for a, b, c, d in zip(g, g[1:], g[2:], g[3:]):
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.vstack([*out, p[-1:]])


def sheet(v, out, finish="black", uv=None, tone=1.0, grain=None):
    """A surface through a grid of points; `out` says roughly which side is seen."""
    v = np.asarray(v, float)
    n = unit(np.cross(np.gradient(v, axis=1), np.gradient(v, axis=0)))
    if np.dot(n.reshape(-1, 3).mean(0), out) < 0:
        n = -n
    return Bag().add(v, n, quads(*v.shape[:2]), finish, uv, tone, grain)


def tiled(origin, right, up, width, height, name, size=None, parts=(1, 1), tone=1.0, grain=0.0, shape=None, counts=None):
    """A rectangle paved with one field of the sheet. `parts` cuts each tile further, `shape` lifts its points."""
    right, up = unit(right), unit(up)
    tw, th = size or FIELD[name][1]
    nu, nv = counts or (max(1, round(width / tw)), max(1, round(height / th)))
    normal = np.cross(right, up)
    bag = Bag()
    for i in range(nu):
        for j in range(nv):
            s, t = np.linspace(0, 1, parts[0] + 1), np.linspace(0, 1, parts[1] + 1)
            u, v = np.meshgrid(s, t, indexing="ij")
            p = np.asarray(origin, float) + ((i + u) * width / nu)[..., None] * right + ((j + v) * height / nv)[..., None] * up
            uv = field_uv(name, u, v)
            if shape is None:
                bag.add(p, normal, quads(*u.shape), uv=uv, tone=tone, grain=grain)
            else:
                # Slopes from the function itself, so that neighbours agree along their seam.
                e = 0.01
                h = shape(p)
                du, dv = (shape(p + e * right) - shape(p - e * right)) / 2 / e, (shape(p + e * up) - shape(p - e * up)) / 2 / e
                n = normal - du[..., None] * right - dv[..., None] * up
                bag.add(p + h[..., None] * normal, n, quads(*u.shape), uv=uv, tone=tone, grain=grain)
    return bag


def strip(p, q, width, out, finish, tone=1.0):
    """The visible side of something flat from p to q."""
    p, q, out = np.asarray(p, float), np.asarray(q, float), unit(out)
    side = unit(np.cross(out, q - p)) * width / 2
    return Bag().add([p - side, p + side, q + side, q - side], out, [(0, 1, 2), (0, 2, 3)], finish, tone=tone)


def screw(at, out, r=0.004, d=0, finish="steel"):
    """A cap screw with its hexagonal socket. Farther away, the flat head alone."""
    if d:
        a = np.arange(6) * TAU / 6
        ring = np.stack([r * np.cos(a), 0 * a, r * np.sin(a)], -1) @ facing(out).T + np.asarray(at, float) + unit(out) * r * 0.3
        return Bag().add(ring, out, [(0, i, i + 1) for i in range(1, 5)], finish)
    h = r * 0.75
    bag = lathe([(r, 0), (r, h * 0.8), (r * 0.84, h), (r * 0.5, h)], 10, finish, at, out, 50)
    return bag.put(lathe([(r * 0.5, h), (r * 0.46, h * 0.35), (0, h * 0.35)], 6, finish, at, out, 20, tone=0.35))


def rivets(points, out, r, finish="steel"):
    """Many small heads as flat hexagons in one go."""
    m = facing(out)
    a = np.arange(6) * TAU / 6
    ring = np.stack([r * np.cos(a), 0 * a, r * np.sin(a)], -1)
    n = unit(ring * 0.5 / r + (0, 1, 0))
    p = np.asarray(points, float).reshape(-1, 3)
    v = (p[:, None] + ring @ m.T + unit(out) * r * 0.22).reshape(-1, 3)
    faces = np.concatenate([np.array([(0, i, i + 1) for i in range(1, 5)]) + 6 * k for k in range(len(p))])
    return Bag().add(v, np.tile(n @ m.T, (len(p), 1)), faces, finish)


def row(p, q, step, ends=True):
    """Points along a line, about `step` apart."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    n = max(1, round(np.linalg.norm(q - p) / step))
    t = np.linspace(0, 1, n + 1) if ends else (np.arange(n) + 0.5) / n
    return p + (q - p) * t[:, None]


def blanket(x0, z0, x1, z1, y, seed, d=0, lumps=(), puff=0.016, step=0.035, tone=1.0):
    """A cover of black thermal cloth on the side away from the Earth: held by buttons, hanging loosely
    over what is under it, with soft folds between the buttons and a hemmed edge."""
    from scipy.ndimage import gaussian_filter

    r = np.random.default_rng(seed)
    step *= (1, 2.6, 8)[d]
    nu, nv = max(2, round((x1 - x0) / step)) + 1, max(2, round((z1 - z0) / step)) + 1
    s, t = np.linspace(0, 1, nu), np.linspace(0, 1, nv)
    if d < 2:  # closer together where it goes down to the deck
        ease = lambda q: q - 0.1 * np.sin(TAU * q) / TAU * 2  # noqa: E731
        s, t = ease(s), ease(t)
    x, z = np.meshgrid(x0 + s * (x1 - x0), z0 + t * (z1 - z0), indexing="ij")
    edge = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(z - z0, z1 - z))
    h = puff * (1 - np.exp(-edge / 0.03))
    for a0, b0, a1, b1, lift in lumps:
        inside = np.minimum(np.minimum(x - a0, a1 - x), np.minimum(z - b0, b1 - z))
        h += lift / (1 + np.exp(-np.clip((inside + 0.02) / 0.016, -40, 40)))
    pins = []
    for a, b in ((x0, x1), (z0, z1)):
        pass
    for px in row((x0 + 0.02, 0, 0), (x1 - 0.02, 0, 0), 0.23)[:, 0]:
        pins += [(px, z0 + 0.018), (px, z1 - 0.018)]
    for pz in row((0, 0, z0 + 0.02), (0, 0, z1 - 0.02), 0.23)[1:-1, 2]:
        pins += [(x0 + 0.018, pz), (x1 - 0.018, pz)]
    for px in np.arange(x0 + 0.24, x1 - 0.15, 0.27):
        for pz in np.arange(z0 + 0.24, z1 - 0.15, 0.27):
            pins.append((px + r.uniform(-0.03, 0.03), pz + r.uniform(-0.03, 0.03)))
    pins = np.array(pins)
    if d < 2:
        fold = np.zeros_like(h)
        for p in pins:
            far = np.linalg.norm(pins - p, axis=1)
            h -= 0.011 * np.exp(-(((x - p[0]) ** 2 + (z - p[1]) ** 2) / 0.032**2)) * (edge > 0.04)
            for j in np.argsort(far)[1:4]:
                q = pins[j]
                w = np.clip(((x - p[0]) * (q - p)[0] + (z - p[1]) * (q - p)[1]) / far[j] ** 2, 0, 1)
                off = np.hypot(x - p[0] - w * (q - p)[0], z - p[1] - w * (q - p)[1])
                fold += r.uniform(-0.004, 0.009) * np.exp(-((off / 0.028) ** 2)) * np.sin(np.pi * w)
        loose = gaussian_filter(r.standard_normal((nu, nv)), (3.0, 3.0), mode="nearest") * 0.03
        h += (fold + loose) * np.clip(edge / 0.05, 0, 1)
        h = np.maximum(h, 0.002)
    v = np.stack([x, y + h, z], -1)
    tw, th = FIELD["folds"][1]
    # Folded back and forth, so that no tile has to be cut.
    tri = lambda q: 1 - np.abs((q % 2) - 1)  # noqa: E731
    uv = field_uv("folds", tri((x - x0) / tw + r.uniform(0, 1)), tri((z - z0) / th + r.uniform(0, 1)))
    bag = sheet(v, (0, 1, 0), uv=uv, tone=tone, grain=0.2)
    if d == 0:
        for a, b, c, e in ((x0, z0, x1, z0), (x1, z0, x1, z1), (x1, z1, x0, z1), (x0, z1, x0, z0)):
            bag.put(tube([(a, y + 0.003, b), (c, y + 0.003, e)], 0.0045, 6, "black", False, 0.8))
        i = np.abs(x[:, 0][:, None] - pins[:, 0]).argmin(0)
        j = np.abs(z[0][:, None] - pins[:, 1]).argmin(0)
        bag.put(rivets(np.stack([pins[:, 0], y + h[i, j] + 0.002, pins[:, 1]], -1), (0, 1, 0), 0.008, "cast"))
    return bag


def plug(at, out, d=0, r=0.011, length=0.022):
    """A round connector with its collar, and the place where the cable goes in."""
    sides = (14, 7, 5)[d]
    return lathe([(r * 1.35, 0), (r * 1.35, length * 0.2), (r, length * 0.2), (r, length * 0.8), (r * 0.8, length), (r * 0.55, length * 1.25), (0, length * 1.25)], sides, "plug", at, out, 40)


# ── The sheet itself ───────────────────────────────────────────────────────────
def noise(shape, sigma, seed):
    from scipy.ndimage import gaussian_filter

    n = gaussian_filter(np.random.default_rng(seed).standard_normal(shape), sigma, mode="wrap")
    return n / n.std()


def slopes(h, px, py):
    """Slopes along image right and image up of a height field that repeats."""
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / px, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / 2 / py


def to_normal(du, dv):
    n = np.dstack([-du, -dv, np.ones_like(du)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.uint8(np.round(n * 127.5 + 127.5))


def sheet_maps():
    """Colour, relief, and roughness with metalness. Colours are sRGB shares, heights metres."""
    base = np.full((SHEET, SHEET, 3), 0.5)
    slope = np.zeros((SHEET, SHEET, 2))
    orm = np.dstack([np.ones((SHEET, SHEET)), np.full((SHEET, SHEET), 0.5), np.zeros((SHEET, SHEET))])

    def line(d, width, px):
        return np.clip((width / 2 - np.abs(d)) / px + 0.5, 0, 1)

    def pattern(u, v, nu, nv, tw, th):
        """Number of the cell, and signed distances from its middle, in a regular grid."""
        pu, pv = tw / nu, th / nv
        i, j = np.floor(u / pu).astype(int) % nu, np.floor(v / pv).astype(int) % nv
        return i, j, (u / pu % 1 - 0.5) * pu, (v / pv % 1 - 0.5) * pv, pu, pv

    def mix(a, b, t):
        return a * (1 - t[..., None]) + np.asarray(b) * t[..., None]

    def cells(u, v, tw, th, px, py):
        """Silicon under thin glass: nearly black, with five collecting wires on every cell."""
        i, j, du, dv, pu, pv = pattern(u, v, 5, 8, tw, th)
        r = np.random.default_rng(8)
        c = np.array([0.070, 0.080, 0.108]) * r.normal(1, 0.05, (8, 5))[j, i][..., None] + r.normal(0, 0.0013, (8, 5, 3))[j, i]
        hu, hv = pu / 2 - np.abs(du), pv / 2 - np.abs(dv)
        gap = np.maximum(line(hu, 0.0026, px), line(hv, 0.0022, py))
        # Cut from round wafers: two corners of each half are missing.
        corner = np.clip((0.0085 - (hu + np.where(j % 2, pv / 2 - dv, pv / 2 + dv))) / px * 0.7 + 0.5, 0, 1)
        gap = np.maximum(gap, corner)
        bars = np.zeros_like(u)
        for k in range(5):
            bars = np.maximum(bars, line(dv - (k - 2) * pv / 5.2, 0.0009, py))
        c = mix(c, (0.40, 0.41, 0.43), bars * 0.55)
        c = mix(c, (0.15, 0.15, 0.165), gap)
        # Where one cell is joined to the next.
        tabs = line(hu, 0.0075, px) * bars
        c = mix(c, (0.62, 0.62, 0.62), tabs * 0.8)
        rough = 0.16 + 0.34 * gap + 0.12 * bars
        tilt = r.normal(0, 0.005, (8, 5, 2))[j, i] * (1 - gap[..., None])
        return c, rough, 0.6 * np.maximum(bars * 0.6, tabs), -0.00025 * gap, tilt

    def back(u, v, tw, th, px, py):
        """The side turned away from the cells: a pale sheet on which the strings under it show faintly."""
        i, j, du, dv, pu, pv = pattern(u, v, 5, 24, tw, th)
        s = u.shape
        c = np.full((*s, 3), (0.735, 0.74, 0.73)) * (1 + 0.014 * noise(s, 26, 21) + 0.006 * noise(s, 3, 22))[..., None]
        shadow = np.maximum(line(pu / 2 - np.abs(du), 0.006, px), line(pv / 2 - np.abs(dv), 0.005, py))
        c *= (1 - 0.055 * shadow)[..., None]
        h = 0.0005 * noise(s, (16, 10), 23) - 0.00015 * shadow
        # Flat cables that collect the current, held down with tape.
        for at, wide, tint in ((0.062, 0.026, (0.58, 0.50, 0.40)), (0.098, 0.016, (0.63, 0.62, 0.58))):
            on = line(u - at, wide, px)
            c = mix(c, tint, on * 0.9)
            h += 0.0005 * on
        tape = line(dv * 0 + ((v + 0.12) % (th / 5) - th / 10), 0.022, py) * line(u - 0.08, 0.10, px)
        c = mix(c, (0.80, 0.79, 0.75), tape)
        h += 0.0003 * tape
        return c, 0.66 + 0.03 * noise(s, 9, 24) - 0.16 * tape, 0.0, h, 0.0

    def film(u, v, tw, th, px, py):
        """Mirror film on the tiles of an antenna: every tile mirrors a little differently."""
        i, j, du, dv, pu, pv = pattern(u, v, 4, 4, tw, th)
        r = np.random.default_rng(9)
        s = u.shape
        c = np.array([0.665, 0.690, 0.720]) * r.normal(1, 0.018, (4, 4))[j, i][..., None] * (1 + 0.008 * noise(s, 40, 25))[..., None]
        seam = np.maximum(line(pu / 2 - np.abs(du), 0.0022, px), line(pv / 2 - np.abs(dv), 0.0022, py))
        c = mix(c, (0.38, 0.40, 0.43), seam * 0.75)
        h = 0.00011 * noise(s, 34, 26) + 0.000018 * noise(s, 9, 27) - 0.0002 * seam
        return c, 0.07 + 0.3 * seam + 0.012 * np.clip(noise(s, 30, 28), -1, 2), 0.92 - 0.5 * seam, h, r.normal(0, 0.0045, (4, 4, 2))[j, i]

    def wrap(u, v, tw, th, px, py):
        """Fibre wound around a vessel in two directions, under clear resin."""
        a = (u + v) / tw * 9
        b = (u - v) / tw * 9
        over = np.floor(a) + np.floor(b)
        strand = np.where(over % 2 == 0, np.abs(a % 1 - 0.5), np.abs(b % 1 - 0.5))
        c = np.full((*u.shape, 3), (0.105, 0.105, 0.112)) * (1 + 0.16 * (over % 2) + 0.04 * noise(u.shape, 1.2, 29))[..., None]
        return c, 0.22 + 0.06 * strand, 0.0, 0.00016 * np.sqrt(np.clip(np.cos(np.pi * strand), 0, 1)), 0.0

    def board(u, v, tw, th, px, py):
        c = np.full((*u.shape, 3), (0.12, 0.235, 0.19))
        r = np.random.default_rng(31)
        trace = np.zeros_like(u)
        for k in range(26):
            at, lo, hi = r.uniform(0.002, th - 0.002), *np.sort(r.uniform(0.002, tw - 0.002, 2))
            trace = np.maximum(trace, line(v - at, 0.00028, py) * ((u > lo) & (u < hi)))
            at, lo, hi = r.uniform(0.002, tw - 0.002), *np.sort(r.uniform(0.002, th - 0.002, 2))
            trace = np.maximum(trace, line(u - at, 0.00028, px) * ((v > lo) & (v < hi)))
        c = mix(c, (0.19, 0.33, 0.27), trace)
        pads = np.zeros_like(u)
        for x in np.arange(0.005, tw - 0.004, 0.0021):
            for y in (0.0035, th - 0.0035):
                pads = np.maximum(pads, line(u - x, 0.0012, px) * line(v - y, 0.0028, py))
        for x, y in ((0.0035, 0.0065), (tw - 0.0035, 0.0065), (0.0035, th - 0.0065), (tw - 0.0035, th - 0.0065)):
            pads = np.maximum(pads, np.clip((0.0022 - np.hypot(u - x, v - y)) / px + 0.5, 0, 1))
        c = mix(c, (0.80, 0.68, 0.44), pads)
        return c, 0.42 - 0.1 * pads, 0.9 * pads, 0.00004 * trace + 0.00006 * pads, 0.0

    def chip(u, v, tw, th, px, py):
        """A sensor in four quarters: light that falls off its middle tells which way to turn."""
        x, y = u - tw / 2, v - th / 2
        rr = np.hypot(x, y)
        area = np.clip((0.0031 - rr) / px + 0.5, 0, 1)
        cross = np.maximum(line(x, 0.00022, px), line(y, 0.00022, py))
        c = np.full((*u.shape, 3), (0.22, 0.22, 0.24))
        c = mix(c, (0.075, 0.085, 0.19), area * (1 - cross))
        ring = line(rr - 0.0032, 0.00022, px)
        pads = np.zeros_like(u)
        for sx in (-1, 1):
            for sy in (-1, 1):
                pads = np.maximum(pads, line(x - sx * 0.0031, 0.0007, px) * line(y - sy * 0.0031, 0.0007, py))
        gold = np.maximum(ring, pads)
        c = mix(c, (0.86, 0.72, 0.46), gold)
        return c, 0.14 + 0.2 * gold, 0.9 * gold, 0.0, 0.0

    def marks(u, v, tw, th, px, py):
        """Fine lines of a scale that tells the angle of a drive."""
        k = np.floor(u / tw * 50)
        tall = np.where(k % 10 == 0, 0.0062, np.where(k % 5 == 0, 0.0050, 0.0036))
        on = line((u / tw * 50 % 1 - 0.5) * tw / 50, tw / 50 * 0.42, px) * (v < tall) * (v > 0.0008)
        c = mix(np.full((*u.shape, 3), (0.80, 0.80, 0.79)), (0.13, 0.13, 0.14), on)
        return c, 0.26 + 0.2 * on, 0.9 * (1 - on), 0.0, 0.0

    def weave(u, v, tw, th, px, py):
        i, j, du, dv, pu, pv = pattern(u, v, 20, 20, tw, th)
        over = (i + j) % 4 < 2
        c = np.repeat(np.where(over, 0.165, 0.125)[..., None], 3, 2)
        return c, np.where(over, 0.34, 0.46), 0.0, np.where(over, 0.00004, 0.0) * np.ones_like(u), 0.0

    def folds(u, v, tw, th, px, py):
        """Thin black cloth that has been folded and laid out again: long soft creases, hardly any shine."""
        s = u.shape
        warp = noise(s, 60, 41) * 0.05, noise(s, 60, 42) * 0.05
        h = np.zeros(s)
        for k, (angle, many, deep) in enumerate(((0.5, 3, 1.0), (1.9, 4, 0.8), (2.6, 5, 0.55), (1.1, 8, 0.3))):
            # Whole numbers of waves, so that the pattern closes.
            a, b = round(many * np.cos(angle)), round(many * np.sin(angle))
            phase = a * (u / tw + warp[0]) + b * (v / th + warp[1])
            ridge = 1 - np.abs(((phase + 0.35 * noise(s, 45, 50 + k) * 0.5) % 1) * 2 - 1)
            h += deep * 0.0020 * ridge**3 * np.clip(0.6 + 0.6 * noise(s, 70, 60 + k), 0, 1.6)
        h += 0.0010 * noise(s, 26, 71) + 0.00022 * noise(s, 8, 72)
        c = np.full((*s, 3), (0.205, 0.207, 0.218)) * (1 + 0.05 * noise(s, 30, 73) + 0.03 * noise(s, 1.0, 74))[..., None]
        return c, 0.54 + 0.05 * noise(s, 20, 75), 0.0, h, 0.0

    def bench(u, v, tw, th, px, py):
        """Black anodised plate with threaded holes at equal distances."""
        _, _, du, dv, _, _ = pattern(u, v, 4, 4, tw, th)
        rr = np.hypot(du, dv)
        hole = np.clip((0.00125 - rr) / px + 0.5, 0, 1)
        rim = line(rr - 0.00145, 0.0004, px)
        c = np.full((*u.shape, 3), (0.335, 0.342, 0.358)) * (1 + 0.02 * noise(u.shape, 12, 81) + 0.015 * noise(u.shape, 0.8, 82))[..., None]
        c = mix(mix(c, (0.55, 0.55, 0.55), rim * 0.7), (0.03, 0.03, 0.03), hole)
        return c, 0.44 + 0.4 * hole, 0.35 * (1 - hole), -0.0004 * hole, 0.0

    draw = {"cells": cells, "back": back, "film": film, "wrap": wrap, "board": board, "chip": chip, "marks": marks, "weave": weave, "folds": folds, "bench": bench}
    for name, ((x, y, w, h), (tw, th)) in FIELD.items():
        cols, rows = w - 2 * PAD, h - 2 * PAD
        u, v = np.meshgrid((np.arange(cols) + 0.5) / cols * tw, (rows - np.arange(rows) - 0.5) / rows * th)
        px, py = tw / cols, th / rows
        c, rough, metal, height, tilt = draw[name](u, v, tw, th, px, py)
        wrapped = lambda a: np.pad(a, [(PAD, PAD), (PAD, PAD)] + [(0, 0)] * (a.ndim - 2), mode="wrap")  # noqa: E731,B023
        at = np.s_[y : y + h, x : x + w]
        du, dv = slopes(height + np.zeros((rows, cols)), px, py)
        base[at] = wrapped(c)
        orm[at][..., 1] = wrapped(np.broadcast_to(rough, (rows, cols)).copy())
        orm[at][..., 2] = wrapped(np.broadcast_to(metal, (rows, cols)).copy())
        slope[at] = wrapped(np.dstack([du, dv]) + tilt)
    for i, (color, rough, metal, _) in enumerate(FINISH.values()):
        at = np.s_[SHEET - 64 :, i * 64 : i * 64 + 64]
        base[at] = np.array(color) / 255
        orm[at][..., 1:] = (rough, metal)
    return {
        "base": np.uint8(np.clip(base, 0, 1) * 255 + 0.5),
        "normal": to_normal(slope[..., 0], slope[..., 1]),
        "orm": np.uint8(np.clip(orm, 0, 1) * 255 + 0.5),
    }


# ── The body ───────────────────────────────────────────────────────────────────
W, H, L = LAYOUT["body"]["size"]
HW, HL = W / 2, L / 2
DOWN, UP = (0, -1, 0), (0, 1, 0)


def chassis(d):
    """The flat box: a deck, and around it a rail with two flanges and ribs between them."""
    bag = Bag()
    b = (0.0025, 0.003, 0)[d]
    outer = rect(W, L, 0.03, segments=(5, 3, 1)[d])
    web = rect(W - 0.044, L - 0.044, 0.012, segments=2)
    if d == 2:
        bag.put(plate(outer, 0, H, bevel=0, caps=(True, True)))
        for x in np.linspace(-HW + 0.07, HW - 0.07, 9)[1:-1]:
            bag.put(strip((x, H + 0.002, -HL + 0.07), (x, H + 0.002, HL - 0.07), 0.012, UP, "matt", 0.8))
        for z in np.linspace(-HL + 0.07, HL - 0.07, 13)[1:-1]:
            bag.put(strip((-HW + 0.07, H + 0.002, z), (HW - 0.07, H + 0.002, z), 0.012, UP, "matt", 0.8))
        return bag
    ring = lambda inset: outer.difference(rect(W - 2 * inset, L - 2 * inset, 0.012, segments=2))  # noqa: E731
    bag.put(plate(web, 0.010, H - 0.012, bevel=0, caps=(False, False)))
    bag.put(plate(ring(0.075), H - 0.012, H, bevel=b))
    bag.put(plate(ring(0.030), 0.0, 0.012, bevel=b))
    # The thin light edge around the Earth side.
    bag.put(plate(ring(0.011), -0.0045, 0.001, "alu", 0.0012, caps=(True, False)))
    bag.put(plate(rect(W - 0.05, L - 0.05), -0.0005, 0.004, "matt", 0, caps=(True, False)))
    # Ribs between the flanges, and every few of them a connector.
    step = (0.195, 0.39)[d]
    for s in (-1, 1):
        for x in row((-HW + 0.06, 0, 0), (HW - 0.06, 0, 0), step)[:, 0]:
            bag.put(box((0.009, H - 0.022, 0.022), (x, H / 2 - 0.001, s * (HL - 0.013)), bevel=0, open_=("-y", "+y", "-z" if s > 0 else "+z")))
        for z in row((0, 0, -HL + 0.06), (0, 0, HL - 0.06), step)[:, 2]:
            bag.put(box((0.022, H - 0.022, 0.009), (s * (HW - 0.013), H / 2 - 0.001, z), bevel=0, open_=("-y", "+y", "-x" if s > 0 else "+x")))
    # Deck with low ribs; most of it lies under covers.
    n = (0.14, 0.4)[d]
    bag.put(tiled((-HW + 0.07, H - 0.011, HL - 0.07), (1, 0, 0), (0, 0, -1), W - 0.14, L - 0.14, "bench", counts=(1, 1), parts=(round(W / n), round(L / n)), tone=0.0))
    bag.parts[-1] = (*bag.parts[-1][:2], np.broadcast_to(swatch("black"), (len(bag.parts[-1][0]), 2)), bag.parts[-1][3] * (1, 0, 1) + (0, 1, 0), *bag.parts[-1][4:])
    for x in np.linspace(-HW + 0.07, HW - 0.07, 9)[1:-1]:
        bag.put(box((0.007, 0.011, L - 0.15), (x, H - 0.006, 0), bevel=0, open_=("-y",)))
    for z in np.linspace(-HL + 0.07, HL - 0.07, 13)[1:-1]:
        bag.put(box((W - 0.15, 0.011, 0.007), (0, H - 0.006, z), bevel=0, open_=("-y",)))
    if d == 0:
        heads, low = [], []
        for s in (-1, 1):
            heads += [(x, H, s * (HL - 0.016)) for x in row((-HW + 0.05, 0, 0), (HW - 0.05, 0, 0), 0.0975)[:, 0]]
            heads += [(s * (HW - 0.016), H, z) for z in row((0, 0, -HL + 0.1), (0, 0, HL - 0.1), 0.0975)[:, 2]]
            low += [(x, 0, s * (HL - 0.0205)) for x in row((-HW + 0.05, 0, 0), (HW - 0.05, 0, 0), 0.13)[:, 0]]
            low += [(s * (HW - 0.0205), 0, z) for z in row((0, 0, -HL + 0.1), (0, 0, HL - 0.1), 0.13)[:, 2]]
        bag.put(rivets(heads, UP, 0.0052, "dark-steel"))
        bag.put(rivets(low, DOWN, 0.0042, "dark-steel"))
        for x, z, out in ((-HW + 0.02, 0.28, (-1, 0, 0)), (-HW + 0.02, -0.5, (-1, 0, 0)), (HW - 0.02, 0.32, (1, 0, 0)), (HW - 0.02, -0.62, (1, 0, 0))):
            for k in (-1, 1):
                bag.put(plug(np.array([x, 0.05, z + k * 0.028]), out, d))
    return bag


def earth_side(d):
    """Five antennas under mirror film, and the sixth field with its box."""
    bag = Bag()
    deep = LAYOUT["antennas"]["depth"]
    for k, f in enumerate(LAYOUT["antennas"]["fields"]):
        (x, z), (w, l) = f["at"], f["size"]
        w, l = w - 0.014, l - 0.02
        bag.put(plate(rect(w, l, 0.012, (x, z), (3, 2, 1)[d]), -deep, 0.0, "edge", (0.0022, 0.002, 0)[d], caps=(True, False)))
        m = 0.005
        bag.put(tiled((x - w / 2 + m, -deep - (0.0006, 0.003, 0.006)[d], z - l / 2 + m), (1, 0, 0), (0, 0, 1), w - 2 * m, l - 2 * m, "film", counts=(2, 2), parts=((4, 4), (2, 2), (1, 1))[d], tone=(1, 0.985, 1.015, 0.99, 1.01)[k]))
    rails = [(-0.0, -HL + 0.03, 0.0, HL - 0.03)]
    for z in (0.69, -0.57):
        bag.put(box((W - 0.06, 0.010, 0.020), (0, -0.0035, z), "edge", (0.0012, 0.0012, 0)[d], open_=("+y",)))
    bag.put(box((0.016, 0.010, L - 0.06), (rails[0][0], -0.0034, 0), "edge", (0.0012, 0.0012, 0)[d], open_=("+y",)))
    # The sixth field: an open gap, a box, and a strip of film.
    (bx, by, bz), (bw, bh, bl) = LAYOUT["box"]["at"], LAYOUT["box"]["size"]
    bag.put(box((bw, bh, bl - 0.03), (bx, by, bz), "pale", (0.006, 0.006, 0)[d], open_=("+y",)))
    x0, x1 = LAYOUT["box"]["film"]
    w, l = x1 - x0 - 0.01, 1.41
    bag.put(plate(rect(w, l, 0.012, ((x0 + x1) / 2, -1.305), (3, 2, 1)[d]), -deep, 0, "edge", (0.0022, 0.002, 0)[d], caps=(True, False)))
    bag.put(tiled((x0 + 0.01, -deep - (0.0006, 0.003, 0.006)[d], -1.305 - l / 2 + 0.005), (1, 0, 0), (0, 0, 1), w - 0.01, l - 0.01, "film", counts=(1, 2), parts=((4, 4), (2, 2), (1, 1))[d]))
    if d < 2:
        # Lid of the box with its seam and screws, and a foot along its side.
        lid = rect(bw - 0.03, bl - 0.06, 0.012, (bx, bz), 3)
        bag.put(plate(lid, by - bh / 2 - 0.0025, by - bh / 2 + 0.001, "pale", 0.0012, caps=(True, False), tone=1.03))
        bag.put(box((0.022, 0.006, bl - 0.06), (bx + bw / 2 + 0.007, -0.003, bz), "edge", 0.0015, open_=("+y",)))
        for z in np.linspace(bz - bl / 2 + 0.14, bz + bl / 2 - 0.14, 5):
            bag.put(box((0.0022, bh * 0.62, 0.12), (bx - bw / 2 - 0.0006, by - 0.004, z), "edge", 0.0008, tone=0.9))
        # What runs along the bottom of the gap.
        for k, r in enumerate((0.008, 0.006, 0.0095)):
            x = 0.035 + 0.028 * k
            pts = [(x + 0.004 * np.sin(q * 5 + k), -0.004 - r * 0.2, z) for q, z in enumerate(np.linspace(-2.0, -0.60, (9, 4)[d]))]
            bag.put(tube(curve(pts, (3, 1)[d]), r, (7, 4)[d], ("rubber", "wire", "rubber")[k], False))
    if d == 0:
        points = []
        for z in (0.69, -0.57):
            points += [(x, -0.0085, z) for x in row((-HW + 0.06, 0, 0), (HW - 0.06, 0, 0), 0.16, False)[:, 0]]
        points += [(0, -0.0084, z) for z in row((0, 0, -0.45), (0, 0, HL - 0.06), 0.16, False)[:, 2]]
        bag.put(rivets(points, DOWN, 0.0042, "dark-steel"))
        edge = [(bx + sx * (bw / 2 - 0.026), by - bh / 2 - 0.0025, z) for sx in (-1, 1) for z in row((0, 0, bz - bl / 2 + 0.05), (0, 0, bz + bl / 2 - 0.05), 0.12)[:, 2]]
        bag.put(rivets(edge, DOWN, 0.004, "dark-steel"))
        bag.put(rivets([(bx + bw / 2 + 0.010, -0.006, z) for z in row((0, 0, bz - bl / 2 + 0.06), (0, 0, bz + bl / 2 - 0.06), 0.1)[:, 2]], DOWN, 0.0038, "dark-steel"))
        for z in np.linspace(-1.9, -0.72, 6):
            bag.put(box((0.105, 0.006, 0.012), (0.065, -0.014, z), "edge", 0.0015))
    return bag


def cylinder(d):
    """The long cylinder across the body, wound with fibre, in its straps."""
    c = LAYOUT["cylinder"]
    bag = Bag()
    r, half, y = c["radius"], c["half"], c["y"]
    sides = (36, 16, 8)[d]
    tw, th = FIELD["wrap"][1]
    # Twice round the pattern, and as often along as it fits.
    long = 2 * (half - 0.16)
    turns = 2
    n = (16, 8, 4)[d]
    for k in range(turns):
        a = np.linspace(k * np.pi, (k + 1) * np.pi, sides // turns + 1)
        for j in range(n):
            z = np.array([-long / 2 + j * long / n, -long / 2 + (j + 1) * long / n])
            ring = np.stack([np.cos(a), np.sin(a), 0 * a], -1)
            v = ring[None] * r + (0, y, 0) + z[:, None, None] * (0, 0, 1)
            uv = field_uv("wrap", np.stack([np.linspace(0, 1, len(a))] * 2), np.array([[0.0], [1.0]]) * np.ones(len(a)))
            bag.add(v, np.stack([ring, ring]), quads(2, len(a)), uv=uv)
    t = np.linspace(0, np.pi / 2, (8, 4, 2)[d])
    dome = [(r * np.cos(q) if q < 1.5 else 0.0, 0.13 * np.sin(q)) for q in t]
    for s in (-1, 1):
        at = (0, y, s * long / 2)
        bag.put(lathe(dome, sides, "gloss", at, (0, 0, s), 60))
        if d < 2:
            bag.put(lathe([(0.115, 0), (0.115, 0.018), (0.095, 0.018), (0.095, 0.0)], sides, "cast", (0, y, s * (HL + 0.035) - s * 0.009), (0, 0, s), 40))
            boss = [(0.026, 0.118), (0.026, 0.134), (0.015, 0.136), (0.015, 0.152), (0.008, 0.154), (0.008, 0.17), (0, 0.17)]
            bag.put(lathe(boss, (16, 8)[d], "steel", at, (0, 0, s), 40))
    if d < 2:
        for z in (-1.78, -1.2, -0.62, -0.03, 0.56, 1.15, 1.74):
            arc = [(r + 0.0005, -0.016), (r + 0.0025, -0.016), (r + 0.0025, 0.016), (r + 0.0005, 0.016)]
            bag.put(lathe(arc, sides, "dark-steel", (0, y, z), (0, 0, 1), 40, (180, 360) if False else (0, 360)))
            for s in (-1, 1):
                bag.put(box((0.034, 0.05, 0.04), (s * (r + 0.016), y - 0.008, z), "cast", 0.003))
                if d == 0:
                    bag.put(rivets([(s * (r + 0.018), y + 0.017, z + q) for q in (-0.009, 0.009)], UP, 0.0046))
        # Beams on both sides of it, with the holes that save their weight.
        for s in (-1, 1):
            side = rect(L - 0.22, 0.062, 0.01, (0, H + 0.029), 2)
            for k, z in enumerate(np.arange(-1.72, 1.8, 0.215)):
                if d == 0:
                    side = side.difference(rounded([(z - 0.072, H + 0.012), (z + 0.072, H + 0.012), (z + (0.05 if k % 2 else 0.066), H + 0.046), (z - (0.066 if k % 2 else 0.05), H + 0.046)], 0.008, 2))
            m = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], float)
            bag.put(plate(side, -0.005, 0.005, "black", 0.0012, m, (s * 0.165, 0, 0)))
            bag.put(box((0.046, 0.006, L - 0.22), (s * 0.165, H + 0.063, 0), "black", 0.0015))
    return bag


def cover_box(x, z, w, l, h, finish, d, ribs=0, tone=1.0):
    """A box with equipment: foot with screws, body, lid with a seam and low ribs."""
    bag = Bag()
    y = H - 0.006
    if d == 2:
        return bag.put(box((w, h, l), (x, y + h / 2, z), finish, 0, open_=("-y",), tone=tone))
    b = (0.004, 0.004)[d]
    bag.put(plate(rect(w, l, 0.012, (x, z), 3), y, y + 0.005, finish, 0.0014, tone=tone * 0.95))
    bag.put(plate(rect(w - 0.04, l - 0.04, 0.012, (x, z), 3), y + 0.004, y + h - 0.0045, finish, 0.001, caps=(False, False), tone=tone))
    bag.put(plate(rect(w - 0.036, l - 0.036, 0.014, (x, z), 3), y + h - 0.004, y + h, finish, b / 2, tone=tone * 1.04))
    for k in range(ribs):
        zz = z + ((k + 0.5) / ribs - 0.5) * (l - 0.12)
        bag.put(box((w - 0.11, 0.0055, 0.008), (x, y + h + 0.0022, zz), finish, 0.0016, open_=("-y",), tone=tone * 1.05))
    if d == 0:
        foot = [(x + s * (w / 2 - 0.009), y + 0.005, q) for s in (-1, 1) for q in row((0, 0, z - l / 2 + 0.02), (0, 0, z + l / 2 - 0.02), 0.11)[:, 2]]
        foot += [(q, y + 0.005, z + s * (l / 2 - 0.009)) for s in (-1, 1) for q in row((x - w / 2 + 0.05, 0, 0), (x + w / 2 - 0.05, 0, 0), 0.11)[:, 0]]
        bag.put(rivets(foot, UP, 0.0046, "steel"))
        lid = [(x + s * (w / 2 - 0.030), y + h, q) for s in (-1, 1) for q in row((0, 0, z - l / 2 + 0.04), (0, 0, z + l / 2 - 0.04), 0.13)[:, 2]]
        bag.put(rivets(lid, UP, 0.0036, "dark-steel"))
    return bag


def harness(lines, d, r=0.0042, finishes=("rubber", "rubber", "wire", "rubber"), ties=0.16, spread=0.0075, out=UP, seed=3):
    """Cables that run side by side along a line, tied together."""
    bag = Bag()
    rng = np.random.default_rng(seed)
    for pts, count in lines:
        pts = np.asarray(pts, float)
        path = bend(pts, 0.05, (4, 1)[min(d, 1)])
        along = unit(np.gradient(path, axis=0))
        side = unit(np.cross(along, np.asarray(out, float) + 1e-3))
        if d >= 1:
            # From farther away it is one flat cord.
            bag.put(tube(path, spread * (count**0.5) * 0.8, 4, "rubber", False))
            continue
        for k in range(count):
            lane, layer = (k % 4) - (min(count, 4) - 1) / 2, k // 4
            wander = np.cumsum(rng.normal(0, 0.0007, len(path)))[:, None]
            p = path + side * (lane * spread + wander) + np.asarray(out, float) * layer * spread * 0.9
            bag.put(tube(p, r * rng.choice([0.8, 1.0, 1.15]), 5, finishes[k % len(finishes)], False, rng.uniform(0.85, 1.1)))
        length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        for s in np.arange(0.05, length[-1], ties):
            at = np.array([np.interp(s, length, path[:, q]) for q in range(3)])
            i = min(np.searchsorted(length, s), len(path) - 1)
            wide = min(count, 4) * spread + 0.004
            frame = np.stack([side[i], np.cross(along[i], side[i]), along[i]], -1)
            if np.linalg.det(frame) < 0:
                frame[:, 1] *= -1
            bag.put(box((wide, (1 + (count - 1) // 4) * spread + 0.004, 0.005), at + np.asarray(out, float) * ((count - 1) // 4) * spread / 2, "edge", 0.001, frame))
    return bag


def deck(d):
    """Side away from the Earth. No picture of it was found: boxes, covers and cables are our estimate,
    flat and dark like everything that can be seen of this machine."""
    bag = Bag()
    y = H - 0.008
    bag.put(blanket(-1.24, 0.30, -0.25, 1.78, y, 11, d, ((-1.10, 0.44, -0.62, 1.02, 0.045), (-1.06, 1.16, -0.44, 1.62, 0.03), (-0.52, 0.5, -0.34, 0.96, 0.02))))
    bag.put(blanket(0.25, -1.80, 1.24, -0.62, y, 12, d, ((0.40, -1.62, 0.98, -1.18, 0.05), (0.42, -1.04, 1.08, -0.74, 0.028))))
    bag.put(cover_box(0.74, 1.14, 0.86, 1.04, 0.052, "black", d, 7))
    bag.put(cover_box(0.60, 0.16, 0.56, 0.62, 0.066, "cast", d, 5, 0.92))
    bag.put(cover_box(1.09, 0.20, 0.26, 0.54, 0.040, "black", d, 0, 1.1))
    bag.put(cover_box(-0.80, -0.72, 0.84, 0.86, 0.048, "black", d, 6))
    bag.put(cover_box(-0.74, -1.56, 0.72, 0.54, 0.060, "cast", d, 4, 0.9))
    if d < 2:
        low, far = y + 0.012, 0.232
        bag.put(
            harness(
                [
                    ([(far, low, 1.93), (far, low, -0.50)], 7),
                    ([(-far, low, 0.20), (-far, low, -1.93)], 7),
                    ([(-far, low, 0.16), (-0.75, low, 0.15), (-1.20, low, 0.12), (-1.30, low, 0.06)], 5),
                    ([(far, low, -0.36), (0.8, low, -0.36), (1.22, low, -0.30), (1.31, low, -0.06)], 5),
                    ([(-far, low, 1.86), (-0.7, low, 1.87), (-0.9, 0.12, 1.94)], 4),
                    ([(far, low, 1.80), (0.62, low, 1.80), (0.9, 0.12, 1.94)], 4),
                    ([(-far, low, -1.90), (-0.6, low, -1.92), (-0.9, 0.12, -1.97)], 4),
                    ([(-1.21, low, 1.9), (-1.28, low, 1.3), (-1.33, low, 0.8)], 3),
                    ([(1.23, low, 1.72), (1.28, low, 0.75), (1.28, low, 0.2)], 3),
                ],
                d,
            )
        )
    if d == 0:
        for x, z, out in ((0.32, 0.36, (-1, 0, 0)), (0.32, 0.20, (-1, 0, 0)), (0.32, 0.04, (-1, 0, 0)), (-0.385, -0.62, (1, 0, 0)), (-0.385, -0.82, (1, 0, 0)), (-0.385, -1.5, (1, 0, 0)), (0.31, 0.95, (-1, 0, 0)), (0.31, 1.15, (-1, 0, 0))):
            bag.put(plug((x + 0.018 * out[0] * -1, y + 0.024, z), out, d, 0.008, 0.018))
            # A short cable from the connector down to the bundle.
            e = np.array([x + out[0] * 0.006, y + 0.024, z])
            q = np.array([np.sign(x) * 0.238, y + 0.016, z - 0.05])
            bag.put(tube(curve([e, e + (out[0] * 0.02, 0.002, -0.006), (e + q) / 2 + (0, 0.004, -0.012), q], 4), 0.0042, 5, "rubber", False))
    return bag


def outer_plates(d):
    """Four plates beside the body, on small brackets."""
    bag = Bag()
    thick = LAYOUT["plates"]["depth"]
    for k, p in enumerate(LAYOUT["plates"]["outlines"]):
        y, c = p["y"], np.array(p["corners"])
        poly = rounded(c, 0.014, (4, 2, 1)[d])
        s = np.sign(c[0, 0])
        tone = (1, 0.985, 1, 0.98)[k]
        bag.put(plate(poly, y - thick / 2, y + thick / 2, "pale", (0.0025, 0.0025, 0)[d], tone=tone, caps=(d == 2, d == 2)))
        if d == 2:
            continue
        # Both faces end where the band begins: corners below it would lie in the dark, and all of the face with them.
        bag.put(plate(poly.buffer(-0.0165), y - thick / 2, y + thick / 2, "pale", 0, tone=tone))
        # Closed edge of a honeycomb plate: a narrow band all around on both sides.
        band = poly.buffer(-0.002).difference(poly.buffer(-0.016))
        up = 0.0007 if d == 0 else 0.002
        bag.put(plate(band, y + thick / 2 - 0.001, y + thick / 2 + up, "edge", 0, caps=(False, True)))
        bag.put(plate(band, y - thick / 2 - up, y - thick / 2 + 0.001, "edge", 0, caps=(True, False)))
        inner = c[np.abs(np.abs(c[:, 0]) - 1.375) < 0.02]
        z0, z1 = inner[:, 1].min() + 0.1, inner[:, 1].max() - 0.1
        for z in np.linspace(z0, z1, 3):
            bag.put(box((0.10, 0.006, 0.05), (s * 1.40, y - thick / 2 - 0.003, z), "cast", 0.0015))
            bag.put(beam((s * 1.336, 0.05, z), (s * 1.362, y - thick / 2 - 0.002, z), 0.05, 0.006, "cast", 0.0015, (0, 0, 1)))
            if d == 0:
                bag.put(rivets([(s * (1.405 + dx), y + thick / 2, z + dz) for dx in (0, 0.03) for dz in (-0.015, 0.015)], UP, 0.0042, "dark-steel"))
        if d == 0:
            # Inserts where something can be fixed.
            ring = poly.buffer(-0.04).exterior
            pts = [ring.interpolate(t, True) for t in np.linspace(0, 1, 13)[:-1]]
            bag.put(rivets([(q.x, y + thick / 2, q.y) for q in pts], UP, 0.0045, "edge"))
            bag.put(rivets([(q.x, y - thick / 2, q.y) for q in pts], DOWN, 0.0045, "edge"))
    return bag


def dish(d):
    """A small dish on its drive. Origin at the vertex of the reflector, which looks down, to -y."""
    bag = Bag()
    R, deep = LAYOUT["dishes"]["radius"], LAYOUT["dishes"]["depth"]
    f = R * R / 4 / deep
    s = (44, 20, 10)[d]
    q = np.linspace(0.028, 1, (7, 4, 3)[d]) * R
    q[0] = 0.028
    h = -(q**2) / 4 / f
    lip = [(R + 0.003, h[-1] + 0.001), (R + 0.003, h[-1] + 0.005), (R, h[-1] + 0.0065)]
    bag.put(lathe([*zip(q, h)], s, "black", sharp=60))
    bag.put(lathe([(R, h[-1]), *lip], s, "cast", sharp=20))
    bag.put(lathe([(R, h[-1] + 0.0065), *zip(q[::-1], h[::-1] + 0.0065)], s, "black", sharp=60, tone=0.9))
    # Feed in the middle, and the small reflector on its legs.
    bag.put(lathe([(0.028, -0.002), (0.028, -0.010), (0.017, -0.012), (0.015, -0.060), (0.021, -0.066), (0.021, -0.071), (0.016, -0.071), (0.012, -0.05), (0, -0.05)], (20, 10, 6)[d], "dark-steel", sharp=40))
    sub = [(0, -0.176), (0.05, -0.1725), (0.092, -0.164), (0.095, -0.1655), (0.095, -0.171), (0.092, -0.176), (0.045, -0.182), (0, -0.183)]
    bag.put(lathe(sub, (32, 14, 8)[d], "grey", sharp=50))
    if d < 2:
        for k in range(4):
            a = np.pi / 4 + k * np.pi / 2
            p = np.array([np.cos(a) * 0.215, -(0.215**2) / 4 / f, np.sin(a) * 0.215])
            e = np.array([np.cos(a) * 0.088, -0.1655, np.sin(a) * 0.088])
            bag.put(tube([p, e], 0.0042, (7, 4)[d], "black", False))
            if d == 0:
                bag.put(lathe([(0.011, 0), (0.011, 0.003), (0.006, 0.008), (0, 0.008)], 8, "cast", p, (-0.1 * np.cos(a), -1, -0.1 * np.sin(a))))
        # Ribs on the rear.
        for k in range(8):
            a = k * TAU / 8 + 0.2
            c, sn = np.cos(a), np.sin(a)
            r = np.linspace(0.06, 0.30, (5, 2)[d])
            top = np.stack([r * c, -(r**2) / 4 / f + 0.0065 + np.linspace(0.022, 0.003, len(r)), r * sn], -1)
            low = np.stack([r * c, -(r**2) / 4 / f + 0.005, r * sn], -1)
            side = np.array([-sn, 0, c])
            for way in (-1, 1):
                v = np.stack([low + side * way * 0.0016, top + side * way * 0.0016])
                bag.add(v, side * way, quads(2, len(r)), "black", tone=0.95)
            bag.add(np.stack([top - side * 0.0016, top + side * 0.0016]), (0.1 * c, 1, 0.1 * sn), quads(2, len(r)), "black")
    # Drive: two axes, one across the other.
    bag.put(lathe([(0.062, 0.004), (0.062, 0.030), (0.040, 0.036), (0.040, 0.052), (0, 0.052)], (24, 12, 6)[d], "cast", sharp=40))
    if d < 2:
        bag.put(lathe([(0, -0.052), (0.026, -0.052), (0.030, -0.048), (0.030, 0.048), (0.026, 0.052), (0, 0.052)], (20, 10)[d], "cast", (0, 0.068, 0), (1, 0, 0), 30, tone=1.15))
        for s in (-1, 1):
            bag.put(lathe([(0.018, 0), (0.018, 0.006), (0.010, 0.008), (0, 0.008)], (12, 6)[d], "steel", (s * 0.052, 0.068, 0), (s, 0, 0)))
    return bag


def dish_group(k, d):
    """One dish in its place, the plate behind it, and the arm that carries both."""
    p = LAYOUT["dishes"]["places"][k]
    at, arm = np.array(p["at"], float), np.array(p["arm"], float)
    bag = Bag()
    bag.put(dish(d), at, turn((1, 0, 0), p["tilt"][0]) @ turn((0, 0, 1), p["tilt"][1]))
    y = 0.293
    mid = np.array([at[0], y, at[2] + 0.11])
    a = np.arange(6) * TAU / 6 + np.pi / 6
    hexagon = rounded(np.stack([mid[0] + 0.42 * np.cos(a), mid[2] + 0.42 * np.sin(a)], -1), 0.02, (4, 2, 1)[d])
    bag.put(plate(hexagon, y - 0.009, y + 0.009, "grey", (0.0025, 0.0025, 0)[d]))
    if d == 2:
        for k2 in range(3):
            v = np.array([np.cos(a[k2]), 0, np.sin(a[k2])]) * 0.36
            bag.put(box((np.linalg.norm(v) * 2, 0.012, 0.018), mid + (0, 0.014, 0), "cast", 0, turn((0, 1, 0), -np.degrees(a[k2])), open_=("-y",)))
    joint = np.array([at[0] - np.sign(at[0]) * 0.20, y - 0.02, at[2] - 0.13 * np.sign(at[2] - arm[2]) * 0.5])
    if d < 2:
        # Frame under the plate, a drum for the second axis, the bracket of the dish.
        for k2 in range(3):
            v = np.array([np.cos(a[k2]), 0, np.sin(a[k2])]) * 0.36
            bag.put(beam(mid - v + (0, 0.0115, 0), mid + v + (0, 0.0115, 0), 0.018, 0.010, "cast", 0.0015))
        bag.put(lathe([(0.075, 0), (0.075, 0.012), (0.058, 0.018), (0.058, 0.028), (0, 0.030)], (28, 12)[d], "cast", mid + (0, 0.010, 0), sharp=35))
        for s in (-1, 1):
            bag.put(beam(at + (s * 0.062, 0.066, 0), (at[0] + s * 0.062, y - 0.008, at[2]), 0.04, 0.008, "cast", 0.0015, (0, 0, 1)))
        bag.put(box((0.15, 0.008, 0.06), (at[0], y - 0.013, at[2]), "cast", 0.0015))
        bag.put(tube(curve([at + (0.03, 0.05, 0.03), at + (0.09, 0.085, 0.07), (at[0] + 0.05, y - 0.014, at[2] + 0.12), joint + (0, -0.02, 0.02)], (6, 2)[d]), 0.0045, (6, 4)[d], "rubber", False))
    if d == 0:
        rim = hexagon.buffer(-0.02).exterior
        bag.put(rivets([(q.x, y + 0.009, q.y) for q in (rim.interpolate(t, True) for t in np.linspace(0, 1, 25)[:-1])], UP, 0.0045, "dark-steel"))
        bag.put(rivets([(q.x, y - 0.009, q.y) for q in (rim.interpolate(t, True) for t in np.linspace(0, 1, 25)[:-1])], DOWN, 0.0045, "dark-steel"))
    # The arm: a square tube between two joints.
    foot = arm + (0, 0.045, 0)
    way = unit(joint - foot)
    bag.put(beam(foot + way * 0.03, joint - way * 0.02, 0.062, 0.062, "black", (0.006, 0.006, 0)[d]))
    if d < 2:
        for c, up in ((foot, 0.0), (joint, 0.0)):
            axis = unit(np.cross(way, UP))
            bag.put(lathe([(0, -0.052), (0.040, -0.052), (0.044, -0.048), (0.044, 0.048), (0.040, 0.052), (0, 0.052)], (24, 12)[d], "cast", c, axis, 30, tone=1.1))
            for s in (-1, 1):
                bag.put(lathe([(0.024, 0), (0.024, 0.004), (0.010, 0.006), (0, 0.006)], (12, 6)[d], "steel", c + axis * s * 0.052, axis * s))
        bag.put(box((0.13, 0.012, 0.13), arm + (0, 0.014, 0), "cast", 0.003))
        for s in (-1, 1):
            axis = unit(np.cross(way, UP))
            bag.put(beam(arm + (0, 0.018, 0) + axis * s * 0.058, foot + axis * s * 0.058, 0.07, 0.008, "cast", 0.0015, axis))
        # Collars where the tube is glued into its ends, and the cable along it.
        for t in (0.17, 0.80):
            c = foot + (joint - foot) * t
            bag.put(box((0.070, 0.03, 0.070), c, "cast", 0.002, facing(way)))
        low = unit(np.cross(np.cross(way, UP), way)) * 0.036
        bag.put(tube(curve([arm + (0.03, 0.02, 0.05), foot + way * 0.09 + low, foot + (joint - foot) * 0.5 + low * 1.03, joint - way * 0.07 + low, joint + (0, 0.015, 0)], (5, 2)[d]), 0.0048, (6, 4)[d], "rubber", False))
    if d == 0:
        for sx in (-1, 1):
            for sz in (-1, 1):
                bag.put(screw(arm + (sx * 0.052, 0.020, sz * 0.052), UP, 0.0045))
    return bag


def thruster(d):
    """The ring-shaped thruster on its plate, unlit. Rings and cathode after a photograph of NASA."""
    x, y, z = LAYOUT["thruster"]["at"]
    bag = Bag()
    lay = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)  # y of the part becomes -z ... towards the front
    lay = np.stack([(1, 0, 0), (0, 0, 1), (0, -1, 0)], -1).astype(float)
    front = z - 0.015
    poly = rect(0.34, 0.24, 0.045, segments=(6, 3, 1)[d])
    if d == 0:
        for sx in (-1, 1):
            poly = poly.difference(rounded([(sx * 0.085, -0.085), (sx * 0.14, -0.085), (sx * 0.14, -0.035)], 0.008, 2))
            poly = poly.difference(rounded([(sx * 0.085, 0.085), (sx * 0.14, 0.085), (sx * 0.14, 0.035)], 0.008, 2))
    bag.put(plate(poly, -0.015, 0.015, "black", (0.003, 0.003, 0)[d], lay, (x, y, front)))
    s = (48, 20, 8)[d]
    at = (x, y, front + 0.015)
    body = [(0.050, 0), (0.050, 0.012), (0.055, 0.014), (0.055, 0.074), (0.052, 0.078), (0.0455, 0.078)]
    bag.put(lathe(body, s, "black", at, (0, 0, 1), 30))
    if d == 2:
        for points, finish in (([(0.0455, 0.078), (0.037, 0.079)], "ceramic"), ([(0.037, 0.079), (0.0235, 0.03)], "matt"), ([(0.0235, 0.079), (0.017, 0.079)], "ceramic"), ([(0.017, 0.077), (0, 0.077)], "cast")):
            bag.put(lathe(points, s, finish, at, (0, 0, 1), 60))
        for sx in (-1, 1):
            for sy in (-1, 1):
                bag.put(tube([(x + sx * 0.118, y + sy * 0.078, front - 0.014), (x + sx * 0.152, y + sy * 0.036 - 0.01, 2.10)], 0.0095, 3, "black", False))
        return bag
    bag.put(lathe([(0.0455, 0.078), (0.0450, 0.0815), (0.0385, 0.0815), (0.0370, 0.079), (0.0370, 0.045)], s, "ceramic", at, (0, 0, 1), 30))
    bag.put(lathe([(0.0370, 0.045), (0.0370, 0.022), (0.0235, 0.022), (0.0235, 0.045)], s, "matt", at, (0, 0, 1), 30))
    bag.put(lathe([(0.0235, 0.045), (0.0235, 0.079), (0.0225, 0.0812), (0.0175, 0.0812), (0.0170, 0.0795)], s, "ceramic", at, (0, 0, 1), 30))
    bag.put(lathe([(0.0170, 0.0795), (0.0168, 0.077), (0.0090, 0.077), (0.0082, 0.079), (0.0050, 0.079), (0.0045, 0.074), (0, 0.074)], (24, 12)[d], "cast", at, (0, 0, 1), 30))
    # The cathode looks past the ring.
    c = np.array([x + 0.083, y + 0.052, front + 0.015])
    aim = unit((-0.30, -0.16, 1))
    bag.put(box((0.034, 0.034, 0.03), c + (0.004, 0.002, 0.015), "cast", 0.003))
    bag.put(lathe([(0.0115, 0), (0.0115, 0.028), (0.0125, 0.030), (0.0125, 0.052), (0.0110, 0.055), (0.0045, 0.055), (0.004, 0.045), (0, 0.045)], (18, 8)[d], "black", c + (0, 0, 0.026), aim, 35))
    # Struts back to the body.
    for sx in (-1, 1):
        for sy in (-1, 1):
            a = np.array([x + sx * 0.118, y + sy * 0.078, front - 0.014])
            b = np.array([x + sx * 0.152, y + sy * 0.036 - 0.01, 2.235])
            bag.put(tube([a, b], 0.0085, (12, 6)[d], "black", False))
            way = unit(b - a)
            for q, w in ((a, way), (b, -way)):
                bag.put(lathe([(0.0135, -0.004), (0.0135, 0.016), (0.0095, 0.024)], (12, 6)[d], "cast", q, w, 30))
            if d == 0:
                bag.put(screw((a[0], a[1], front + 0.015), (0, 0, 1), 0.0055))
    if d == 0:
        for k in range(8):
            q = k * TAU / 8 + 0.2
            bag.put(screw((x + 0.0605 * np.cos(q), y + 0.0605 * np.sin(q), front + 0.015), (0, 0, 1), 0.0036))
        bag.put(lathe([(0.068, 0), (0.068, 0.004), (0.054, 0.004)], 36, "cast", at, (0, 0, 1), 30))
    # Gas lines and cables.
    for k, (dx, dy, r, fin) in enumerate(((-0.03, 0.03, 0.0032, "steel"), (-0.045, 0.02, 0.0032, "steel"), (0.035, 0.035, 0.0052, "rubber"), (0.05, 0.02, 0.0046, "wire"), (0.02, 0.045, 0.0046, "rubber"))):
        if d and k % 2:
            continue
        p = [(x + dx, y + dy, front - 0.014), (x + dx * 1.1, y + dy + 0.004, front - 0.08), (x + dx * 1.9, y + dy + 0.025, 2.46), (x + dx * 2.4, y + 0.085, 2.30), (x + dx * 2.6, y + 0.02, 2.10)]
        bag.put(tube(curve(p, (7, 2)[d]), r, (7, 4)[d], fin, False))
    return bag


def edge_equipment(s, d):
    """What both short edges have: the tubes that join the stack, their beam, two reaction wheels."""
    bag = Bag()
    p, w = LAYOUT["posts"], LAYOUT["wheels"]
    z, r, tall = s * p["z"], p["radius"], p["height"]
    sides = (32, 14, 8)[d]
    for sx in (-1, 1):
        at = (sx * p["x"], 0, z)
        tubes = [(r * 0.72, -0.004), (r, -0.004), (r, tall - 0.012), (r * 0.94, tall), (r * 0.72, tall), (r * 0.72, tall - 0.05)]
        bag.put(lathe(tubes if d < 2 else [(r, 0), (r, tall), (0, tall)], sides, "black", at, sharp=30))
        if d < 2:
            bag.put(lathe([(r * 0.72, tall - 0.05), (0, tall - 0.05)], sides, "matt", at))
            bag.put(lathe([(r * 0.70, 0.02), (r * 0.70, -0.010), (r * 1.01, -0.010), (r * 1.01, 0.012)], sides, "alu", at, sharp=30))
            bag.put(lathe([(0, 0.018), (r * 0.71, 0.018)], sides, "matt", at))
            bag.put(lathe([(r * 1.14, 0.045), (r * 1.14, 0.060), (r, 0.062)], sides, "cast", at))
            bag.put(lathe([(r, 0.128), (r * 1.14, 0.130), (r * 1.14, 0.145), (r, 0.147)], sides, "cast", at))
    # The beam: a box section with round pockets in its front.
    wide = 2 * p["x"] - 2 * r
    bag.put(box((wide + 0.02, 0.070, 0.11), (0, 0.095, z), "black", (0.005, 0.005, 0)[d]))
    for sx in (-1, 1):
        bag.put(box((0.10, 0.050, 0.16), (sx * 0.30, 0.066, s * (HL + 0.04)), "cast", (0.004, 0.004, 0)[d]))
    if d < 2:
        for x in np.linspace(-wide / 2 + 0.06, wide / 2 - 0.06, 7):
            if abs(x) > 0.1 or s < 0:
                bag.put(lathe([(0.023, 0.0005), (0.019, 0.0025), (0.0175, 0.0025), (0.0165, 0.0007), (0, 0.0007)], (14, 8)[d], "black", (x, 0.095, z + s * 0.055), (0, 0, s), 40, tone=0.7))
    if d == 0:
        pts = [(x, 0.130, z + k * 0.042) for x in np.linspace(-wide / 2 + 0.03, wide / 2 - 0.03, 13) for k in (-1, 1) if abs(x) > 0.1]
        bag.put(rivets(pts, UP, 0.0046, "dark-steel"))
    # Wheels: covers with six ribs, leaning outwards.
    R = w["radius"]
    for sx in (-1, 1):
        at = np.array([sx * w["at"][0], w["at"][1], s * w["at"][2]])
        lean = turn((1, 0, 0), s * w["tilt"]) @ turn((0, 0, 1), -sx * 12)
        t = [(0, 0.052), (0.030, 0.052), (0.034, 0.049), (0.10, 0.046), (R - 0.028, 0.034), (R - 0.012, 0.022), (R - 0.009, 0.004), (R, 0.003), (R, -0.005), (R - 0.009, -0.006), (R - 0.016, -0.030), (R - 0.05, -0.046), (0, -0.048)]
        one = lathe(t, (48, 20, 10)[d], "cast", sharp=28)
        if d < 2:
            for k in range(6):
                a = k * TAU / 6 + 0.26
                c, sn = np.cos(a), np.sin(a)
                one.put(beam((0.036 * c, 0.0505, 0.036 * sn), (0.145 * c, 0.0415, 0.145 * sn), 0.011, 0.012, "cast", 0.002, tone=1.06))
            if d == 0:
                g = np.arange(12) * TAU / 12 + 0.26
                one.put(rivets(np.stack([0.170 * np.cos(g), 0 * g + 0.003, 0.170 * np.sin(g)], -1), UP, 0.0038))
            one.put(lathe([(0.018, 0.052), (0.018, 0.056), (0.012, 0.058), (0, 0.058)], (16, 8)[d], "dark-steel"))
            one.put(plug((0.05, -0.02, -s * 0.165), (0, 0, -s), d, 0.009))
        else:
            for k in range(6):
                a = k * TAU / 6 + 0.26
                c, sn = np.cos(a), np.sin(a)
                one.put(strip((0.03 * c, 0.058, 0.03 * sn), (0.145 * c, 0.051, 0.145 * sn), 0.013, UP, "cast", 1.5))
        bag.put(one, at, lean)
        if d < 2:
            foot = at + lean @ np.array([0, -0.045, 0])
            for dx in (-0.06, 0.06):
                bag.put(beam(foot + (dx, 0, 0), (foot[0] + dx, 0.115, z + s * 0.03), 0.03, 0.012, "cast", 0.002, (1, 0, 0)))
            bag.put(tube(curve([at + lean @ np.array([0.05, -0.02, -s * 0.19]), (at[0] + 0.05, 0.17, z + s * 0.02), (at[0] * 0.8, 0.138, z - s * 0.03), (np.sign(at[0]) * 0.2, 0.11, s * 2.02)], (6, 2)[d]), 0.005, (6, 4)[d], "rubber", False))
    return bag


def trackers(d):
    """Two star trackers: short flared tubes that look past the edge, away from the Earth."""
    bag = Bag()
    for k, at in enumerate(LAYOUT["trackers"]["at"]):
        s = -1 if at[0] < 0 else 1
        way = unit((s * 0.45, 0.78, 0.5))
        base = np.array(at) - way * 0.07
        tube_ = [(0.034, -0.03), (0.034, 0.045), (0.041, 0.05), (0.0545, 0.145), (0.055, 0.15), (0.0525, 0.15), (0.0385, 0.06)]
        bag.put(lathe(tube_, (28, 12, 6)[d], "black", base, way, 35))
        if d == 2:
            continue
        for q in (0.06, 0.085, 0.11):  # rings inside that swallow stray light
            r = 0.0385 + (q - 0.06) / 0.09 * 0.014
            bag.put(lathe([(r, q), (r - 0.006, q + 0.001), (r - 0.006, q - 0.001), (r, q - 0.001)], (24, 10)[d], "matt", base, way, 35))
        bag.put(lathe([(0.0385, 0.06), (0.021, 0.052)], (24, 10)[d], "matt", base, way))
        bag.put(lathe([(0.021, 0.052), (0.012, 0.056), (0, 0.0575)], (16, 8)[d], "gloss", base, way, 60))
        bag.put(box((0.075, 0.07, 0.075), base - way * 0.045, "cast", 0.004, facing(way)))
        low = np.array([at[0] - s * 0.02, 0.10, HL - 0.02])
        bag.put(beam(base - way * 0.05, low + (0, 0.012, 0), 0.06, 0.012, "cast", 0.002, (1, 0, 0)))
        bag.put(box((0.09, 0.010, 0.08), low + (0, 0.006, -0.01), "cast", 0.002))
        if d == 0:
            bag.put(lathe([(0.040, 0.0), (0.040, 0.005), (0.034, 0.005)], 24, "steel", base + way * 0.004, way))
            for dx in (-0.032, 0.032):
                bag.put(screw(low + (dx, 0.011, -0.035), UP, 0.004))
    return bag


def wing_drives(d):
    """Posts from which the wings start, with the drive that turns them towards the Sun."""
    bag = Bag()
    w = LAYOUT["wing"]
    for s in (-1, 1):
        x = s * w["root"]
        bag.put(box((0.060, 0.50, 0.14), (x - s * 0.012, 0.30, 0), "cast", (0.006, 0.006, 0)[d], tone=0.92))
        if d == 2:
            continue
        # Ribs to both sides, and the foot on the rail of the body.
        rib = rounded([(0.05, 0.055), (0.20, 0.055), (0.085, 0.36), (0.05, 0.36)], 0.008, 2)
        if d == 0:
            rib = rib.difference(rounded([(0.075, 0.085), (0.145, 0.085), (0.085, 0.24)], 0.008, 2))
        for q in (-1, 1):
            m = np.stack([(0, 0, q), (s, 0, 0), (0, 1, 0)], -1).astype(float)
            bag.put(plate(rib, -0.006, 0.006, "cast", 0.0015, m, (x - s * 0.006, 0, 0), tone=0.92))
        bag.put(box((0.012, 0.085, 0.42), (s * (HW + 0.006), 0.05, 0), "cast", 0.003, tone=0.92))
        # The drive itself: a drum along the axis with its scale, and the cables that leave it.
        at = (x - s * 0.05, w["axis"], 0)
        drum = [(0, -0.055), (0.044, -0.055), (0.050, -0.048), (0.050, 0.040), (0.066, 0.044), (0.066, 0.066), (0.058, 0.070), (0.046, 0.070), (0.046, 0.085), (0, 0.085)]
        bag.put(lathe(drum, (36, 14)[d], "cast", at, (s, 0, 0), 30))
        bag.put(box((0.075, 0.05, 0.12), (x - s * 0.03, w["axis"] - 0.05, 0), "cast", 0.005, tone=0.92))
        if d == 0:
            a = np.arange(8) * TAU / 8
            bag.put(rivets(np.stack([0 * a + at[0] + s * 0.07, at[1] + 0.052 * np.cos(a), 0.052 * np.sin(a)], -1), (s, 0, 0), 0.0038))
            foot = [(s * (HW + 0.012), q, z) for q in (0.025, 0.078) for z in (-0.19, -0.14, 0.14, 0.19)]
            bag.put(rivets(foot, (s, 0, 0), 0.005, "steel"))
        for k, z in enumerate((-0.028, 0.0, 0.028)):
            if d and k != 1:
                continue
            p = [(x - s * 0.105, w["axis"] + 0.0, z * 0.6), (x - s * 0.15, w["axis"] - 0.06, z), (x - s * 0.075, 0.40, z * 1.2), (x - s * 0.058, 0.22, z * 1.3), (x - s * 0.085, 0.115, z * 1.5), (x - s * 0.16, 0.108, z * 2 + 0.02 * s)]
            bag.put(tube(curve(p, (4, 2)[d]), (0.0052, 0.009)[d], (6, 4)[d], ("rubber", "rubber", "wire")[k], False))
    return bag


def terminal_bracket(p, d):
    """Two arms that reach over the edge and hold the terminal from above, with its foot plate."""
    (x, y, z), s = p["at"], np.sign(p["at"][2])
    bag = Bag()
    top = y + 0.17
    # Foot plate: part a of the drawing, with its four feet.
    poly = rect(0.24, 0.20, 0.016, segments=(4, 2, 1)[d])
    if d < 2:
        for sx in (-1, 1):
            for sz in (-1, 1):
                poly = poly.union(disc(sx * 0.135, sz * 0.095, 0.015, 3)).union(rect(0.03, 0.026, 0, (sx * 0.122, sz * 0.092)))
        poly = rounded(poly, 0.004, 2).difference(disc(0, 0, 0.034, (8, 4)[d]))
    bag.put(plate(poly, -0.02, 0.0, "cast", (0.0022, 0.002, 0)[d], at=(x, top, z)))
    if d == 2:
        return bag.put(box((0.16, 0.03, 0.36), (x, top - 0.005, z - s * 0.15), "black", 0))
    for sx in (-1, 1):
        rib = rounded([(0.10, 0.0), (0.10, 0.036), (-0.14, 0.036), (-0.235, -0.052), (-0.235, -0.118), (-0.175, -0.118), (-0.12, -0.028)], 0.008, 3)
        if d == 0:
            rib = rib.difference(rounded([(-0.205, -0.06), (-0.165, -0.062), (-0.125, 0.0), (-0.148, 0.015)], 0.006, 2)).difference(rounded([(-0.095, 0.006), (0.07, 0.008), (0.07, 0.026), (-0.095, 0.026)], 0.006, 2))
        m = np.stack([(0, 0, s), (sx, 0, 0), (0, 1, 0)], -1).astype(float)
        bag.put(plate(rib, -0.005, 0.005, "black", 0.0015, m, (x + sx * 0.088, top, z)))
        bag.put(box((0.034, 0.010, 0.075), (x + sx * 0.10, H + 0.004, z - s * 0.205), "black", 0.002))
        if d == 0:
            for dz in (-0.02, 0.02):
                bag.put(screw((x + sx * 0.106, H + 0.009, z - s * (0.205 + dz)), UP, 0.0045))
            for sz in (-1, 1):
                bag.put(screw((x + sx * 0.135, top, z + sz * 0.095), UP, 0.0055))
    bag.put(box((0.168, 0.006, 0.16), (x, top + 0.033, z + s * 0.01), "black", 0.002))
    bag.put(box((0.168, 0.05, 0.006), (x, top - 0.06, z - s * 0.212), "black", 0.002))
    # Cables that come along from the deck and go down into the hollow drum.
    for k in range((4, 2)[d]):
        dx = (k - 1.5) * 0.013
        p_ = [(x + dx, H + 0.006, z - s * 0.30), (x + dx, H + 0.03, z - s * 0.225), (x + dx, top - 0.014, z - s * 0.13), (x + dx * 0.8, top + 0.018, z - s * 0.06), (x + dx * 0.5, top + 0.012, z - s * 0.012), (x + dx * 0.4, top - 0.03, z)]
        bag.put(tube(curve(p_, (4, 2)[d]), (0.0034, 0.005)[d], (5, 4)[d], ("rubber", "fibre", "wire", "rubber")[k], False))
    return bag


def body(d):
    global KEEN
    KEEN = 0.0035 if d == 1 else 0.0
    bag = Bag(chassis(d), earth_side(d), cylinder(d), deck(d), outer_plates(d), thruster(d), trackers(d), wing_drives(d))
    for s in (-1, 1):
        bag.put(edge_equipment(s, d))
    for k in range(3):
        bag.put(dish_group(k, d))
    for p in LAYOUT["terminals"]["places"]:
        bag.put(terminal_bracket(p, d))
    KEEN = 0.0
    return bag


# ── The wing on +x, around the axis it turns about ─────────────────────────────
def wing(d):
    w = LAYOUT["wing"]
    bag = Bag()
    half, sheet_y, lat = w["width"] / 2, w["sheet"], w["lattice"]
    n = w["panels"]
    step = (w["to"] - w["from"]) / n
    root = w["root"] + 0.05

    # The lattice: two chains of bars that cross. Their holes are what one sees through.
    def bar(p, q, y, seen=False):
        p, q = np.array([p[0], y, p[1]]), np.array([q[0], y, q[1]])
        long, way = np.linalg.norm(q - p), unit(q - p)
        m = np.stack([way, UP, np.cross(way, UP)], -1)
        if d == 2:
            for s in (-1, 1):
                bag.put(strip(p + (0, 0.008 * s, 0), q + (0, 0.008 * s, 0), 0.046, (0, s, 0), "cast"))
            return
        if d == 1 and not seen:
            bag.put(box((long, 0.016, 0.046), (p + q) / 2, "cast", 0, m, 0.9))
            return
        poly = rect(long + 0.04, 0.05, 0.022, (0, 0), 4)
        many = max(1, round((long - 0.16) / 0.105))
        for k in range(many):
            c = -long / 2 + 0.08 + (k + 0.5) * (long - 0.16) / many
            f = 1 if k % 2 else -1
            poly = poly.difference(shapely.Polygon([(c - 0.043, -f * 0.0145), (c + 0.043, -f * 0.0145), (c, f * 0.0155)]))
        bag.put(plate(poly, -0.008, 0.008, "cast", (0.0012, 0)[d], m, (p + q) / 2))

    knees = w["knees"]
    for s in (-1, 1):
        y = -0.03 + s * 0.011
        points = [(root, s * 0.045), (knees[0], s * lat)]
        for k in range(1, len(knees)):
            points.append((knees[k], s * lat * (-1 if k % 2 else 1)))
        points.append((w["to"] - 0.2, -s * 0.10 * (-1 if (len(knees) - 1) % 2 else 1)))
        for k, (p, q) in enumerate(zip(points, points[1:])):
            bar(p, q, y, k < 2)
    if d < 2:
        pin = lambda x, z, r=0.019: bag.put(lathe([(0, -0.024), (r, -0.024), (r, 0.024), (r * 0.6, 0.027), (0, 0.027)], 16, "alu", (x, -0.03, z), sharp=40) if d == 0 else box((1.7 * r, 0.05, 1.7 * r), (x, -0.03, z), "alu", 0))  # noqa: E731
        for k, x in enumerate(knees):
            for s in (-1, 1):
                pin(x, s * lat)
            if k:
                pin((x + knees[k - 1]) / 2, 0)
        # Root: the fork that the drive turns.
        bag.put(box((0.10, 0.075, 0.16), (root + 0.005, -0.028, 0), "cast", 0.005))
        bag.put(lathe([(0.036, -0.06), (0.036, 0.0), (0, 0.0)], (20, 10)[d], "dark-steel", (root - 0.005, 0, 0), (1, 0, 0)))
    bag.put(tube([(w["root"], 0, 0), (root + 0.03, 0, 0)], 0.034, (16, 8, 5)[d], "cast"))

    # The sheet hangs a little between the points that hold it.
    held = np.array([x for x in knees if x > w["from"]] + [w["from"], w["to"]])

    def droop(p):
        near = np.abs(p[..., 0][..., None] - held).min(-1)
        out = (np.abs(p[..., 2]) / half) ** 2
        fold = np.abs(((p[..., 0] - w["from"]) / step) % 2 - 1) * 0.0055
        return -0.011 * np.minimum(near / 0.8, 1.4) ** 2 * (0.35 + 0.65 * out) - 0.014 * out + fold

    flat = lambda p: 0.0 * p[..., 0]  # noqa: E731
    hang = droop if d < 2 else flat
    at = lambda x, z, dy=0.0: np.array([x, sheet_y + dy + float(hang(np.array([x, 0.0, z]))), z])  # noqa: E731
    rng = np.random.default_rng(5)
    m, gap = 0.02, 0.05
    tall = half - gap - 0.05
    cut = ((3, 2), (2, 1), (1, 1))[d]
    for k in range(n):
        x0 = w["from"] + k * step
        tone = 1 + rng.uniform(-0.05, 0.05)
        for s in (-1, 1):
            z0 = gap if s > 0 else -half + 0.05
            # Cells on +y, looking along -z as up so that the pattern stands upright.
            # From far away a few millimetres are too little to tell what lies in front.
            bag.put(tiled((x0 + m, sheet_y + (0.0042 if d < 2 else 0.03), z0 + tall), (1, 0, 0), (0, 0, -1), step - 2 * m, tall, "cells", counts=(1, 3) if d < 2 else (1, 1), parts=cut, tone=tone * rng.uniform(0.96, 1.04), shape=hang))
            # The rear has the corners of the front, or the two would cut through each other where they hang.
            us = [0.0, *(m + (step - 2 * m) * q / cut[0] for q in range(cut[0] + 1)), step] if d < 2 else [0.0, step]
            vs = [0.0, *(z0 + tall * q / (3 * cut[1]) for q in range(3 * cut[1] + 1)), half] if s > 0 else [-half, *(z0 + tall * q / (3 * cut[1]) for q in range(3 * cut[1] + 1)), 0.0]
            u, v = np.meshgrid(us, vs if d < 2 else [min(0, s * half), max(0, s * half)], indexing="ij")
            rear = np.stack([x0 + u, 0 * u + sheet_y - 0.0036, v], -1)
            lift = hang(rear)[..., None]
            e = 0.01
            slope_x = (hang(rear + (e, 0, 0)) - hang(rear - (e, 0, 0))) / 2 / e
            slope_z = (hang(rear + (0, 0, e)) - hang(rear - (0, 0, e))) / 2 / e
            bag.add(rear + lift * (0, 1, 0), np.stack([slope_x, 0 * u - 1, slope_z], -1), quads(*u.shape), uv=field_uv("back", u / step, (v - min(vs)) / half), tone=rng.uniform(0.97, 1.03), grain=0.0)
        if d == 2:
            if k == 0:
                long = w["to"] - w["from"]
                bag.put(tiled((w["from"], sheet_y + 0.001, half), (1, 0, 0), (0, 0, -1), long, 2 * half, "bench", counts=(1, 1)))
                bag.parts[-1] = (*bag.parts[-1][:2], np.broadcast_to(swatch("cast"), (len(bag.parts[-1][0]), 2)), bag.parts[-1][3] * (1, 0.42, 1), *bag.parts[-1][4:])
                bag.put(strip((w["from"], sheet_y + 0.05, 0), (w["to"], sheet_y + 0.05, 0), 0.03, UP, "tape", tone=0.8))
            continue
        # Dark margins around the cells, on the sheet itself.
        zs = np.linspace(-half, half, (13, 5)[d])
        for xa, xb in ((x0, x0 + m), (x0 + step - m, x0 + step)):
            v = np.array([[at(xa, z, 0.0041), at(xb, z, 0.0041)] for z in zs])
            bag.add(v, UP, quads(len(zs), 2), "cast", tone=0.5)
        xs = np.linspace(x0 + m, x0 + step - m, (3, 2)[d])
        for za, zb in ((-gap, gap), (-half, -half + 0.05), (half - 0.05, half)):
            v = np.array([[at(x, za, 0.0041), at(x, zb, 0.0041)] for x in xs])
            bag.add(v, UP, quads(len(xs), 2), "matt", tone=1.2)
        # Rolled edge along both long sides.
        for s in (-1, 1):
            bag.put(tube([at(x, s * half) for x in np.linspace(x0, x0 + step, (3, 2)[d])], 0.005, (6, 4)[d], "cast", False))
        # The strip in the middle that collects the current.
        v = [[at(x, -0.014, 0.0052), at(x, 0.014, 0.0052)] for x in np.linspace(x0, x0 + step, (3, 2)[d])]
        bag.add(v, UP, quads((3, 2)[d], 2), "tape", tone=0.8)
        # Batten and hinges at the fold.
        zs = np.linspace(-half + 0.02, half - 0.02, (9, 3)[d])
        bag.put(tube([at(x0 + 0.002, z, -0.010) for z in zs], 0.0068, (6, 4)[d], "cast", True))
        if d == 0:
            for z in (-1.92, -1.2, -0.46, 0.46, 1.2, 1.92):
                c = at(x0, z, 0.006)
                bag.put(tube([c - (0, 0, 0.036), c + (0, 0, 0.036)], 0.0048, 6, "alu"))
                for s in (-1, 1):
                    bag.put(box((0.030, 0.0026, 0.026), c + (s * 0.016, -0.0008, s * 0.018), "alu", 0.0006, open_=("-y",)))
            for s in (-1, 1):  # from the strings to the strip in the middle
                for x in (0.2, 0.6):
                    bag.put(strip(at(x0 + x, s * 0.012, 0.0055), at(x0 + x, s * (gap + 0.004), 0.0055), 0.012, UP, "copper"))
    # Posts between the lattice and the sheet, and the tube at the outer end.
    if d < 2:
        for x in held[:-2]:
            for s in (-1, 1):
                p = at(x, s * lat, -0.006)
                bag.put(tube([(x, -0.01, s * lat), p], 0.0085, (8, 5)[d], "cast", False))
                bag.put(box((0.07, 0.006, 0.05), p, "cast", 0.0015))
        for x in (w["from"], w["to"]):
            zs = np.linspace(-half, half, (9, 3)[d])
            bag.put(tube([at(x, z, -0.006) for z in zs], 0.013, (10, 6)[d], "black"))
        end = np.array([w["to"] - 0.2, -0.02, 0])
        for s in (-1, 1):
            bag.put(tube([end + (0, 0, s * 0.10), at(w["to"], s * 0.35, -0.006)], 0.008, (8, 5)[d], "cast", False))
            bag.put(tube([(knees[0] + 1.575, -0.03, 0), at(w["from"], s * 0.37, -0.006)], 0.0075, (8, 5)[d], "cast", False))
    return bag


# ── The optical terminal. Each part in a frame of its own; the optical axis is z, away from the Earth y ──
T = LAYOUT["terminals"]


def as_glass(bag):
    """The same shape as a piece of glass, which the viewer draws apart."""
    out = Bag()
    out.parts = [(*p[:5], "glass") for p in bag.parts]
    return out


def spin(profile, sides, finish, sharp=35, arc=(0, 360), at=(0, 0, 0), tone=1.0, uv=None):
    """Turned about the optical axis. Angles count from x towards y."""
    m = np.stack([(1, 0, 0), (0, 0, 1), (0, 1, 0)], -1).astype(float)
    return lathe(profile, sides, finish, at, sharp=sharp, arc=arc, tone=tone, uv=uv, m=m)


def cover(d):
    """Black shell with an open front, and the lighter front wall that stands back in it."""
    cw, ch, cl = T["cover"]
    r, wall = 0.024, 0.0035
    x, y, z = cw / 2, ch / 2, cl / 2
    bag = Bag()
    if d == 2:
        bag.put(box((cw, ch, cl), (0, 0, 0), "black", 0.016))
        return bag.put(box((cw - 0.03, ch - 0.03, 0.004), (0, 0, z - 0.001), "grey", 0, open_=("-z",)))
    k = (7, 4)[d]
    # Skin: a band around the axis, in four sheets that meet along the corners.
    a = np.linspace(0, np.pi / 2, k)
    path, way = [], []
    for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        t = a + q * np.pi / 2
        path += list(np.stack([sx * (x - r) + r * np.cos(t), sy * (y - r) + r * np.sin(t)], -1))
        way += list(np.stack([np.cos(t), np.sin(t)], -1))
    path, way = np.array([*path, path[0]]), np.array([*way, way[0]])
    hole = 0.094
    zs = np.array([-z + 0.004, z - 0.0012])
    for off, sign in ((0.0, 1), (-wall, -1)):
        p, n = path + way * off, np.hstack([way * sign, np.zeros((len(way), 1))])
        for i in range(len(p) - 1):
            flat = np.linalg.norm(way[i] - way[i + 1]) < 1e-6
            if flat and way[i][1] > 0.9:  # the top has a round opening for the drum
                continue
            v = np.array([[(*p[j], q) for q in zs] for j in (i, i + 1)])
            bag.add(v, np.array([[n[j]] * 2 for j in (i, i + 1)]), quads(2, 2), "black")
    lift = np.stack([(1, 0, 0), (0, 1, 0), (0, 0, 1)], -1).astype(float)
    top = shapely.box(-x + r, zs[0], x - r, zs[1]).difference(disc(0, 0, hole, (14, 6)[d]))
    bag.put(plate(top, y - wall, y, "black", 0.0008, lift))
    # Front edge: rolled, a little lighter where it catches the light.
    n3 = np.hstack([way, np.zeros((len(way), 1))])
    fwd = np.array([0.0, 0.0, 1.0])
    hem = [(0.0, zs[1], n3), (-0.0010, z, n3 + fwd * 1.2), (-wall + 0.0010, z, -n3 + fwd * 1.2), (-wall, zs[1], -n3)]
    bag.add(np.stack([np.hstack([path + way * o, np.full((len(path), 1), q)]) for o, q, _ in hem]), np.stack([unit(m) for *_, m in hem]), quads(4, len(path)), "black", tone=1.25)
    # Rear wall with its seam, stiffening beads and screws.
    flat = np.stack([(1, 0, 0), (0, 0, 1), (0, -1, 0)], -1).astype(float)
    back = rect(cw - 0.001, ch - 0.001, r, segments=k)
    bag.put(plate(back, z - 0.0045, z, "black", 0.0016, np.stack([(1, 0, 0), (0, 0, -1), (0, 1, 0)], -1).astype(float)))
    for yy in (-0.035, 0.0, 0.035):
        bag.put(tube([(-x + 0.05, yy, -z), (x - 0.05, yy, -z)], 0.0038, (8, 4)[d], "black"))
    # Two raised bands around the shell, where its halves are joined.
    for zz, w in ((-0.052, 0.016),):
        band = [(0.0, zz - w / 2), (0.0016, zz - w / 2 + 0.001), (0.0016, zz + w / 2 - 0.001), (0.0, zz + w / 2)]
        for i in range(len(path) - 1):
            if np.linalg.norm(way[i] - way[i + 1]) < 1e-6 and way[i][1] > 0.9:
                for s in (-1, 1):
                    bag.put(box((x - r - hole * 0.83, 0.0018, w), (s * (x - r + hole * 0.83) / 2, y + 0.0006, zz), "black", 0.0007, open_=("-y",)))
                continue
            v = np.array([[(*(path[j] + way[j] * o), q) for o, q in band] for j in (i, i + 1)])
            nn = np.array([[unit((*(way[j]), k_)) for k_ in (-1.5, -0.1, 0.1, 1.5)] for j in (i, i + 1)])
            bag.add(v, nn, quads(2, 4), "black")
    if d == 0:
        heads = [(x, yy, zz) for yy in np.linspace(-0.052, 0.052, 4) for zz in (-0.052, z - 0.012, -z + 0.016)]
        bag.put(rivets(heads, (1, 0, 0), 0.0032, "dark-steel")).put(rivets(np.array(heads) * (-1, 1, 1), (-1, 0, 0), 0.0032, "dark-steel"))
        low = [(xx, -y, zz) for xx in np.linspace(-x + 0.035, x - 0.035, 7) for zz in (-0.052, z - 0.012, -z + 0.016)]
        bag.put(rivets(low, DOWN, 0.0032, "dark-steel"))
        bag.put(rivets([(p[0], y, p[2]) for p in low if abs(p[2]) > 0.06], UP, 0.0032, "dark-steel"))
        bag.put(rivets([(xx, yy, -z - 0.0002) for xx in np.linspace(-x + 0.02, x - 0.02, 8) for yy in (-y + 0.016, y - 0.016)], (0, 0, -1), 0.0032, "dark-steel"))
        ring = np.linspace(0, TAU, 13)[:-1]
        bag.put(rivets([((hole + 0.008) * np.cos(q), y, (hole + 0.008) * np.sin(q)) for q in ring], UP, 0.003, "dark-steel"))
        for s in (-1, 1):  # openings at the rear for cables
            bag.put(plug((s * 0.12, 0.052, -z - 0.0002), (0, 0, -1), d, 0.009, 0.016))
    # The front wall with the opening for the window and shallow pockets.
    wx = T["window"]["at"][0]
    front = np.stack([(1, 0, 0), (0, 0, 1), (0, 1, 0)], -1).astype(float)
    wall_ = rect(cw - 2 * wall - 0.004, ch - 2 * wall - 0.004, r - wall, segments=k)
    face = wall_.difference(disc(wx, 0, 0.0485, (14, 7)[d]))
    z1 = z - 0.014
    bag.put(plate(face, z1 - 0.004, z1, "grey", 0.001, front))
    frame = wall_.difference(wall_.buffer(-0.009)).union(disc(wx, 0, 0.066, 12)).union(rect(0.008, ch - 0.016, 0, (-0.013, 0))).union(rect(0.008, ch - 0.016, 0, (-0.092, 0))).union(rect(0.162, 0.007, 0, (-0.095, 0.0))).intersection(wall_)
    bag.put(plate(frame.difference(disc(wx, 0, 0.0575, (14, 7)[d])), z1 - 0.001, z1 + 0.005, "grey", 0.0014, front, caps=(False, True), tone=1.03))
    if d == 0:
        pts = [(sx * (x - 0.013), yy, z1 + 0.005) for sx in (-1, 1) for yy in (-0.05, 0, 0.05)] + [(xx, sy * (y - 0.0115), z1 + 0.005) for xx in (-0.14, -0.092, -0.05, -0.013, 0.03, 0.15) for sy in (-1, 1)]
        for p in pts:
            bag.put(screw(p, (0, 0, 1), 0.0028))
    return bag


def window(d):
    """Ring of the window; its origin is the middle of the glass."""
    r, R = T["window"]["clear"], T["window"]["ring"]
    s = (72, 32, 10)[d]
    if d == 2:
        return spin([(R, -0.01), (R, 0.012), (r, 0.012), (r, 0.0), (0, 0.0)], s, "grey").put(spin([(r, 0.0005), (0, 0.0005)], s, "gloss"))
    bag = Bag()
    body = [(0.0475, -0.032), (0.0475, -0.0125), (R, -0.0115), (R, 0.0075), (R - 0.0012, 0.0088), (0.0492, 0.0088), (0.0480, 0.0100), (0.0455, 0.0100), (0.0448, 0.0093), (0.0432, 0.0046), (r, 0.0038), (r, -0.0035)]
    bag.put(spin(body, s, "grey", 25))
    bag.put(spin([(r, -0.0035), (r + 0.0005, -0.030), (0.0445, -0.032), (0.0475, -0.032)], s, "matt", 25))
    # The ring that holds the glass, with two slots for the spanner.
    bag.put(spin([(0.0430, 0.0046), (0.0428, 0.0056), (0.0408, 0.0056), (0.0402, 0.0050), (r, 0.0036)], s, "cast", 25))
    if d == 0:
        for k in range(4):
            a = np.pi / 4 + k * np.pi / 2
            bag.put(screw((0.0515 * np.cos(a), 0.0515 * np.sin(a), 0.0088), (0, 0, 1), 0.0029))
        for k in range(2):
            a = 0.35 + k * np.pi
            bag.put(box((0.0036, 0.0018, 0.0006), (0.0419 * np.cos(a), 0.0419 * np.sin(a), 0.0057), "matt", 0, turn((0, 0, 1), np.degrees(a) + 90)))
        for k in range(3):  # grooves that are milled into the outer face
            pass
    return bag


def window_glass(d):
    r = T["window"]["clear"] + 0.0012
    s = (64, 28, 10)[d]
    return as_glass(spin([(0, 0.0032), (r - 0.0012, 0.0032), (r, 0.0022), (r, -0.0026), (r - 0.0012, -0.0036), (0, -0.0036)], s, "glass", 25))


def telescope(d):
    """Cut open on one side. The large mirror collects the light, the small one sends it back through
    the hole in the large one. Origin where the tilting axis crosses the optical axis."""
    t, m = T["telescope"], T["mirrors"]
    z0, z1, R, wall = t["back"], t["front"], t["radius"], 0.0026
    s = (60, 32, 12)[d]
    bag = Bag()
    arc = (70, 330)  # the part of the tube that is left
    cut0, cut1 = z0 + 0.030, z1 - 0.016
    if d == 2:
        return bag.put(spin([(R, z0), (R, z1), (R - 0.004, z1), (R - 0.004, z0 + 0.02), (0, z0 + 0.02)], s, "grey"))
    # Rings at both ends go all the way round, the wall between them only part of it.
    bag.put(spin([(R - wall, cut1), (R, cut1), (R, z1 - 0.007), (R + 0.0022, z1 - 0.006), (R + 0.0022, z1 - 0.001), (R + 0.0012, z1), (R - 0.0042, z1), (R - 0.0052, z1 - 0.001), (R - 0.0052, z1 - 0.006), (R - wall, z1 - 0.0075), (R - wall, cut1)], s, "grey", 25))
    bag.put(spin([(0.020, z0), (R + 0.0012, z0), (R + 0.0022, z0 + 0.001), (R + 0.0022, z0 + 0.008), (R, z0 + 0.009), (R, cut0), (R - wall, cut0), (R - wall, z0 + 0.009), (0.020, z0 + 0.009), (0.020, z0)], s, "grey", 25))
    bag.put(spin([(R, cut0), (R, cut1)], s, "grey", arc=arc))
    bag.put(spin([(R - wall, cut1), (R - wall, cut0)], s, "matt", arc=arc))
    for a in arc:  # both edges of the cut, in clean metal
        q = np.radians(a)
        c, sn = np.array([np.cos(q), np.sin(q), 0]), np.array([np.sin(q), -np.cos(q), 0]) * (1 if a == arc[0] else -1)
        v = np.array([[c * (R - wall) + (0, 0, cut0), c * (R - wall) + (0, 0, cut1)], [c * R + (0, 0, cut0), c * R + (0, 0, cut1)]])
        bag.add(v, sn, quads(2, 2), "bright")
    for z, w in ((cut0, -1), (cut1, 1)):
        q = np.radians(np.linspace(arc[1] - 360, arc[0], 20))
        ring = np.stack([np.cos(q), np.sin(q), 0 * q], -1)
        bag.add(np.stack([ring * (R - wall) + (0, 0, z), ring * R + (0, 0, z)]), (0, 0, -w), quads(2, 20), "bright")
    # Rings inside that swallow stray light.
    for z in np.linspace(cut0 + 0.034, cut1 - 0.012, (5, 3)[d]):
        bag.put(spin([(R - wall, z - 0.0005), (R - wall - 0.0042, z - 0.0002), (R - wall - 0.0042, z + 0.0002), (R - wall, z + 0.0005)], s, "matt", 25, arc))
    # The large mirror: curved, with a hole, on three supports.
    M, f = m["main"], 0.135
    zm = z0 + 0.033
    rr = np.linspace(0.0105, M, (12, 5)[d])
    bag.put(spin([(q, zm + q * q / 4 / f) for q in rr], s, "silver", 60))
    edge = zm + M * M / 4 / f
    bag.put(spin([(M, edge), (M + 0.0012, edge - 0.0010), (M + 0.0012, zm - 0.0105), (M, zm - 0.0115), (0.0105, zm - 0.0115), (0.0105, zm)], s, "frost", 25))
    for k in range(3):
        a = np.radians(30 + 120 * k)
        c = np.array([np.cos(a), np.sin(a), 0])
        bag.put(beam(c * (M + 0.0038) + (0, 0, z0 + 0.009), c * (M + 0.0038) + (0, 0, zm - 0.001), 0.010, 0.0022, "steel", 0.0006, c))
        bag.put(box((0.007, 0.006, 0.009), c * (M + 0.0016) + (0, 0, zm - 0.006), "alu", 0.0008, turn((0, 0, 1), 30 + 120 * k)))
    # A slender cone in the hole keeps light out that has not seen both mirrors.
    bag.put(spin([(0.0100, zm - 0.004), (0.0094, zm + 0.002), (0.0074, zm + 0.036), (0.0068, zm + 0.036), (0.0086, zm + 0.002), (0.0090, zm - 0.004)], (40, 16)[d], "black", 25))
    # The small mirror on four thin vanes.
    zs, S = z1 - 0.030, m["small"]
    bag.put(spin([(0, zs - 0.0006), (S * 0.5, zs - 0.0002), (S - 0.0008, zs + 0.0006)], (36, 16)[d], "silver", 60))
    bag.put(spin([(S - 0.0008, zs + 0.0006), (S + 0.0006, zs + 0.0006), (S + 0.0012, zs + 0.0014), (S + 0.0012, zs + 0.0125), (S - 0.0005, zs + 0.0142), (0.0042, zs + 0.0142), (0.0036, zs + 0.0165), (0, zs + 0.0165)], (36, 16)[d], "cast", 25))
    for k in range(4):
        a = np.radians(45 + 90 * k)
        c = np.array([np.cos(a), np.sin(a), 0])
        bag.put(beam(c * S + (0, 0, zs + 0.008), c * (R - 0.002) + (0, 0, z1 - 0.0085), 0.0012, 0.0105, "cast", 0.0003, (0, 0, 1)))
    # Trunnions on the tilting axis.
    for sx in (-1, 1):
        bag.put(box((0.010, 0.040, 0.040), (sx * (R - 0.001), 0, 0), "grey", 0.002))
        bag.put(lathe([(0.0135, 0.0), (0.0135, 0.006), (0.0115, 0.007), (0.0115, 0.011), (0, 0.011)], (28, 12)[d], "steel", (sx * (R + 0.003), 0, 0), (sx, 0, 0), 30))
    if d == 0:
        for z in (z0 + 0.0045, z1 - 0.0035):
            for k in range(8):
                a = np.radians(22.5 + 45 * k)
                c = np.array([np.cos(a), np.sin(a), 0])
                bag.put(screw(c * (R + 0.0022) + (0, 0, z), c, 0.0017))
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    bag.put(screw((sx * (R + 0.004), sy * 0.0155, sz * 0.0155), (sx, 0, 0), 0.0016))
    # The lens that makes a thin straight beam of the light, in its short barrel behind the plate.
    bag.put(spin([(0.020, z0), (0.0165, z0 - 0.001), (0.0165, z0 - 0.014), (0.0155, z0 - 0.015), (0.0125, z0 - 0.015), (0.0120, z0 - 0.014), (0.0120, z0 + 0.006)], (40, 16)[d], "cast", 25))
    return bag


def telescope_glass(d):
    z0 = T["telescope"]["back"]
    q = np.linspace(0, 1, (6, 3, 2)[d])
    bulge = [(0.0121 * k, z0 - 0.0105 - 0.0022 * (1 - k * k)) for k in q]
    return as_glass(spin([*bulge, *[(0.0121 * k, z0 - 0.0055 + 0.0012 * (1 - k * k)) for k in q[::-1]]], (32, 16, 8)[d], "glass", 25))


def ring_uv(radius, y0, y1, times):
    """Lays the fine scale around a ring."""

    def place(v):
        a = np.linspace(0, times, v.shape[1])
        a = np.broadcast_to(a, v.shape[:2])
        return field_uv("marks", a - np.floor(a) * 0, np.broadcast_to(((v[..., 1] - y0) / (y1 - y0)), v.shape[:2]))

    return place


def scale(radius, width, sides, times=6):
    """A ring with a fine scale: the sensor of an axis reads its angle there."""
    bag = Bag()
    per = max(3, sides // times)
    for k in range(times):
        a = np.linspace(k, k + 1, per + 1) / times * TAU
        ring = np.stack([np.cos(a), 0 * a, np.sin(a)], -1)
        v = np.stack([ring * radius, ring * radius + (0, width, 0)])
        t = np.linspace(0, 1, per + 1)
        bag.add(v, np.stack([ring, ring]), quads(2, per + 1), uv=np.stack([field_uv("marks", t, 0 * t), field_uv("marks", t, 0 * t + 1)]))
    return bag


def fork(d):
    """The part that tilts the telescope: two arms, a motor on one side, a scale on the other.
    Origin on the tilting axis; y points to the drum."""
    bag = Bag()
    if d == 2:
        for sx in (-1, 1):
            bag.put(box((0.012, 0.11, 0.07), (sx * 0.068, 0.02, 0), "cast", 0))
        return bag.put(box((0.15, 0.012, 0.11), (0, 0.072, 0), "cast", 0))
    s = (48, 22)[d]
    # Bridge with its large round opening.
    bridge = rect(0.150, 0.112, 0.018, segments=(6, 3)[d]).difference(disc(0, 0, 0.0265, (12, 6)[d]))
    bag.put(plate(bridge, 0.066, 0.078, "cast", 0.0015))
    bag.put(lathe([(0.0265, 0.066), (0.0275, 0.0648), (0.0325, 0.0648), (0.0335, 0.066)], s, "cast", sharp=20, tone=1.1))
    arm = shapely.union_all([disc(0, 0, 0.032, 12), shapely.Polygon([(-0.027, -0.015), (0.027, -0.015), (0.047, 0.070), (-0.047, 0.070)])])
    arm = rounded(arm, 0.004, 3)
    if d == 0:
        arm = arm.difference(rounded([(-0.029, 0.061), (0.029, 0.061), (0.022, 0.040), (-0.022, 0.040)], 0.005, 3))
    arm = arm.difference(disc(0, 0, 0.0145, 10))
    for sx in (-1, 1):
        m = np.stack([(0, 0, sx), (sx, 0, 0), (0, 1, 0)], -1).astype(float)
        bag.put(plate(arm, 0.0600, 0.0720, "cast", 0.0014, m))
        bag.put(lathe([(0.0145, 0.0595), (0.0190, 0.0595), (0.0200, 0.0600)], s, "steel", axis=(sx, 0, 0), sharp=20))
        if d == 0:
            for sz in (-1, 1):
                bag.put(screw((sx * 0.066, 0.0665 - 0.0005, sz * 0.040), DOWN, 0.0026))
    # Motor: coils in a ring, seen from its open end.
    out = (-1, 0, 0)
    bag.put(lathe([(0.030, 0.072), (0.036, 0.073), (0.036, 0.101), (0.0345, 0.1025), (0.0320, 0.1025), (0.0320, 0.094)], s, "cast", axis=out, sharp=25, tone=1.1))
    bag.put(lathe([(0.0320, 0.094), (0.0165, 0.094)], s, "matt", axis=out))
    coils = (18, 12)[d]
    for k in range(coils):
        a = k * TAU / coils
        c = np.array([0, np.cos(a), np.sin(a)])
        bag.put(box((0.007, 0.0105, 0.0066), c * 0.0255 + (-0.0965, 0, 0), "copper", 0.0018, np.stack([(1, 0, 0), c, np.cross((1, 0, 0), c)], -1), 0.8 + 0.2 * (k % 2), open_=("+x",)))
    bag.put(lathe([(0.0165, 0.094), (0.0165, 0.1025), (0.0150, 0.1035), (0.0090, 0.1035), (0.0085, 0.1015), (0, 0.1015)], s, "steel", axis=out, sharp=25))
    bag.put(plug((-0.087, 0.0355, 0.0), UP, d, 0.0055, 0.012))
    # Scale of the tilting axis on the other side.
    side = (1, 0, 0)
    bag.put(lathe([(0.034, 0.072), (0.034, 0.0745), (0.030, 0.0745)], s, "cast", axis=side, sharp=25))
    bag.put(Bag().put(scale(0.0305, 0.0055, s, 4), (0.0745, 0, 0), facing(side)))
    bag.put(lathe([(0.0305, 0.0800), (0.0295, 0.0808), (0.0130, 0.0808), (0.0125, 0.0820), (0, 0.0820)], s, "steel", axis=side, sharp=25))
    bag.put(box((0.0095, 0.012, 0.016), (0.0775, 0.0385, 0), "black", 0.0012))
    if d == 0:
        bag.put(box((0.0012, 0.0066, 0.010), (0.0828, 0.0385, 0), "board", 0) if False else box((0.0014, 0.0070, 0.011), (0.0828, 0.0385, 0), "plug", 0.0004))
        for k in range(6):
            a = k * TAU / 6 + 0.3
            bag.put(screw((0.0808, 0.0212 * np.cos(a), 0.0212 * np.sin(a)), side, 0.0017))
    return bag


def drum(d):
    """The hollow drum that turns the head sideways. Its axis is y, its open side looks down.
    Outer form as measured, the parts in it as a teaching model."""
    bag = Bag()
    if d == 2:
        bag.put(lathe([(0.09, 0), (0.09, 0.035), (0.045, 0.035), (0.045, 0.07), (0, 0.07)], 10, "black"))
        return bag
    s = (60, 30)[d]
    shell = [(0.0825, 0.004), (0.0825, 0.0), (0.0888, 0.0), (0.0900, 0.0012), (0.0900, 0.0120), (0.0890, 0.0126), (0.0890, 0.0136), (0.0900, 0.0142), (0.0900, 0.0335), (0.0885, 0.0350), (0.0520, 0.0350)]
    bag.put(lathe(shell, s, "black", sharp=25))
    bag.put(lathe([(0.0825, 0.022), (0.0825, 0.004)], s, "cast"))
    # Coils of the motor, in a ring.
    coils = (36, 20)[d]
    bag.put(lathe([(0.0825, 0.016), (0.0560, 0.016)], s, "matt"))
    for k in range(coils):
        a = k * TAU / coils
        c = np.array([np.cos(a), 0, np.sin(a)])
        bag.put(box((0.0175, 0.010, 0.0088 if d == 0 else 0.014), c * 0.0715 + (0, 0.0105, 0), "copper", 0.0022, np.stack([c, UP, np.cross(c, UP)], -1), 0.78 + 0.22 * (k % 2), open_=("+y",)))
    # Bearing: two rings with the balls between them.
    bag.put(lathe([(0.0590, 0.016), (0.0590, 0.0015), (0.0584, 0.0008), (0.0545, 0.0008), (0.0540, 0.0014), (0.0540, 0.007)], s, "steel", sharp=25))
    bag.put(lathe([(0.0455, 0.007), (0.0455, 0.0014), (0.0450, 0.0008), (0.0405, 0.0008), (0.0400, 0.0014), (0.0400, 0.012)], s, "steel", sharp=25))
    bag.put(lathe([(0.0540, 0.0065), (0.0455, 0.0065)], s, "matt"))
    if d == 0:
        ball = [(0.0036 * np.cos(q), 0.0036 * np.sin(q)) for q in np.linspace(-np.pi / 2, 0.3, 5)]
        for k in range(32):
            a = k * TAU / 32
            bag.put(lathe(ball, 8, "silver", (0.04975 * np.cos(a), 0.0052, 0.04975 * np.sin(a)), sharp=80))
    # Hollow middle, through which the light passes.
    bag.put(lathe([(0.0400, 0.010), (0.0275, 0.010), (0.0268, 0.0092), (0.0262, 0.010), (0.0262, 0.0700)], s, "matt", sharp=25))
    # Upper drum: it stays with the foot, and carries the scale.
    bag.put(lathe([(0.0510, 0.0350), (0.0510, 0.0372), (0.0470, 0.0372)], s, "steel", sharp=25))
    bag.put(Bag().put(scale(0.0472, 0.0075, s, 6), (0, 0.0372, 0)))
    bag.put(lathe([(0.0472, 0.0447), (0.0450, 0.0450), (0.0450, 0.0655), (0.0440, 0.0665), (0.0440, 0.0695), (0.0432, 0.0700), (0.0270, 0.0700), (0.0262, 0.0692)], s, "black", sharp=25))
    bag.put(box((0.015, 0.0125, 0.014), (0.0535, 0.0418, 0), "black", 0.0012))
    if d == 0:
        for k in range(12):
            a = k * TAU / 12
            bag.put(screw((0.0860 * np.cos(a) * 0.985, 0.0350, 0.0860 * np.sin(a) * 0.985), UP, 0.0022))
        for k in range(8):
            a = k * TAU / 8 + 0.2
            bag.put(screw((0.0353 * np.cos(a), 0.0700, 0.0353 * np.sin(a)), UP, 0.0024))
        for k in range(6):
            a = k * TAU / 6 + 0.2
            bag.put(screw((0.0335 * np.cos(a), 0.0100, 0.0335 * np.sin(a)), DOWN, 0.0020))
    return bag


def shoe(d):
    """The oval plate on the side of the Earth. What it is for, nobody says. Origin as the terminal."""
    y1 = -T["cover"][1] / 2 - 0.001
    oval = shapely.affinity.scale(disc(0, 0, 1, (18, 8, 4)[d]), 0.135, 0.095)
    if d == 2:
        return Bag().put(plate(oval, y1 - 0.028, y1, "pale", 0))
    bag = Bag()
    slot = rect(0.112, 0.013, 0.006, segments=4)
    bag.put(plate(oval.difference(slot), y1 - 0.006, y1, "pale", 0.0014))
    bag.put(plate(oval.difference(oval.buffer(-0.0035)), y1 - 0.028, y1 - 0.005, "pale", 0.0012, caps=(True, False)))
    bag.put(plate(slot.buffer(0.0035).difference(slot), y1 - 0.020, y1 - 0.005, "pale", 0.001, caps=(True, False)))
    ribs = [((-0.088, -0.06), (-0.04, 0.085)), ((-0.04, -0.088), (-0.04, -0.011)), ((0.0, 0.0105), (0.0, 0.092)), ((0.0, -0.0105), (0.0, -0.092)), ((0.04, -0.088), (0.04, -0.011)), ((0.04, 0.011), (0.04, 0.088)), ((-0.128, 0), (-0.06, 0)), ((0.06, 0), (0.128, 0))]
    ribs[0] = ((-0.04, 0.011), (-0.04, 0.088))
    for (ax, az), (bx, bz) in ribs:
        bag.put(beam((ax, y1 - 0.0135, az), (bx, y1 - 0.0135, bz), 0.0028, 0.016, "pale", 0.0007, UP))
    if d == 0:
        for sx in (-1, 1):
            for sz in (-1, 1):
                c = (sx * 0.066, 0, sz * 0.042)
                bag.put(lathe([(0.0075, 0), (0.0072, 0.016), (0.0062, 0.017), (0, 0.017)], 18, "pale", (c[0], y1 - 0.005, c[2]), DOWN, 30))
                bag.put(screw((c[0], y1 - 0.022, c[2]), DOWN, 0.0036))
    return bag


def small_mirror(at, way, r, d, coils=True, deck=-0.034):
    """A mirror that tilts quickly: on a thin springy plate, with voice coils behind it, on a bracket."""
    at, way = np.array([at[0], 0.0, at[1]]), unit(np.array([way[0], 0.0, way[1]]))
    bag = Bag()
    s = (40, 18)[min(d, 1)]
    bag.put(lathe([(r, 0.0), (0, 0.0)], s, "gold", at, way))
    bag.put(lathe([(r, 0.0), (r + 0.0004, -0.0004), (r + 0.0004, -0.0034), (r, -0.0040), (0, -0.0040)], s, "frost", at, way, 25))
    bag.put(lathe([(r * 0.55, -0.004), (r * 0.55, -0.0062)], s, "alu", at, way))
    # The springy plate: a ring that three narrow arms hold.
    bag.put(lathe([(r + 0.0045, -0.0062), (r + 0.0045, -0.0070), (0, -0.0070)], s, "steel", at, way, 25))
    bag.put(lathe([(r + 0.0045, -0.0062), (0, -0.0062)], s, "steel", at, way, 25))
    if coils:
        side = unit(np.cross(UP, way))
        for k in range(4):
            a = k * np.pi / 2 + np.pi / 4
            c = at + (side * np.cos(a) + np.array(UP) * np.sin(a)) * (r * 0.72) - way * 0.0072
            bag.put(lathe([(0.0034, 0), (0.0034, 0.0075), (0, 0.0075)], (14, 8)[min(d, 1)], "copper", c, -way, 30))
            bag.put(lathe([(0.0040, 0.0062), (0.0040, 0.0128)], (14, 8)[min(d, 1)], "dark-steel", c, -way, 30))
    back = at - way * 0.0225
    m = facing(way)
    size = 2 * (r + 0.0052)
    bag.put(box((size, 0.0065, size), back, "cast", 0.0012, m, 1.15))
    foot = np.array([back[0], deck, back[2]])
    bag.put(box((size, 0.0065, abs(deck) - r * 0.9), (back[0], (deck - r * 0.9) / 2 - 0.0005, back[2]), "cast", 0.0010, np.stack([m[:, 0], m[:, 1], np.array([0.0, 1, 0]) * (1 if np.linalg.det(np.stack([m[:, 0], m[:, 1], (0, 1, 0)], -1)) > 0 else -1)], -1), 1.15))
    base = np.stack([unit(np.cross(UP, way)), np.array(UP, float), way], -1)
    bag.put(box((size + 0.010, 0.0042, 0.020), foot + (0, 0.0021, 0) + way * 0.002, "cast", 0.0008, base, 1.15))
    if d == 0:
        for sx in (-1, 1):
            bag.put(screw(foot + base[:, 0] * sx * (size / 2 + 0.0015) + way * 0.006 + (0, 0.0042, 0), UP, 0.0019))
        for sx in (-1, 1):
            for sy in (-1, 1):
                bag.put(screw(back + base[:, 0] * sx * (size / 2 - 0.0025) + np.array([0, sy * (size / 2 - 0.0025), 0]) + way * 0.0032, way, 0.0013))
    return bag


def bench(d):
    """Plate with everything that only has to point finely. Distances are free, the order is that of
    the published terminal: what arrives and what leaves share the fast mirror and part behind it."""
    b = T["bench"]
    x0, x1, z0, z1 = b["plate"]
    y = b["deck"]
    cx, cz, w, l = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    bag = Bag()
    body = rect(w, l, 0.012, (cx, cz), (5, 2, 1)[d])
    if d == 2:
        return bag.put(plate(body, y - 0.012, y, "cast", 0))
    # Plate: machined, with ribs below.
    bag.put(plate(body, y - 0.0065, y, "cast", 0.0010, caps=(True, False), tone=0.95))
    inset = 0.0010
    u, v = w - 2 * inset, l - 2 * inset
    nx, nz = round(w / 0.05), round(l / 0.05)
    # The hole pattern, cut to the round corners by leaving them plain.
    inner = rect(w - 0.024, l - 0.024, 0, (cx, cz))
    gx, gz = (nx * 0.05 - 0.0), (nz * 0.05 - 0.0)
    bag.put(plate(body.buffer(-inset).difference(shapely.box(cx - gx / 2, cz - gz / 2, cx + gx / 2, cz + gz / 2)) if False else body.buffer(-inset).difference(inner), y - 0.0001, y, "cast", 0, caps=(False, True), tone=0.95))
    bag.put(tiled((cx - (w - 0.024) / 2, y, cz + (l - 0.024) / 2), (1, 0, 0), (0, 0, -1), w - 0.024, l - 0.024, "bench", counts=(nx, nz), parts=((3, 3), (1, 1))[d], grain=0.5))
    for k in range(5):
        bag.put(box((w - 0.012, 0.012, 0.004), (cx, y - 0.0122, z0 + 0.006 + k * (l - 0.012) / 4), "cast", 0.0008, tone=0.9))
    for k in range(4):
        bag.put(box((0.004, 0.012, l - 0.012), (x0 + 0.006 + k * (w - 0.012) / 3, y - 0.0122, cz), "cast", 0.0008, tone=0.9))
    if d == 0:
        for sx in (x0 + 0.008, x1 - 0.008):
            for sz in (z0 + 0.008, cz, z1 - 0.008):
                bag.put(screw((sx, y, sz), UP, 0.0030))

    def stand(x, z, w_, l_, top, finish="cast"):
        """A block that brings a part up to the height of the light."""
        h = top - y - 0.004
        bag.put(box((w_ + 0.014, 0.004, l_), (x, y + 0.002, z), finish, 0.0008, tone=1.15))
        bag.put(box((w_ * 0.8, h, l_ * 0.8), (x, y + 0.004 + h / 2, z), finish, 0.0010, tone=1.15))
        bag.put(box((w_, 0.0024, l_), (x, top - 0.0012, z), finish, 0.0007, tone=1.2))
        if d == 0:
            for s in (-1, 1):
                bag.put(screw((x + s * (w_ / 2 + 0.0030), y + 0.004, z), UP, 0.0018))

    bag.put(small_mirror(b["fast"], (1, 1), T["mirrors"]["fast"], d, deck=y))
    bag.put(small_mirror(b["second"], (-1, -1), T["mirrors"]["second"], d, deck=y))
    for at in (b["divider"], b["splitter"]):
        stand(*at, 0.020, 0.020, -0.0092)
        for sx in (-1, 1):
            for sz in (-1, 1):
                bag.put(box((0.0028, 0.0055, 0.0028), (at[0] + sx * 0.0098, -0.0072, at[1] + sz * 0.0098), "alu", 0.0005))
        # What divides the light: a thin coated layer, diagonal in the cube.
        q = np.array([(-1, 0, -1), (-1, 0, 1)][at is b["splitter"]]) / 2**0.5
        side = np.cross(UP, q)
        e = 0.0085
        v = np.array([[side * -e * 1.35 + (0, -e, 0), side * -e * 1.35 + (0, e, 0)], [side * e * 1.35 + (0, -e, 0), side * e * 1.35 + (0, e, 0)]]) + (at[0], 0, at[1])
        for s in (-1, 1):
            glass = Bag().add(v + q * s * 0.00005, q * s, quads(2, 2), "gold", tone=0.5)
            bag.put(as_glass(glass))

    # Barrels of the two fibres, and the detector.
    def barrel(at, way):
        at, way = np.array([at[0], 0, at[1]], float), np.array([way[0], 0, way[1]], float)
        s = (30, 14)[d]
        p = [(0.0048, 0.0132), (0.0052, 0.0155), (0.0060, 0.0160), (0.0068, 0.0160), (0.0072, 0.0154), (0.0072, 0.0060), (0.0062, 0.0055), (0.0062, 0.0040), (0.0072, 0.0035), (0.0072, -0.0110), (0.0062, -0.0120), (0.0040, -0.0125), (0.0040, -0.0215), (0.0024, -0.0225), (0.0024, -0.032), (0.0012, -0.034), (0, -0.034)]
        bag.put(lathe(p[:12], s, "alu", at, way, 25))
        bag.put(lathe(p[11:], s, "steel", at, way, 25))
        bag.put(lathe([(0, 0.0136), (0.0049, 0.0132)], s, "gloss", at, way))
        low = y + 0.0005
        c = at - way * 0.0035
        wide = np.abs(np.cross(UP, way))
        bag.put(box(np.abs(way) * 0.013 + np.array([0, -low - 0.003, 0]) + wide * 0.014, (c[0], (low - 0.003) / 2, c[2]), "cast", 0.0010, tone=1.15))
        bag.put(box(np.abs(way) * 0.014 + np.array([0, 0.0030, 0]) + wide * 0.026, (c[0], y + 0.0015, c[2]), "cast", 0.0007, tone=1.15))
        bag.put(lathe([(0.0084, -0.0105), (0.0084, 0.0035), (0.0073, 0.0035)], s, "cast", at, way, 25, tone=1.15))
        if d == 0:
            for q in (-1, 1):
                bag.put(screw(c * (1, 0, 1) + wide * q * 0.0102 + (0, y + 0.003, 0), UP, 0.0018))

    r, t = b["receiver"], b["transmitter"]
    barrel(r, (1, 0))
    barrel(t, (0, 1))
    dx, dz = b["detector"]
    stand(dx, dz - 0.002, 0.026, 0.010, -0.0135)
    bag.put(box((0.034, 0.028, 0.0018), (dx, 0, dz - 0.0030), "board" if False else "plug", 0.0004))
    face = np.array([dx, 0, dz - 0.0020])
    v = face + np.array([[(-0.017, -0.014, 0), (-0.017, 0.014, 0)], [(0.017, -0.014, 0), (0.017, 0.014, 0)]])
    bag.add(v, (0, 0, 1), quads(2, 2), uv=field_uv("board", np.array([[0, 0], [1, 1]]), np.array([[0, 1], [0, 1]])))
    bag.put(spin([(0.0098, 0), (0.0098, 0.0042), (0.0090, 0.0048), (0.0072, 0.0048), (0.0066, 0.0040), (0.0066, 0.0016)], (36, 16)[d], "gold", 25, at=face))
    e = 0.0052
    v = face + (0, 0, 0.0017) + np.array([[(-e, -e, 0), (-e, e, 0)], [(e, -e, 0), (e, e, 0)]])
    bag.put(spin([(0.0068, 0.0015), (0, 0.0015)], (24, 12)[d], "matt", at=face))
    bag.add(v, (0, 0, 1), quads(2, 2), uv=field_uv("chip", np.array([[0, 0], [1, 1]]), np.array([[0, 1], [0, 1]])))
    if d == 0:
        for sx in (-1, 1):
            for sy in (-1, 1):
                bag.put(screw(face + (sx * 0.0143, sy * 0.0107, 0), (0, 0, 1), 0.0013))
        bag.put(box((0.016, 0.0045, 0.004), face + (0, 0.0100, 0.002), "pale", 0.0004))
    # The wall at the rear through which everything leaves.
    zr = z0 + 0.010
    bag.put(box((w - 0.030, 0.030, 0.004), (cx, y + 0.015, zr), "cast", 0.0010, tone=1.1))
    ports = [(0.122, "fibre"), (-0.030, "fibre")]
    for k, (px, fin) in enumerate(ports):
        bag.put(lathe([(0.0052, 0.002), (0.0052, 0.008), (0.0040, 0.009), (0.0026, 0.016), (0.0011, 0.018)], (20, 10)[d], "steel", (px, y + 0.019, zr), (0, 0, 1), 25))
        bag.put(lathe([(0.0060, 0.002), (0.0060, 0.0095), (0.0046, 0.0105), (0.0046, 0.018), (0.0016, 0.020)], (20, 10)[d], "steel", (px, y + 0.019, zr), (0, 0, -1), 25))
    for px in (0.030, 0.062):
        bag.put(box((0.022, 0.011, 0.009), (px, y + 0.018, zr + 0.002), "plug", 0.0008))
        bag.put(box((0.022, 0.011, 0.010), (px, y + 0.018, zr - 0.004), "plug", 0.0008))
    # Two fibres, with a loop to spare, and thin wires to everything that moves or sees.
    k = (7, 3)[d]
    fibre = lambda pts, rr=0.00115, fin="fibre": bag.put(tube(curve(pts, k), rr, (7, 4)[d], fin, False))  # noqa: E731
    low = y + 0.0016
    tz = t[1] - 0.033
    fibre([(t[0], 0, tz), (t[0], -0.002, tz - 0.010), (t[0] + 0.006, -0.010, tz - 0.026), (t[0] + 0.004, -0.015, zr + 0.034), (t[0], y + 0.019, zr + 0.017)])
    rx = r[0] - 0.033
    fibre([(rx, 0, r[1]), (rx - 0.008, -0.002, r[1] - 0.001), (rx - 0.022, -0.012, r[1] - 0.014), (rx - 0.026, low + 0.004, r[1] - 0.040), (rx - 0.012, low + 0.003, r[1] - 0.056), (rx + 0.004, low + 0.003, r[1] - 0.040), (rx - 0.006, low + 0.004, r[1] - 0.026), (rx - 0.022, low + 0.007, r[1] - 0.044), (rx - 0.014, -0.018, zr + 0.032), (-0.030, y + 0.019, zr + 0.017)])
    wires = [
        [(-0.020, -0.006, -0.016), (-0.026, -0.016, -0.026), (-0.020, low, -0.042), (0.000, low, -0.106), (0.026, low, -0.150), (0.028, y + 0.016, zr + 0.007)],
        [(-0.012, -0.010, -0.022), (-0.018, -0.020, -0.030), (-0.013, low, -0.046), (0.006, low, -0.106), (0.031, low, -0.152), (0.032, y + 0.016, zr + 0.007)],
        [(0.140, -0.006, 0.012), (0.146, -0.016, 0.006), (0.145, low, -0.016), (0.143, low, -0.120), (0.090, low, -0.166), (0.066, y + 0.016, zr + 0.007)],
        [(dx, 0.010, dz + 0.001), (dx, 0.0165, dz + 0.003), (dx, 0.0165, dz - 0.008), (dx - 0.002, 0.000, dz - 0.020), (0.061, y + 0.018, zr + 0.007)],
    ]
    for i, pts in enumerate(wires):
        fibre(pts, (0.0011, 0.0011, 0.0011, 0.0017)[i], ("wire", "rubber", "wire", "tape")[i])
    return bag


def bench_glass(d):
    b = T["bench"]
    bag = Bag()
    for at in (b["divider"], b["splitter"]):
        bag.put(box((0.017, 0.017, 0.017), (at[0], 0, at[1]), "glass", (0.0009, 0)[min(d, 1)], tone=1.45))
    return as_glass(bag)


# ── Shade, file, report ────────────────────────────────────────────────────────
def even(v, faces, light, small, steps=32):
    """One shade for each small piece, and coarse steps for the rest: less grain, and a smaller file."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    _, where = np.unique(np.round(v * 2e4).astype(np.int64), axis=0, return_inverse=True)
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


def shade(things, ghosts=(), distance=0.5, strength=0.85, samples=64, small=0.01):
    """How open every corner lies, baked by Cycles. `things` and `ghosts` are (bag, at, m); ghosts only
    stand in the way. Returns arrays for each thing and material."""
    if "--raw" in sys.argv:
        return [plain(bag) for bag, _, _ in things]
    import bpy

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 12
    scene.world = bpy.data.worlds.new("world")
    scene.world.light_settings.distance = distance
    scene.render.bake.target = "VERTEX_COLORS"
    white = bpy.data.materials.new("white")
    white.use_nodes = True

    def place(v, f, at, m):
        w = (v @ np.asarray(m).T if m is not None else v) + np.asarray(at, float)
        me = bpy.data.meshes.new("m")
        me.from_pydata((w[:, [0, 2, 1]] * (1, -1, 1)).tolist(), [], f.tolist())
        ob = bpy.data.objects.new("m", me)
        scene.collection.objects.link(ob)
        me.materials.append(white)
        return ob

    obs, out = [], []
    for bag, at, m in things:
        data = {}
        for mat in bag.materials:
            data[mat] = bag.arrays(mat)
            if mat == "glass":
                continue
            v, n, _, _, f = data[mat]
            ob = place(v, f, at, m)
            nn = n @ np.asarray(m).T if m is not None else n
            ob.data.polygons.foreach_set("use_smooth", [True] * len(f))
            ob.data.normals_split_custom_set_from_vertices((nn[:, [0, 2, 1]] * (1, -1, 1)).tolist())
            ob.data.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
            obs.append((ob, data, mat))
        out.append(data)
    for bag, at, m in ghosts:
        v, _, _, _, f = bag.arrays("craft")
        place(v, f, at, m)
    for ob, data, mat in obs:
        for o in scene.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        ob.data.color_attributes.active_color = ob.data.color_attributes["shade"]
        bpy.ops.object.bake(type="AO")
        c = np.empty(len(ob.data.vertices) * 4, np.float32)
        ob.data.color_attributes["shade"].data.foreach_get("color", c)
        d = data[mat]
        light = even(d[0], d[4], 1 - strength * (1 - np.clip(c.reshape(-1, 4)[:, 0], 0, 1)), small)
        # Mirrors show what is around them, and their few corners would spread the shade of a gap widely.
        (x, y, w, h), _ = FIELD["film"]
        film = ((d[2] * SHEET - (x, y) > 0) & (d[2] * SHEET - (x, y) < (w, h))).all(1)
        light = np.where(film, np.maximum(light, 0.9), light)
        d[3] = d[3] * np.stack([light, np.ones_like(light), np.ones_like(light)], -1)
    return out


def plain(bag):
    return {m: bag.arrays(m) for m in bag.materials}


def png(array):
    from PIL import Image

    s = io.BytesIO()
    Image.fromarray(array).save(s, "png", optimize=True)
    return s.getvalue()


def write_glb(path, nodes, maps):
    js = {"asset": {"version": "2.0", "generator": "build_spacecraft.py"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "materials": [], "textures": [], "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]}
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

    def texture(name):
        js["images"].append({"name": f"spacecraft-{name}", "mimeType": "image/png", "bufferView": view(png(maps[name]))})
        js["textures"].append({"name": f"spacecraft-{name}", "sampler": 0, "source": len(js["images"]) - 1})
        return {"index": len(js["textures"]) - 1}

    js["materials"] = [
        {"name": "craft", "pbrMetallicRoughness": {"metallicFactor": 1, "roughnessFactor": 1, "baseColorTexture": texture("base"), "metallicRoughnessTexture": texture("orm")}, "normalTexture": texture("normal")},
        {"name": "glass", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.02, "baseColorFactor": [1, 1, 1, 0.2]}, "alphaMode": "BLEND"},
    ]
    for name, data in nodes:
        prims = []
        for mat, (v, n, uv, col, f) in data.items():
            v = v.astype("<f4")
            c = np.full((len(v), 4), 255, np.uint8)
            # Tone lies around one; half of the range is kept for lighter than that.
            c[:, :3] = np.clip(col * (255, 160, 255) + 0.5, 0, 255)
            small = len(v) < 65536
            prims.append({
                "attributes": {
                    "POSITION": accessor(v, "VEC3", 5126, 34962, min=v.min(0).tolist(), max=v.max(0).tolist()),
                    "NORMAL": accessor(unit(n).astype("<f4"), "VEC3", 5126, 34962),
                    "TEXCOORD_0": accessor(uv.astype("<f4"), "VEC2", 5126, 34962),
                    "COLOR_0": accessor(c, "VEC4", 5121, 34962, normalized=True),
                },
                "indices": accessor(f.ravel().astype("<u2" if small else "<u4"), "SCALAR", 5123 if small else 5125, 34963),
                "material": 0 if mat == "craft" else 1,
            })
        js["scenes"][0]["nodes"].append(len(js["nodes"]))
        js["nodes"].append({"name": name, "mesh": len(js["meshes"])})
        js["meshes"].append({"name": name, "primitives": prims})
    while len(blob) % 4:
        blob.append(0)
    js["buffers"] = [{"byteLength": len(blob)}]
    text = json.dumps(js, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"glTF" + np.array([2, total], "<u4").tobytes() + np.array([len(text)], "<u4").tobytes() + b"JSON" + text + np.array([len(blob)], "<u4").tobytes() + b"BIN\0" + bytes(blob))


def build(quick=False):
    """All nodes in three levels, with their shade."""
    nodes = []
    n = 16 if quick else 96
    axis = LAYOUT["wing"]["axis"]
    half = turn((0, 1, 0), 180)
    pieces = (("cover", cover, None, 0.12), ("shoe", shoe, None, 0.05), ("window", window, window_glass, 0.05), ("telescope", telescope, telescope_glass, 0.05), ("fork", fork, None, 0.05), ("drum", drum, None, 0.04), ("bench", bench, bench_glass, 0.05))
    # All shapes first: once Blender is loaded, its own copy of GEOS gets in the way of shapely.
    made = [(body(k), wing(k), [(make(k), glass and glass(k)) for _, make, glass, _ in pieces]) for k in range(len(LEVELS))]
    for k, (level, (whole, sail, small)) in enumerate(zip(LEVELS, made)):
        fine = n if k < 2 else 16
        a, b = shade([(whole, (0, 0, 0), None), (sail, (0, axis, 0), None)], [(sail, (0, axis, 0), half)], 0.45, 0.88, fine, 0.05)
        nodes += [(f"body{level}", a), (f"wing{level}", b)]
        for (name, _, _, far), (bag, glass) in zip(pieces, small):
            nodes.append((f"{name}{level}", shade([(bag, (0, 0, 0), None)], (), far, 0.85, fine, 0.004)[0]))
            if glass:
                nodes.append((f"{name}-glass{level}", plain(glass)))
    return nodes


def main():
    quick = "--quick" in sys.argv
    nodes = build(quick)
    for name, data in nodes:
        print(f"{name:22}{sum(len(d[4]) for d in data.values()):8} triangles {sum(len(d[0]) for d in data.values()):8} corners")
    for level in LEVELS:
        of = {name: sum(len(d[4]) for d in data.values()) for name, data in nodes}
        print(f"whole{level:5}", of[f"body{level}"] + 2 * of[f"wing{level}"])
    target = ROOT / ".work/assets/spacecraft.glb"
    write_glb(target, nodes, sheet_maps())
    print(target.name, f"{target.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
