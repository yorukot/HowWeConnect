"""The city around the home of "How data travels": a kit of houses and where they stand.

Twelve types of house of an invented residential district of Taipei, each in three levels of
detail, small things for roofs, trees, and the ground with its roads. The layout is drawn
with a fixed seed and written to src/lib/travel/layout/city.json.
Proportions and sources: research/architectural-references/modelling-street.md.

Run:  .venv/bin/python scripts/assets/build_city.py            layout, models, shade
      .venv/bin/python scripts/assets/build_city.py layout     only city.json
"""

import json
import pathlib
import random
import sys

import bpy
import numpy as np
import shapely
import shapely.affinity
import shapely.ops
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from PIL import Image

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import forge as f  # noqa: E402
import travel as t  # noqa: E402

UP = np.array([0, 1.0, 0])


# ── Collecting faces ───────────────────────────────────────────────────────────
class Kit:
    """Faces with a finish and a tone each, in layout axes (x east, y up, z south).

    Corners run counter-clockwise as seen from the visible side. `at` moves and turns what
    follows; a wall is drawn in its own axes: along it, up, and outward.
    """

    def __init__(self):
        self.v, self.n, self.size, self.finish, self.tone, self.uv = [], [], [], [], [], []
        self.o, self.e = np.zeros(3), np.eye(3)
        self.tint = 1.0

    @property
    def triangles(self):
        return sum(s - 2 for s in self.size)

    class _At:
        def __init__(self, k, o, e):
            self.k, self.new = k, (o, e)

        def __enter__(self):
            self.old = (self.k.o, self.k.e)
            self.k.o, self.k.e = self.new
            return self.k

        def __exit__(self, *_):
            self.k.o, self.k.e = self.old

    def at(self, o, turn=0.0, scale=1.0):
        """A place given in the present axes, turned about the vertical by degrees."""
        a = np.radians(turn)
        e = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]]) * scale
        return self._At(self, self.o + np.asarray(o, float) @ self.e, e @ self.e)

    def wall(self, a, b, y=0.0):
        """Axes of a wall from a to b (x, z), seen from outside left to right."""
        a3, d = np.array([a[0], y, a[1]], float), np.array([b[0] - a[0], 0, b[1] - a[1]], float)
        d /= np.linalg.norm(d)
        e = np.array([d, UP, np.cross(d, UP)])
        return self._At(self, self.o + a3 @ self.e, e @ self.e)

    def face(self, pts, finish, tone=1.0, normals=None, uv=None):
        p = np.asarray(pts, float) @ self.e + self.o
        if normals is None:
            n = np.zeros(3)
            for i in range(len(p)):
                n += np.cross(p[i] - p[0], p[(i + 1) % len(p)] - p[0])
            n = np.tile(n / (np.linalg.norm(n) or 1), (len(p), 1))
        else:
            n = np.asarray(normals, float) @ self.e
            n /= np.linalg.norm(n, axis=1)[:, None]
        self.v.append(p)
        self.n.append(n)
        self.size.append(len(p))
        self.finish.append(finish)
        self.uv.append(uv)
        self.tone.append(np.broadcast_to(np.asarray(tone, float) * self.tint, len(p)))

    def flat(self, u0, u1, v0, v1, n, finish, tone=1.0):
        """A rectangle parallel to the present wall, or any plane of x and y."""
        self.face([(u0, v0, n), (u1, v0, n), (u1, v1, n), (u0, v1, n)], finish, tone)

    def floor(self, u0, u1, n0, n1, v, finish, tone=1.0):
        """A horizontal rectangle that is seen from above."""
        self.face([(u0, v, n1), (u1, v, n1), (u1, v, n0), (u0, v, n0)], finish, tone)

    def box(self, x0, x1, y0, y1, z0, z1, finish, skip="d", tone=1.0):
        """Faces: f south, b north, l west, r east, t top, d bottom."""
        c = {
            "f": [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
            "b": [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)],
            "l": [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)],
            "r": [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)],
            "t": [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)],
            "d": [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)],
        }
        for key, pts in c.items():
            if key not in skip:
                self.face(pts, finish, tone)

    def turned(self, profile, finish, sides=10, centre=(0, 0, 0), axis="y", tone=1.0, crease=35):
        """Revolves (radius, height) pairs; a finish may be given per band."""
        a = np.arange(sides + 1) * 2 * np.pi / sides
        bands = len(profile) - 1
        slopes = []
        for (r0, h0), (r1, h1) in zip(profile, profile[1:]):
            s = np.array([h1 - h0, r0 - r1], float)
            slopes.append(s / (np.linalg.norm(s) or 1))

        def point(r, h, k):
            q = (r * np.cos(a[k]), h, r * np.sin(a[k]))
            q = (q[1], -q[0], q[2]) if axis == "x" else (q[0], -q[2], q[1]) if axis == "z" else q
            return np.add(q, centre)

        def normal(s, k):
            q = (s[0] * np.cos(a[k]), s[1], s[0] * np.sin(a[k]))
            return (q[1], -q[0], q[2]) if axis == "x" else (q[0], -q[2], q[1]) if axis == "z" else q

        cosine = np.cos(np.radians(crease))
        for b in range(bands):
            (r0, h0), (r1, h1) = profile[b], profile[b + 1]
            s = slopes[b]
            low = s + slopes[b - 1] if b and s @ slopes[b - 1] > cosine else s
            high = s + slopes[b + 1] if b + 1 < bands and s @ slopes[b + 1] > cosine else s
            key = finish if isinstance(finish, str) else finish[b]
            if r0 < 1e-6 and r1 < 1e-6:
                continue
            if abs(h1 - h0) < 1e-9 and min(r0, r1) < 1e-6:
                r = max(r0, r1)
                order = range(sides) if r1 > r0 else range(sides - 1, -1, -1)
                self.face([point(r, h0, k) for k in order], key, tone, [normal(s, k) for k in order])
                continue
            for k in range(sides):
                pts = [(r0, h0, k, low), (r1, h1, k, high), (r1, h1, k + 1, high), (r0, h0, k + 1, low)]
                if r0 < 1e-6:
                    pts = pts[:3]
                elif r1 < 1e-6:
                    pts = [pts[0], pts[1], pts[3]]
                self.face([point(r, h, j) for r, h, j, _ in pts], key, tone, [normal(m, j) for _, _, j, m in pts])

    def tube(self, points, radius, finish, sides=8, caps=True, tone=1.0, gap=None):
        """A round pipe along a line; `gap` = (first, count) leaves some of its sides open."""
        p = np.asarray(points, float)
        d = np.gradient(p, axis=0) if len(p) > 2 else np.tile(p[1] - p[0], (2, 1))
        d = d / np.linalg.norm(d, axis=1)[:, None]
        up = UP if abs(d[0][1]) < 0.9 else np.array([1.0, 0, 0])
        n = np.cross(d[0], up)
        rings, normals = [], []
        for i in range(len(p)):
            n = n - d[i] * (n @ d[i])
            n /= np.linalg.norm(n)
            b = np.cross(d[i], n)
            a = np.arange(sides) * 2 * np.pi / sides
            m = np.cos(a)[:, None] * n + np.sin(a)[:, None] * b
            normals.append(m)
            rings.append(p[i] + radius * m)
        skip = {(gap[0] + j) % sides for j in range(gap[1])} if gap else set()
        for i in range(len(p) - 1):
            for k in range(sides):
                if k in skip:
                    continue
                j = (k + 1) % sides
                self.face(
                    [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]],
                    finish,
                    tone,
                    [normals[i][k], normals[i][j], normals[i + 1][j], normals[i + 1][k]],
                )
        if caps:
            self.face(rings[0][::-1], finish, tone)
            self.face(rings[-1], finish, tone)

    def sheet(self, region, y, finish, tone=1.0, extra=(), down=False, lift=None):
        """Triangulates a horizontal region (x, z), with further points for the shade.

        `tone` may be a function of points, for shade that is drawn rather than baked. `lift`
        puts the region into another plane: it takes both numbers and gives a place.
        """
        for g in getattr(region, "geoms", [region]):
            if g.is_empty or g.geom_type != "Polygon" or g.area < 1e-5:
                continue
            verts, edges, index = [], [], {}

            def add(q):
                key = (round(q[0], 4), round(q[1], 4))
                if key not in index:
                    index[key] = len(verts)
                    verts.append(Vector(key))
                return index[key]

            for ring in [g.exterior, *g.interiors]:
                ids = [add(q) for q in ring.coords[:-1]]
                edges += [(a, b) for a, b in zip(ids, ids[1:] + ids[:1]) if a != b]
            if len(extra):
                e = np.asarray(extra, float)
                inside = shapely.contains_xy(g.buffer(-0.04), e[:, 0], e[:, 1])
                for q in e[inside]:
                    add(q)
            co, _, faces, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-5)
            pts = np.array([c[:] for c in co])
            tri = np.array([x[:] for x in faces if len(x) == 3])
            if not len(tri):
                continue
            c = pts[tri].mean(1)
            for x in tri[shapely.contains_xy(g, c[:, 0], c[:, 1])]:
                q = pts[x]
                area = np.cross(q[1] - q[0], q[2] - q[0])
                if abs(area) < 1e-9:
                    continue
                if (area > 0) != down:
                    q = q[::-1]
                self.face([lift(a, b) if lift else (a, y, b) for a, b in q], finish, tone(q) if callable(tone) else tone)

    def skirt(self, region, y0, y1, finish, tone=1.0, outward=True):
        """Vertical faces along the outline of a region, visible from outside, or from inside."""
        for g in getattr(region, "geoms", [region]):
            if g.is_empty or g.geom_type != "Polygon":
                continue
            for ring in [g.exterior, *g.interiors]:
                q = np.asarray(ring.coords)
                # In (x, z) with z to the south the sense of rotation is reversed.
                q = q[::-1] if ring.is_ccw == (ring is g.exterior) else q
                for a, b in zip(q, q[1:]):
                    a, b = (a, b) if outward else (b, a)
                    self.face([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], finish, tone)

    def mesh(self, name, colours):
        """One object with one palette material, its own normals and a tone per face.

        Faces of the same direction, finish and plane follow each other: the same model in
        half the bytes, because the file stores differences between neighbours.
        """

        def key(i):
            n, p = self.n[i], self.v[i]
            if np.ptp(n, axis=0).max() > 1e-6:
                return (1, i)
            m, c = np.round(n[0], 2) + 0.0, p.mean(0)
            side = (c[0], c[1]) if abs(m[2]) > 0.7 else (c[2], c[1]) if abs(m[0]) > 0.7 else (c[0], c[2])
            return (0, *m, self.finish[i], round(float(m @ p[0]), 2), round(side[0], 1), round(side[1], 1))

        order = sorted(range(len(self.v)), key=key)
        for name_ in ("v", "n", "size", "finish", "tone", "uv"):
            setattr(self, name_, [getattr(self, name_)[i] for i in order])
        v = np.vstack(self.v)
        v = np.column_stack([v[:, 0], -v[:, 2], v[:, 1]])
        n = np.vstack(self.n)
        n = np.column_stack([n[:, 0], -n[:, 2], n[:, 1]])
        size = np.array(self.size)
        start = np.concatenate([[0], np.cumsum(size)[:-1]])
        me = bpy.data.meshes.new(name)
        me.from_pydata(v.tolist(), [], [list(range(s, s + c)) for s, c in zip(start, size)])
        uv = np.vstack([np.tile(colours.uv(k), (c, 1)) if q is None else q for k, q, c in zip(self.finish, self.uv, size)])
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", uv.ravel())
        me.materials.append(colours.material)
        me.polygons.foreach_set("use_smooth", [True] * len(size))
        me.normals_split_custom_set(n.tolist())
        me["tone"] = np.concatenate(self.tone).tolist()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def settle(objects, levels=24, floor=0.0, small=5.0):
    """After `travel.shade`: one value per corner point, times the tone of the face.

    The bake gives neighbouring corners slightly different values. Equal ones look calmer
    and let the file share vertices.
    """
    for ob in objects:
        me = ob.data
        layer = me.color_attributes["shade"]
        c = np.empty(len(layer.data) * 4, np.float32)
        layer.data.foreach_get("color", c)
        c = c.reshape(-1, 4)
        loops = np.empty(len(me.loops), int)
        me.loops.foreach_get("vertex_index", loops)
        co = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)[loops]
        n = np.array([q.vector[:] for q in me.corner_normals])
        _, where = np.unique(np.column_stack([np.round(co * 500), np.round(n * 4)]).astype(int), axis=0, return_inverse=True)
        where = where.ravel()
        value = (np.bincount(where, c[:, 0]) / np.bincount(where))[where]
        # Small faces carry one value, which the file stores in almost nothing.
        size, area = np.empty(len(me.polygons), int), np.empty(len(me.polygons))
        me.polygons.foreach_get("loop_total", size)
        me.polygons.foreach_get("area", area)
        face = np.repeat(np.arange(len(size)), size)
        mean = (np.bincount(face, value) / size)[face]
        value = np.where(area[face] < small, mean, value)
        value = np.maximum(floor, value) * np.array(me["tone"])
        c[:, :3] = np.round(np.clip(value, 0, 1) * levels)[:, None] / levels
        layer.data.foreach_set("color", c.ravel())
        del me["tone"]


# ── Outlines ───────────────────────────────────────────────────────────────────
def rectangle(w, d, x=0.0, z=0.0):
    """South-west, south-east, north-east, north-west."""
    return [(x - w / 2, z + d / 2), (x + w / 2, z + d / 2), (x + w / 2, z - d / 2), (x - w / 2, z - d / 2)]


def inset(ring, by):
    """The outline moved inward by the same distance on every side."""
    n, out = len(ring), []
    p = np.asarray(ring, float)
    for i in range(n):
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]
        u, w = (b - a) / np.linalg.norm(b - a), (c - b) / np.linalg.norm(c - b)
        # Inward is to the left as one walks along the wall with the house at that side.
        m, q = np.array([u[1], -u[0]]), np.array([w[1], -w[0]])
        k = (m + q) / (1 + m @ q)
        out.append(tuple(b + k * by))
    return out


def polygon(ring):
    return shapely.Polygon(ring).buffer(0)


# ── Parts of a facade ──────────────────────────────────────────────────────────
class House:
    """Skin and habits of one type of house, at one level of detail (0 near, 1 middle)."""

    def __init__(self, k, level, skin, seed, accent=None, depth=0.14, hoods=0.4, grilles=0.3, coolers=0.3, closed=0.45, plain=False):
        self.k, self.level, self.skin, self.accent = k, level, skin, accent or skin
        self.r, self.plain = random.Random(seed), plain
        self.depth, self.hoods, self.grilles, self.coolers, self.closed = depth, hoods, grilles, coolers, closed

    # Openings are cut out of the wall of the near level; in the middle level they are dark
    # areas that stand slightly proud of it.
    def panes(self, o):
        k, d, n = self.k, self.depth, o.get("panes", 2)
        u0, u1, v0, v1, glass = o["u0"], o["u1"], o["v0"], o["v1"], o.get("finish", "glass")
        # Curtains and dark rooms: the panes of a real front never look the same.
        if n == 0:
            k.flat(u0, u1, v0, v1, -d, glass, o.get("tone", 1))
        else:
            b, w = 0.05, (u1 - u0 - 0.1) / n
            for i in range(n):
                k.flat(u0 + b + i * w + (0.04 if i else 0), u0 + b + (i + 1) * w, v0 + b, v1 - b, -d + 0.02, glass, self.r.choice((0.72, 0.8, 0.9, 1.0)))

    def wall(self, width, y0, y1, holes, split):
        """The wall around its openings, in as few pieces as the window axes allow.

        Windows above each other share one recess: its sides and the frames run through
        behind the parapets, which saves half of the faces and cannot be seen.
        """
        k, d, skin = self.k, self.depth, self.skin
        if self.level:
            for o in holes:
                k.flat(o["u0"], o["u1"], o["v0"], o["v1"], 0.05, o.get("finish", "glass"), o.get("tone", 0.9))
            return
        cuts = sorted({0.0, width, *(round(q, 4) for o in holes for q in (o["u0"], o["u1"]))})
        runs = []
        for a, b in zip(cuts, cuts[1:]):
            if b - a < 1e-4:
                continue
            over = [o for o in holes if o["u0"] < (a + b) / 2 < o["u1"]]
            if runs and runs[-1][2] == over:
                runs[-1][1] = b
            else:
                runs.append([a, b, over])
        for a, b, over in runs:
            v = y0
            for o in [*sorted(over, key=lambda q: q["v0"]), dict(v0=y1, v1=y1)]:
                lo, hi = v, o["v0"]
                # The shade at the foot of the house ends at the first floor.
                for p, q in ((lo, min(hi, split)), (max(lo, split), hi)) if lo < split < hi else ((lo, hi),):
                    if q - p > 1e-4:
                        k.flat(a, b, p, q, 0, skin)
                v = o["v1"]
        groups = {}
        for o in holes:
            groups.setdefault((round(o["u0"], 3), round(o["u1"], 3), o.get("panes", 2) == 0, o.get("deep", d)), []).append(o)
        for (u0, u1, door, deep), g in groups.items():
            g.sort(key=lambda q: q["v0"])
            rows = [[g[0]]]
            for o in g[1:]:
                if door or o["v0"] - rows[-1][-1]["v1"] > 2.6:
                    rows.append([o])
                else:
                    rows[-1].append(o)
            for row in rows:
                lo, hi = row[0]["v0"], row[-1]["v1"]
                inside = self.accent if deep > d else skin
                tone = 0.8 if deep > d else 0.94
                k.face([(u0, lo, 0), (u0, lo, -deep), (u0, hi, -deep), (u0, hi, 0)], inside, tone)
                k.face([(u1, lo, -deep), (u1, lo, 0), (u1, hi, 0), (u1, hi, -deep)], inside, tone)
                if deep > d:
                    k.flat(u0, u1, lo, hi, -deep, row[0].get("back", inside), tone)
                    for o in row:
                        k.floor(u0, u1, -deep, 0, o["v0"] - 0.85, "tile-grey", 0.7)
                        for a, b, top, finish in o["inside"]:
                            k.flat(a, b, o["v0"] - 0.85, o["v0"] - 1.05 + top, -deep + 0.02, finish, self.r.choice((0.6, 0.7, 0.8)))
                    continue
                if not door:
                    k.flat(u0, u1, lo, hi, -d, "glass" if self.plain else row[0].get("frame", "white-matte"), 0.86 if self.plain else 1)
                    if self.plain and u1 - u0 > 1.2:
                        k.flat((u0 + u1) / 2 - 0.04, (u0 + u1) / 2 + 0.04, lo, hi, -d + 0.02, "white-matte")
                for o in row:
                    k.floor(u0, u1, -d, 0, o["v0"], skin)
                    if door or not self.plain:
                        self.panes(o)

    def hood(self, u0, u1, v, out=0.5):
        if self.level:
            return
        k, finish = self.k, self.r.choice(("white-matte", "grey", "galvanised"))
        a, b = u0 - 0.1, u1 + 0.1
        k.face([(a, v, out), (b, v, out), (b, v + 0.16, 0), (a, v + 0.16, 0)], finish)
        k.flat(a, b, v - 0.06, v, out, finish, 0.85)

    def grille(self, u0, u1, v0, v1, out=0.34):
        """The steel basket in front of a window that is so common in Taipei."""
        if self.level:
            return
        k = self.k
        a, b, lo, hi = u0 - 0.08, u1 + 0.08, v0 - 0.12, v1 + 0.04
        finish = "steel"
        k.floor(a, b, 0, out, lo + 0.04, finish, 0.9)
        k.flat(a, b, lo, lo + 0.05, out, finish)
        k.flat(a, b, hi - 0.04, hi, out, finish)
        n = max(3, round((b - a) / 0.42))
        for i in range(n + 1):
            u = a + (b - a) * i / n
            k.flat(u - 0.016, u + 0.016, lo + 0.05, hi - 0.04, out, finish)
        k.face([(a, hi, out), (b, hi, out), (b, hi + 0.08, 0), (a, hi + 0.08, 0)], "galvanised")

    def cooler(self, u, v, n=0.06):
        """The outdoor unit of an air conditioner on its bracket."""
        if self.level:
            return
        k = self.k
        k.box(u - 0.4, u + 0.4, v, v + 0.56, n, n + 0.3, "white-matte", "db")
        c = [(u - 0.1 + 0.21 * np.cos(a), v + 0.28 + 0.21 * np.sin(a), n + 0.305) for a in np.arange(6) * np.pi / 3]
        k.face(c, "graphite")

    def pipe(self, u, v0, v1, finish="grey"):
        if not self.level:
            self.k.box(u - 0.045, u + 0.045, v0, v1, 0, 0.11, finish, "dbt")

    def balcony(self, u0, u1, y, h, out=1.15, style=None):
        """Slab and parapet in front of the wall; many have been closed with windows since."""
        k, skin = self.k, self.accent
        style = style or ("closed" if self.r.random() < self.closed else self.r.choice(("solid", "solid", "bars")))
        top = y + 1.0
        if self.level:
            if style == "closed":
                k.box(u0, u1, y - 0.12, y + h - 0.35, 0, out, skin, "db")
                k.flat(u0 + 0.1, u1 - 0.1, top + 0.05, y + h - 0.45, out + 0.04, "glass", 0.95)
            else:
                k.box(u0, u1, y - 0.12, top, 0, out, skin, "dbl")
                k.flat(u0 + 0.2, u1 - 0.2, top, y + 2.2, 0.04, "glass", 0.7)
            return []
        if style == "closed":
            k.box(u0, u1, y - 0.12, top, 0, out, skin, "dbt")
            k.box(u0 + 0.02, u1 - 0.02, top, y + h - 0.45, 0, out - 0.03, "white-matte", "dbt")
            n = max(2, round((u1 - u0) / 1.25))
            w = (u1 - u0 - 0.04) / n
            for i in range(n):
                a = u0 + 0.02 + i * w
                k.flat(a + 0.05, a + w - 0.03, top + 0.06, y + h - 0.52, out - 0.01, "glass", self.r.choice((0.8, 0.9, 1, 1)))
            for s, u in ((-1, u0 + 0.01), (1, u1 - 0.01)):
                pts = [(u, top + 0.06, 0.1), (u, top + 0.06, out - 0.1), (u, y + h - 0.52, out - 0.1), (u, y + h - 0.52, 0.1)]
                k.face(pts if s < 0 else pts[::-1], "glass", 0.9)
            k.face([(u0 - 0.06, y + h - 0.45, out + 0.12), (u1 + 0.06, y + h - 0.45, out + 0.12), (u1 + 0.06, y + h - 0.3, 0), (u0 - 0.06, y + h - 0.3, 0)], self.r.choice(("white-matte", "galvanised", "grey")))
            return []
        # Faces show from both sides, so the parapet needs no inner faces, only its top edge.
        b = 0.1
        wall = top if style == "solid" else y + 0.16
        k.box(u0, u1, y - 0.12, wall, 0, out, skin, "dbt")
        k.floor(u0, u1, out - b, out, wall, skin, 1.04)
        if style == "bars":
            n = max(3, round((u1 - u0) / 0.75))
            for i in range(n + 1):
                u = u0 + 0.05 + (u1 - u0 - 0.1) * i / n
                k.flat(u - 0.02, u + 0.02, wall, top, out - 0.05, "grey")
            for v in (0.0, 0.3, 0.56):
                k.flat(u0, u1, top - v - 0.045, top - v, out - 0.04, "grey")
            for u, s in ((u0 + 0.03, -1), (u1 - 0.03, 1)):
                pts = [(u, top - 0.05, 0), (u, top - 0.05, out), (u, top, out), (u, top, 0)]
                k.face(pts if s < 0 else pts[::-1], "grey")
        k.floor(u0 + b, u1 - b, 0, out - b, y + 0.02, "tile-grey", 0.85)
        if self.r.random() < self.coolers:
            self.cooler(u1 - 0.65, y + 0.25, 0.1)
        m = min(2.4, u1 - u0 - 0.6)
        c = (u0 + u1) / 2
        return [dict(u0=c - m / 2, u1=c + m / 2, v0=0.06, v1=2.2, panes=2)]

    # One bay of a storey. Letters: w window, W wide window, k kitchen and bath, b balcony,
    # r balcony inside the outline, s stair, o ribbon of glass, g window of the ground floor,
    # d door, S shutter, x closed wall, c open corridor of a school, v slit.
    def bay(self, kind, u0, u1, y, h, i):
        k, r, w = self.k, self.r, u1 - u0
        c = (u0 + u1) / 2
        if kind == "x":
            return []
        if kind in "wWg":
            m = min(w - 0.5, {"w": 1.7, "W": 2.5, "g": 1.7}[kind])
            a, b, lo, hi = c - m / 2, c + m / 2, 0.95, 2.3
            if kind == "g" or r.random() < self.grilles:
                self.grille(a, b, y + lo, y + hi)
            elif r.random() < self.hoods:
                self.hood(a, b, y + hi + 0.06)
            if kind != "g" and r.random() < self.coolers and not self.level:
                self.cooler(r.choice((a + 0.4, b - 0.4)), y + 0.15)
            return [dict(u0=a, u1=b, v0=lo, v1=hi, panes=3 if kind == "W" else 2)]
        if kind == "k":
            out = [dict(u0=c - 0.95, u1=c - 0.3, v0=1.35, v1=2.25, panes=1), dict(u0=c + 0.3, u1=c + 0.95, v0=1.35, v1=2.25, panes=1)]
            return [dict(u0=c - 0.8, u1=c + 0.8, v0=1.35, v1=2.25)] if self.level else out
        if kind == "b":
            return self.balcony(u0 + 0.06, u1 - 0.06, y, h)
        if kind == "r":
            if self.level:
                return [dict(u0=u0 + 0.12, u1=u1 - 0.12, v0=1.0, v1=h - 0.4, tone=0.72)]
            # The parapet is the wall itself; the room behind lies deeper.
            a, b = u0 + 0.12, u1 - 0.12
            return [dict(u0=a, u1=b, v0=1.05, v1=h - 0.4, deep=1.2, inside=[(a + 0.25, b - 0.25, 2.3, "glass")])]
        if kind == "s":
            return [dict(u0=c - 0.6, u1=c + 0.6, v0=1.5, v1=2.9, panes=0 if self.level else 2)]
        if kind == "o":
            n = max(2, round(w / 1.5))
            return [dict(u0=u0 + 0.08, u1=u1 - 0.08, v0=0.95, v1=h - 0.55, panes=n, frame="aluminium")]
        if kind == "v":
            return [dict(u0=c - 0.35, u1=c + 0.35, v0=1.0, v1=2.2, panes=1)]
        if kind == "d":
            if not self.level:
                k.box(c - 1.1, c + 1.1, 2.55, 2.67, 0, 0.9, "concrete", "b")
            return [dict(u0=c - 0.75, u1=c + 0.75, v0=0.05, v1=2.3, panes=0, finish="steel", tone=0.75)]
        if kind == "S":
            return [dict(u0=u0 + 0.2, u1=u1 - 0.2, v0=0.02, v1=min(2.7, h - 0.5), panes=0, finish=r.choice(("grey", "aluminium", "white-matte", "grey")), tone=0.86)]
        if kind == "c":
            if self.level:
                return [dict(u0=u0 + 0.12, u1=u1 - 0.12, v0=1.05, v1=h - 0.5, tone=0.6)]
            a, b = u0 + 0.18, u1 - 0.18
            return [dict(u0=a, u1=b, v0=1.05, v1=h - 0.5, deep=2.2, back="plaster", inside=[(a + 0.3, a + 1.2, 2.1, "oak-dark"), (a + 1.5, b - 0.2, 2.2, "glass")])]
        raise ValueError(kind)

    def front(self, a, b, storeys, pipes=()):
        """A side of the house: `storeys` lists (y, height, bays) from the ground up."""
        width = float(np.hypot(b[0] - a[0], b[1] - a[1]))
        with self.k.wall(a, b):
            y0, y1 = storeys[0][0], storeys[-1][0] + storeys[-1][1]
            if self.level:
                self.k.flat(0, width, y0, y1, 0, self.skin)
            holes = []
            for i, (y, h, bays) in enumerate(storeys):
                parts = [(q[0], float(q[1:] or 3)) for q in bays.split()]
                scale, u, openings = width / sum(q[1] for q in parts), 0.0, []
                for kind, w in parts:
                    openings += self.bay(kind, u, u + w * scale, y, h, i)
                    u += w * scale
                holes += [{**o, "v0": y + o["v0"], "v1": y + o["v1"]} for o in openings]
            self.wall(width, y0, y1, holes, storeys[1][0] if len(storeys) > 1 and not y0 else y0)
            for u in pipes:
                self.pipe(u * width, y0, y1)


def parapet(k, level, ring, y, high, skin, floor="concrete", thick=0.14, cap=None, tone=0.96):
    """Roof with its parapet; the outer face is drawn here as well."""
    inner = inset(ring, thick)
    n = len(ring)
    for i in range(n):
        a, b, c, d = ring[i], ring[(i + 1) % n], inner[(i + 1) % n], inner[i]
        k.face([(a[0], y, a[1]), (b[0], y, b[1]), (b[0], y + high, b[1]), (a[0], y + high, a[1])], skin)
        k.face([(a[0], y + high, a[1]), (b[0], y + high, b[1]), (c[0], y + high, c[1]), (d[0], y + high, d[1])], cap or skin, 1.04)
        k.face([(c[0], y, c[1]), (d[0], y, d[1]), (d[0], y + high, d[1]), (c[0], y + high, c[1])], skin, 0.9)
    if level:
        core = polygon(inner)
        k.sheet(core, y, floor, tone, shapely.get_coordinates(core.buffer(-2.2, join_style="mitre").simplify(0.5)))
        return
    # A few points inside, so that the shade can follow the parapet.
    p = polygon(inner)
    x0, z0, x1, z1 = p.bounds
    xs, zs = np.linspace(x0, x1, max(3, int((x1 - x0) / 3.5) + 1))[1:-1], np.linspace(z0, z1, max(3, int((z1 - z0) / 3.5) + 1))[1:-1]
    k.sheet(p, y, floor, tone, [(x, z) for x in xs for z in zs])


BARE = False  # for the pictures of roofs: every tank would look the same from afar


def tank(k, x, y, z, r=0.62, high=1.5, level=0, stand=0.5):
    """A water tank of stainless steel on its frame."""
    if BARE:
        return
    if level:
        k.turned([(r, y), (r, y + stand + high), (0, y + stand + high + 0.12)], "stainless", 6, (x, 0, z))
        return
    h = y + stand
    if stand > 0.1:
        k.box(x - r * 0.72, x + r * 0.72, y, h, z - r * 0.72, z + r * 0.72, "galvanised", "dt", 0.7)
    k.turned([(r, h), (r, h + high), (r * 0.3, h + high + 0.2), (r * 0.3, h + high + 0.28), (0, h + high + 0.28)], "stainless", 10, (x, 0, z))


def hut(k, level, x, z, w, d, y, h, skin, tanks=2, door="f"):
    """Head of the stair above the roof, with the water tanks on top behind a low wall."""
    ring = rectangle(w, d, x, z)
    for i in range(4):
        a, b = ring[i], ring[(i + 1) % 4]
        with k.wall(a, b):
            length = float(np.hypot(b[0] - a[0], b[1] - a[1]))
            k.flat(0, length, y, y + h, 0, skin)
            if not level and "frbl"[i] == door:
                k.flat(length / 2 - 0.45, length / 2 + 0.45, y + 0.02, y + 2.05, 0.02, "grey", 0.8)
            elif not level and i % 2 == 1:
                k.flat(length / 2 - 0.5, length / 2 + 0.5, y + 1.2, y + 2.1, 0.02, "glass", 0.85)
    if level:
        k.floor(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h, "concrete")
        if tanks:
            k.box(x - w * 0.3, x + w * 0.3, y + h, y + h + 1.5, z - d * 0.3, z + d * 0.3, "stainless")
        return
    parapet(k, 1, ring, y + h, 0.45, skin)
    r = min(0.62, (w if w > d else d) / (2.6 * max(1, tanks)))
    for i in range(tanks):
        s = (i - (tanks - 1) / 2) * (2 * r + 0.25)
        tank(k, x + (s if w > d else 0), y + h, z + (0 if w > d else s), r, 1.45, 0, 0.3)


def lean_to(k, level, x0, x1, z0, z1, y, low, high, roof="white-matte", wall="tile-grey", windows=True, fall="f"):
    """A room added on the roof: light walls, a window band and a roof of ribbed sheet."""
    r = 0.22
    h = {"f": (high, low), "b": (low, high)}[fall]  # at z0 (north) and z1 (south)
    k.face([(x0, y, z1), (x1, y, z1), (x1, y + h[1], z1), (x0, y + h[1], z1)], wall)
    k.face([(x1, y, z0), (x0, y, z0), (x0, y + h[0], z0), (x1, y + h[0], z0)], wall)
    k.face([(x0, y, z0), (x0, y, z1), (x0, y + h[1], z1), (x0, y + h[0], z0)], wall, 0.95)
    k.face([(x1, y, z1), (x1, y, z0), (x1, y + h[0], z0), (x1, y + h[1], z1)], wall, 0.95)
    if windows and not level:
        n = max(2, round((x1 - x0) / 1.3))
        w = (x1 - x0 - 0.4) / n
        for i in range(n):
            a = x0 + 0.2 + i * w
            k.flat(a + 0.04, a + w - 0.04, y + 0.95, y + min(h) - 0.25, z1 + 0.02, "glass", 0.8 + 0.1 * (i % 3))
        for s in range(2):
            a = z1 - 0.5 - s * 1.6
            if a - 1.2 > z0:
                k.face([(x1 + 0.02, y + 0.95, a), (x1 + 0.02, y + 0.95, a - 1.2), (x1 + 0.02, y + min(h) - 0.25, a - 1.2), (x1 + 0.02, y + min(h) - 0.25, a)], "glass", 0.85)
    elif windows:
        k.flat(x0 + 0.3, x1 - 0.3, y + 0.95, y + min(h) - 0.25, z1 + 0.05, "glass", 0.9)
    a, b, c, d = x0 - r, x1 + r, z0 - r, z1 + r
    slope = (h[1] - h[0]) / (z1 - z0)
    hc, hd = y + h[0] - slope * r + 0.04, y + h[1] + slope * r + 0.04
    n = 1 if level else max(3, round((b - a) / 0.75))
    for i in range(n):
        u, w = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        k.face([(u, hd, d), (w, hd, d), (w, hc, c), (u, hc, c)], roof, 1.0 if i % 2 else 0.93)
    k.flat(a, b, hd - 0.1, hd, d, roof, 0.85)
    k.face([(b, hd - 0.1, d), (b, hc - 0.1, c), (b, hc, c), (b, hd, d)], roof, 0.85)


# ── Types of houses ────────────────────────────────────────────────────────────
def stack(ground, n, h, first, typical, top=None):
    """(y, height, bays) for every storey."""
    out = [(0.0, ground, first)]
    for i in range(n - 1):
        out.append((ground + i * h, h, top if top and i == n - 2 else typical))
    return out


def arcade(k, level, house, ring, sides, ground, h, deep=3.5, columns=5.0, shops=True):
    """Covered walk along the street: columns, beam, shop fronts set back."""
    n = len(ring)
    for s in sides:
        a, b = np.array(ring[s]), np.array(ring[(s + 1) % n])
        length = float(np.linalg.norm(b - a))
        with k.wall(a, b):
            k.flat(0, length, ground - 0.55, ground, 0, house.skin)
            count = max(1, round(length / columns))
            for i in range(count + 1):
                c = min(max(0.0, length * i / count - 0.3), length - 0.6)
                k.box(c, c + 0.6, 0, ground - 0.55, -0.6, 0, house.skin, "dt" if not level else "dtb")
            k.floor(0, length, -deep, 0, 0.03, "paving", 0.9)
            if shops:
                for i in range(count):
                    p, q = length * i / count, length * (i + 1) / count
                    kind = house.r.random()
                    if kind < 0.45:
                        k.flat(p + 0.15, q - 0.15, 0.05, 2.6, -deep + 0.05, "glass", 0.75)
                        k.flat(p, q, 2.6, ground - 0.55, -deep + 0.05, house.r.choice(("white-matte", "tile-sand", "grey")))
                    else:
                        k.flat(p + 0.15, q - 0.15, 0.05, ground - 0.55, -deep + 0.05, house.r.choice(("grey", "aluminium", "white-matte")), 0.8)
                    # A blank sign above the arcade, flat on the wall.
                    if not level and house.r.random() < 0.7:
                        k.box(p + 0.3, q - 0.3, ground - 0.5, ground + 0.45, 0, 0.16, house.r.choice(("white", "plaster", "tile-sand", "grey")), "db")
            k.flat(0, length, 0, ground - 0.5, -deep, house.accent, 0.85)


def signs(k, house, places, ys, z):
    """Upright blank signs at right angles to a shopping street, fixed where two balconies meet."""
    for x in places:
        y, h = house.r.choice(ys), house.r.uniform(1.5, 2.3)
        k.box(x - 0.07, x + 0.07, y, y + h, z - 0.06, z + 0.62, house.r.choice(("white", "plaster", "tile-sand")), "")


def walk4(k, level):
    """Four storeys without a lift: two flats on each landing, garages below."""
    w, d, n, h, g = 17.4, 12.0, 4, 3.05, 3.2
    u = House(k, level, "tile-sand", 11, "plaster")
    ring = rectangle(w, d)
    u.front(ring[0], ring[1], stack(g, n, h, "S3 g2.9 d2.6 g2.9 S3", "w2.9 b4.2 s2.6 b4.2 w2.9"), (0.335, 0.665))
    u.front(ring[1], ring[2], stack(g, n, h, "x4 w2.6 x4", "w3 x1.6 k2.4 w3"), (0.5,))
    u.front(ring[2], ring[3], stack(g, n, h, "w3 k2.6 d2.6 k2.6 w3", "b3.4 k2.5 w2.8 k2.5 b3.4"), (0.22, 0.5, 0.78))
    u.front(ring[3], ring[0], stack(g, n, h, "x10", "x3 w3 x1 w3"), (0.4,))
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.1, "tile-sand")
    hut(k, level, 0, -2.6, 2.9, 5.2, y, 2.7, "tile-sand", 2)
    lean_to(k, level, -8.3, -2.2, -5.4, 1.4, y, 2.4, 3.0, "galvanised", "tile-grey")
    return y


def walk5(k, level):
    """Five storeys above a covered walk with shops; balconies in continuous bands."""
    w, d, n, h, g = 21.6, 13.2, 5, 3.05, 3.7
    u = House(k, level, "tile-ivory", 23, "tile-ivory", closed=0.55)
    ring = rectangle(w, d)
    arcade(k, level, u, ring, [0], g, h)
    up = [(g + i * h, h, "b5.4 b5.4 b5.4 b5.4") for i in range(n - 1)]
    u.front(ring[0], ring[1], up, (0.25, 0.5, 0.75))
    side = [(g + i * h, h, "x4.6 w2.8 k2.4 w3.4") for i in range(n - 1)]
    u.front(ring[1], ring[2], [(0.0, g, "x10"), *side], (0.62,))
    u.front(ring[2], ring[3], stack(g, n, h, "S3 d2 w3 w3 d2 S3", "w2.8 k2.4 b3 s2.4 b3 k2.4 w2.8"), (0.13, 0.4, 0.6, 0.87))
    u.front(ring[3], ring[0], [(0.0, g, "x10"), *[(y, hh, "w3.4 k2.4 w2.8 x4.6") for y, hh, _ in side]], (0.38,))
    if not level:
        signs(k, u, (-5.4, 5.4), (g + 0.1, g + 0.5), d / 2 + 1.15)
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.1, "tile-ivory")
    hut(k, level, -0.4, -3.6, 5.0, 3.4, y, 2.7, "tile-ivory", 2, "f")
    lean_to(k, level, 2.9, 10.2, -5.9, 1.7, y, 2.5, 3.2, "white-matte", "tile-ivory")
    if not level:
        tank(k, -8.6, y, -4.6, 0.55, 1.4)
    return y


def slim5(k, level):
    """A narrow house between two others, one flat on each storey."""
    w, d, n, h, g = 8.8, 14.2, 5, 3.05, 3.4
    u = House(k, level, "tile-clay", 37, "tile-sand", grilles=0.5, coolers=0.45)
    ring = rectangle(w, d)
    u.front(ring[0], ring[1], stack(g, n, h, "S4.4 d2 x1.6", "b5.2 w3.2", "b5.2 w3.2"), (0.61,))
    u.front(ring[1], ring[2], stack(g, n, h, "x14", "x3 w2.4 k2.3 w2.4 x3"), (0.36, 0.7))
    u.front(ring[2], ring[3], stack(g, n, h, "d3 w4", "b3.6 k2.4 w2.6"), (0.42, 0.72))
    u.front(ring[3], ring[0], stack(g, n, h, "x14", "x5 k2.4 x6"), (0.5,))
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.1, "tile-clay")
    hut(k, level, -2.6, 0.4, 2.7, 5.0, y, 2.6, "tile-clay", 1)
    lean_to(k, level, -0.9, 4.1, -6.8, 0.2, y, 2.3, 2.9, "tile-clay", "grey")
    return y


def row4(k, level):
    """A long row with two stairs, built in one piece as public housing."""
    w, d, n, h, g = 32.0, 10.8, 4, 3.0, 3.1
    u = House(k, level, "plaster", 41, "tile-grey", closed=0.6, grilles=0.35)
    ring = rectangle(w, d)
    one = "b3.6 w2.6 s2.4 w2.6 b3.6"
    u.front(ring[0], ring[1], stack(g, n, h, "g3 g3 d2.4 g3 g3 g3 g3 d2.4 g3 g3", f"{one} {one}"), (0.25, 0.5, 0.75))
    u.front(ring[1], ring[2], stack(g, n, h, "x3 w3 x3", "x3 w3 x3"), (0.2,))
    u.front(ring[2], ring[3], stack(g, n, h, "w3 k2.6 w3 w3 k2.6 w3", "w2.8 k2.4 w2.8 w2.8 k2.4 w2.8 k2.4 w2.8"), (0.12, 0.37, 0.63, 0.88))
    u.front(ring[3], ring[0], stack(g, n, h, "x3 w3 x3", "x3 w3 x3"), (0.8,))
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.0, "plaster")
    for x in (-8, 8):
        hut(k, level, x, 1.6, 2.8, 4.4, y, 2.6, "plaster", 2, "b")
    if not level:
        for x in (-14.2, -2.4, 1.2):
            tank(k, x, y, -3.6, 0.55, 1.3)
    return y


def corner5(k, level):
    """Corner of two streets: the covered walk turns with a cut corner."""
    n, h, g, a, c = 5, 3.1, 3.8, 8.0, 3.2
    u = House(k, level, "tile-grey", 53, "tile-ivory", closed=0.5)
    ring = [(-a, a), (a - c, a), (a, a - c), (a, -a), (-a, -a)]
    arcade(k, level, u, ring, [0, 2], g, h, columns=4.4)
    with k.wall(ring[1], ring[2]):
        e = c * 2**0.5
        k.flat(0, e, g - 0.55, g, 0, "tile-grey")
        k.box(e / 2 - 0.35, e / 2 + 0.35, 0, g - 0.55, -0.7, 0, "tile-grey", "dt")
    up = lambda bays: [(g + i * h, h, bays) for i in range(n - 1)]  # noqa: E731
    u.front(ring[0], ring[1], up("w3 b4.6 b4.6"), (0.25,))
    u.front(ring[1], ring[2], up("W3"))
    u.front(ring[2], ring[3], up("b4.6 b4.6 w3"), (0.75,))
    u.front(ring[3], ring[4], stack(g, n, h, "S3 d2.4 w3 w3", "w2.8 k2.4 s2.4 b3.6 w2.8"), (0.2, 0.47))
    u.front(ring[4], ring[0], stack(g, n, h, "x10", "x4 k2.6 w3 x5"), (0.5,))
    if not level:
        signs(k, u, (-a + 7.0,), (g + 0.2,), a + 1.15)
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.1, "tile-grey")
    hut(k, level, -4.2, -4.4, 4.6, 3.4, y, 2.8, "tile-grey", 2)
    lean_to(k, level, -0.8, 6.8, -7.2, -1.2, y, 2.4, 2.9, "galvanised", "tile-ivory", fall="f")
    return y


def town3(k, level):
    """Three storeys for one family each, two in a pair, with a terrace on the roof."""
    w, d, n, h, g = 12.4, 11.0, 3, 3.1, 3.2
    u = House(k, level, "tile-ivory", 61, "tile-clay", closed=0.15, grilles=0.4, hoods=0.7)
    ring = rectangle(w, d)
    u.front(ring[0], ring[1], stack(g, n, h, "S3.6 d2 d2 S3.6", "b3.8 w2.4 w2.4 b3.8"), (0.5,))
    u.front(ring[1], ring[2], stack(g, n, h, "x3 w3 x3", "x3 k2.6 w3"), ())
    u.front(ring[2], ring[3], stack(g, n, h, "w3 d2 d2 w3", "w3 k2.4 k2.4 w3"), (0.28, 0.72))
    u.front(ring[3], ring[0], stack(g, n, h, "x9", "w3 x3 x3"), (0.7,))
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.0, "tile-ivory", "tile-clay", tone=0.9)
    for s in (-1, 1):
        hut(k, level, s * 2.3, -2.6, 4.4, 4.4, y, 2.6, "tile-ivory", 1)
    return y


def lift7(k, level):
    """Seven storeys with a lift, the top one set back."""
    w, d, n, h, g = 24.0, 15.6, 7, 3.2, 4.2
    u = House(k, level, "tile-sand", 71, "plaster", closed=0.25, grilles=0.06, coolers=0.2, hoods=0.1)
    ring = rectangle(w, d)
    arcade(k, level, u, ring, [0], g, h, 3.8, 6.0)
    up = [(g + i * h, h, "w2.9 b4.4 w2.9 s2.2 w2.9 b4.4 w2.9") for i in range(n - 2)]
    u.front(ring[0], ring[1], up)
    u.front(ring[1], ring[2], stack(g, n - 1, h, "x10", "w2.8 k2.4 x1.6 w2.8"), (0.55,))
    u.front(ring[2], ring[3], stack(g, n - 1, h, "S4 d2.4 w3 w3 S4", "w2.8 r3.4 k2.4 s2.2 k2.4 r3.4 w2.8"), (0.36, 0.64))
    u.front(ring[3], ring[0], stack(g, n - 1, h, "x10", "w2.8 x1.6 k2.4 w2.8"), (0.45,))
    y = g + (n - 2) * h
    parapet(k, level, ring, y, 1.1, "tile-sand", cap="plaster")
    top = rectangle(w - 5.4, d - 5.2, 0, -1.2)
    for i in range(4):
        u.front(top[i], top[(i + 1) % 4], [(y, h, ("W3 w3 w3 W3", "w3 w3", "w3 w3 w3 w3", "w3 w3")[i])])
    y += h
    parapet(k, level, top, y, 0.8, "tile-sand", cap="plaster")
    hut(k, level, 0, -2.4, 6.2, 4.0, y, 3.2, "tile-sand", 3)
    return y


def lift12(k, level):
    """Twelve storeys, the plan notched so that every room has a window."""
    h, n, g, a, b, c = 3.15, 12, 4.4, 13.0, 8.6, 1.5
    u = House(k, level, "tile-clay", 83, "tile-ivory", closed=0.0, grilles=0.0, coolers=0.0, hoods=0.0, plain=True)
    ring = [(-a, b), (-3.4, b), (-3.4, b - c), (3.4, b - c), (3.4, b), (a, b), (a, -b), (-a, -b)]
    both = "r3.9 w2.7 w2.7"
    first = "S3 S3 S3"
    up = lambda bays, ground: stack(g, n, h, ground, bays)  # noqa: E731
    u.front(ring[0], ring[1], up(both, first))
    u.front(ring[1], ring[2], [(0, g + (n - 1) * h, "x1")])
    u.front(ring[2], ring[3], up("w3.2 w3.2", "d3 d3"))
    u.front(ring[3], ring[4], [(0, g + (n - 1) * h, "x1")])
    u.front(ring[4], ring[5], up("w2.7 w2.7 r3.9", first))
    u.front(ring[5], ring[6], up("w2.9 k2.4 w2.9 x1.4 w2.9", "x3 x3 x3"))
    u.front(ring[6], ring[7], up("w2.7 r3.4 k2.6 s2.6 k2.6 r3.4 w2.7", "S3 w3 d3 w3 S3"))
    u.front(ring[7], ring[0], up("w2.9 x1.4 w2.9 k2.4 w2.9", "x3 x3 x3"))
    y = g + (n - 1) * h
    if not level:
        # Bands of stone every third storey.
        for i in (0, 3, 6, 9):
            v = g + i * h
            for e in (0, 4, 5, 6, 7):
                p, q = ring[e], ring[(e + 1) % 8]
                with k.wall(p, q):
                    m = float(np.hypot(q[0] - p[0], q[1] - p[1]))
                    k.box(0, m, v - 0.18, v + 0.12, 0, 0.1, "tile-ivory", "dblr")
    parapet(k, level, ring, y, 1.3, "tile-clay", cap="tile-ivory")
    core = rectangle(11.5, 7.2, 0, -1.6)
    for i in range(4):
        u.front(core[i], core[(i + 1) % 4], [(y, 3.6, ("v3 v3 v3", "x3", "v3 v3 v3", "x3")[i])])
    parapet(k, level, core, y + 3.6, 0.8, "tile-clay", cap="tile-ivory")
    if not level:
        for x in (-3.6, -1.9):
            tank(k, x, y + 3.6, -1.6, 0.7, 1.6)
        k.box(1.2, 4.2, y + 3.6, y + 5.4, -3.4, -0.4, "concrete")
    return y


def lift14(k, level):
    """Fourteen storeys on a cross-shaped plan, four flats on each."""
    h, n, g, a, c = 3.1, 14, 4.4, 10.4, 3.0
    u = House(k, level, "tile-ivory", 97, "tile-grey", closed=0.0, grilles=0.0, coolers=0.0, hoods=0.0, plain=True)
    m = a - c
    ring = [(-m, a), (m, a), (m, m), (a, m), (a, -m), (m, -m), (m, -a), (-m, -a), (-m, -m), (-a, -m), (-a, m), (-m, m)]
    sides = ("r3.6 w2.5 w2.5 r3.6", "w3", "w3", "w2.8 k2.4 w2.8 w2.8", "w3", "w3", "w2.8 r3.4 r3.4 w2.8", "w3", "w3", "w2.8 w2.8 k2.4 w2.8", "w3", "w3")
    first = ("S3 d3 d3 S3", "x3", "x3", "x3 x3", "x3", "x3", "S3 w3 w3 S3", "x3", "x3", "x3 x3", "x3", "x3")
    for i in range(12):
        s = stack(g, n, h, first[i], sides[i])
        u.front(ring[i], ring[(i + 1) % 12], s)
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.2, "tile-ivory", cap="tile-grey")
    hut(k, level, 0, 0, 9.0, 7.0, y, 4.2, "tile-ivory", 3)
    if not level:
        for x, z in ((-5.5, 7.2), (5.5, 7.2), (-5.5, -7.2), (5.5, -7.2)):
            k.box(x - 1.4, x + 1.4, y + 2.4, y + 2.7, z - 2.2, z + 2.2, "tile-grey", "")
            for sx in (-1.1, 1.1):
                k.box(x + sx - 0.15, x + sx + 0.15, y, y + 2.4, z - 0.15, z + 0.15, "tile-ivory", "dt")
    return y


def tower22(k, level):
    """One of the few high houses: twenty-two storeys with a stepped top."""
    h, n, g, a, b = 3.25, 22, 5.2, 13.0, 11.0
    u = House(k, level, "tile-grey", 101, "tile-sand", closed=0.0, grilles=0.0, coolers=0.0, hoods=0.0)
    low, high = n - 4, 3

    def walls(ring, y, count, bays, ground=None):
        for i in range(4):
            p, q = ring[i], ring[(i + 1) % 4]
            width = float(np.hypot(q[0] - p[0], q[1] - p[1]))
            with k.wall(p, q):
                y1 = y + count * h
                k.flat(0, width, y, y1, 0, "tile-grey")
                cols = bays[i % 2]
                step = width / cols
                for c in range(cols):
                    u0, u1 = c * step, (c + 1) * step
                    deep = c % 3 == 1
                    if level:
                        k.flat(u0 + 0.45, u1 - 0.45, y + 0.6, y1 - 0.5, 0.06, "glass" if deep else "grey", 0.85 if deep else 1)
                        continue
                    if deep:
                        k.flat(u0 + 0.35, u1 - 0.35, y + 0.4, y1 - 0.3, 0.02, "glass", 0.72)
                        for s in range(count):
                            v = y + s * h
                            k.box(u0 + 0.25, u1 - 0.25, v - 0.1, v + 1.0, 0, 0.7, "tile-sand", "dblr")
                    else:
                        for s in range(count):
                            v = y + s * h
                            k.flat(u0 + 0.6, u1 - 0.6, v + 0.85, v + 2.5, 0.03, "glass", 0.8)
                if not level:
                    for c in range(cols + 1):
                        e = min(max(0, c * step - 0.16), width - 0.32)
                        k.box(e, e + 0.32, y, y1 + 0.4, 0, 0.24, "tile-sand", "dbt")

    ring = rectangle(2 * a, 2 * b)
    k.box(-a, a, 0, g, -b, b, "tile-sand", "dt")
    for i in range(4):
        p, q = ring[i], ring[(i + 1) % 4]
        with k.wall(p, q):
            width = float(np.hypot(q[0] - p[0], q[1] - p[1]))
            k.flat(0.8, width - 0.8, 0.1, g - 0.9, 0.05, "glass", 0.75)
    walls(ring, g, low, (7, 6))
    y = g + low * h
    parapet(k, level, ring, y, 1.2, "tile-sand")
    top = rectangle(2 * a - 6, 2 * b - 5.6)
    walls(top, y, high, (5, 4))
    y += high * h
    parapet(k, level, top, y, 1.4, "tile-sand")
    k.box(-5, 5, y, y + 4.5, -4, 4, "tile-grey")
    if not level:
        for x in (-6.8, 6.8):
            k.box(x - 0.9, x + 0.9, y, y + 1.6, -3, 3, "galvanised")
    return y


def office10(k, level):
    """Offices above shops on a main road: ribbons of glass, machines on the roof."""
    w, d, n, h, g = 27.0, 18.6, 10, 3.6, 4.8
    u = House(k, level, "white-matte", 113, "grey", depth=0.18, hoods=0, grilles=0, coolers=0)
    ring = rectangle(w, d)
    arcade(k, level, u, ring, [0], g, h, 4.0, 6.8)
    u.front(ring[0], ring[1], [(g + i * h, h, "o6 o6 o6 o6") for i in range(n - 1)])
    u.front(ring[1], ring[2], stack(g, n, h, "x10", "o5 x1.4 o5 o5"))
    u.front(ring[2], ring[3], stack(g, n, h, "S3 d2 x3 S3", "o5 w2.5 x3 w2.5 o5"))
    u.front(ring[3], ring[0], stack(g, n, h, "x10", "x8 v2 v2 x8"))
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.3, "white-matte")
    hut(k, level, -6.5, -3.2, 9.0, 7.0, y, 4.0, "grey", 0)
    for x in (3.6, 7.0, 10.4):
        if level:
            k.box(x - 1.2, x + 1.2, y, y + 2.6, -4.4, -1.8, "galvanised")
            continue
        k.box(x - 1.35, x + 1.35, y + 0.3, y + 2.0, -4.6, -1.7, "galvanised")
        k.turned([(1.15, y + 2.0), (1.15, y + 2.7), (1.02, y + 2.7), (1.02, y + 2.35), (0, y + 2.35)], ["galvanised", "galvanised", "galvanised", "graphite"], 12, (x, 0, -3.1))
    if not level:
        for z in (3.4, 4.0, 4.6):
            k.box(-2, 11.5, y + 0.35, y + 0.55, z, z + 0.22, "galvanised")
    return y


def school4(k, level):
    """A school: class rooms behind open corridors, one room deep."""
    w, d, n, h, g = 60.0, 11.4, 4, 3.6, 3.7
    u = House(k, level, "tile-sand", 127, "tile-clay", hoods=0.0, grilles=0.0, coolers=0.0)
    ring = rectangle(w, d)
    u.front(ring[0], ring[1], stack(g, n, h, " ".join(["c4.4"] * 13), " ".join(["c4.4"] * 13)))
    u.front(ring[1], ring[2], stack(g, n, h, "x5 d3", "x5 w3"))
    back = " ".join(["o4.4"] * 6 + ["s3"] + ["o4.4"] * 6)
    u.front(ring[2], ring[3], stack(g, n, h, back, back), (0.15, 0.46, 0.54, 0.85))
    u.front(ring[3], ring[0], stack(g, n, h, "d3 x5", "w3 x5"))
    y = g + (n - 1) * h
    parapet(k, level, ring, y, 1.1, "tile-clay", cap="tile-clay")
    for x in (-26.6, 0, 26.6):
        hut(k, level, x, -1.6, 6.2, 5.6, y, 3.0, "tile-sand", 2 if x else 0)
    return y


HOUSES = {  # plan (width along the street, depth), storeys, where a thing may stand on its roof
    "walk4": (walk4, (17.4, 12.0), 4, ((5.4, -1.4), (0.2, 3.4))),
    "walk5": (walk5, (21.6, 13.2), 5, ((-6.6, 1.6), (6.4, 4.2))),
    "slim5": (slim5, (8.8, 14.2), 5, ((1.2, 3.8), (-2.4, -4.8))),
    "row4": (row4, (32.0, 10.8), 4, ((-12.6, 0.8), (12.6, 0.2))),
    "corner5": (corner5, (16.0, 16.0), 5, ((-3.8, 3.2), (3.2, 2.6))),
    "town3": (town3, (12.4, 11.0), 3, ((-3.0, 2.6), (3.0, 2.6))),
    "lift7": (lift7, (24.0, 15.6), 7, ((6.6, -1.6), (-6.6, -1.2))),
    "lift12": (lift12, (26.0, 17.2), 12, ((-9.2, 0.6), (9.2, 0.6))),
    "lift14": (lift14, (20.8, 20.8), 14, ((-7.2, 0.0), (7.2, 0.0))),
    "tower22": (tower22, (26.0, 22.0), 22, ((0.0, 6.4), (0.0, -6.4))),
    "office10": (office10, (27.0, 18.6), 10, ((2.2, 5.6), (8.6, 1.4))),
    "school4": (school4, (60.0, 11.4), 4, ((-13.0, 0.6), (13.0, 0.6))),
}


class Atlas:
    """The one texture of the city: swatches of the finishes, and pictures of every front.

    The far level of a house is a box with the pictures of its own near level on it, so that
    the rhythm of windows and balconies stays the same when the levels change.
    """

    SIZE, STRIP = 1024, 32

    def __init__(self, *keys):
        n = self.SIZE
        self.names = list(keys)
        self.base = np.full((n, n, 3), 200, np.uint8)
        orm = np.zeros((64, 64, 3), np.uint8)
        orm[:] = (255, 166, 0)
        for i, key in enumerate(self.names):
            colour, rough, metal = t.FINISHES[key]
            self.base[: self.STRIP, i * 32 : i * 32 + 32] = colour
            orm[:2, i * 2 : i * 2 + 2] = (255, round(rough * 255), round(metal * 255))
        self.image = f.image("city-base", self.base)
        self.material = f.material("city", base=self.image, orm=f.image("city-orm", orm))
        self.places = {}

    def uv(self, key):
        return ((self.names.index(key) + 0.5) / 32, 1 - 0.5 / 32)

    def photograph(self, houses):
        """Takes the four fronts and the roof of every near house, lit evenly, with its shade."""
        scene = bpy.context.scene
        flat = bpy.data.materials.new("flat")
        flat.use_nodes = True
        nodes, links = flat.node_tree.nodes, flat.node_tree.links
        nodes.clear()
        picture, shade = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeVertexColor")
        picture.image, shade.layer_name = self.image, "shade"
        mix, light, out = nodes.new("ShaderNodeMix"), nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeOutputMaterial")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs[0].default_value = 1
        links.new(picture.outputs["Color"], mix.inputs[6])
        links.new(shade.outputs["Color"], mix.inputs[7])
        links.new(mix.outputs[2], light.inputs["Color"])
        links.new(light.outputs[0], out.inputs["Surface"])
        scene.view_layers[0].material_override = flat
        scene.view_settings.view_transform = "Standard"
        scene.cycles.samples, scene.cycles.use_denoising = 16, False
        camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
        camera.data.type, camera.data.clip_end = "ORTHO", 110
        scene.collection.objects.link(camera)
        scene.camera = camera
        shots = []
        for name, ob in houses.items():
            (w, d), n = HOUSES[name][1:3]
            high = FAR[name][0]
            # Pixels to the metre; the high houses never come close.
            scale = 6.0 if n <= 5 and w < 50 else 5.0 if n <= 7 else 4.0
            c = Vector((ob.location.x, 0, high / 2))
            for side, (dx, dy, dz), wide, tall in (
                ("s", (0, -1, 0), w, high), ("e", (1, 0, 0), d, high), ("n", (0, 1, 0), w, high), ("w", (-1, 0, 0), d, high), ("t", (0, 0, 1), w, d),
            ):
                v = Vector((dx, dy, dz))
                # The other rows of the line-up stand aside.
                c.x = (bpy.data.objects[name + "-bare"] if side == "t" else ob).location.x
                camera.location = c + v * 70
                camera.rotation_euler = (-v).to_track_quat("-Z", "Y").to_euler() if side != "t" else (0, 0, 0)
                camera.data.ortho_scale = max(wide, tall)
                scene.render.resolution_x, scene.render.resolution_y = max(8, round(wide * scale)), max(8, round(tall * scale))
                path = f.WORK / "city-front.png"
                scene.render.filepath = str(path)
                bpy.ops.render.render(write_still=True)
                shots.append((name, side, np.asarray(Image.open(path).convert("RGB")).copy()))
        scene.view_layers[0].material_override = None
        bpy.data.objects.remove(camera)
        # Shelves, the highest first, with the edge repeated around each picture.
        x, y, row, n = 0, self.STRIP + 2, 0, self.SIZE
        for name, side, a in sorted(shots, key=lambda q: -q[2].shape[0]):
            h, w = a.shape[:2]
            if x + w + 4 > n:
                x, y, row = 0, y + row, 0
            if y + h + 4 > n:
                raise ValueError("the pictures of the houses do not fit")
            self.base[y : y + h + 4, x : x + w + 4] = np.pad(a, ((2, 2), (2, 2), (0, 0)), "edge")
            self.places[name, side] = ((x + 2.5) / n, 1 - (y + h + 1.5) / n, (x + w + 1.5) / n, 1 - (y + 2.5) / n)
            x, row = x + w + 4, max(row, h + 4)
        print(f":: pictures fill {(y + row) / n:.0%} of the texture")
        Image.fromarray(self.base).save(f.WORK / "city-base.png")
        self.image.reload()


def far(k, name, colours):
    """A box with the pictures of the house, and the largest thing on its roof."""
    _, (w, d), _, _ = HOUSES[name]
    y, (x, z, hw, hd, hh) = FAR[name]
    skin = {"walk5": "tile-ivory", "slim5": "tile-clay", "row4": "plaster", "corner5": "tile-grey", "town3": "tile-ivory", "lift12": "tile-clay", "lift14": "tile-ivory", "tower22": "tile-grey", "office10": "white-matte"}.get(name, "tile-sand")
    ring = rectangle(w, d)

    def uv(side, u0=0.0, v0=0.0, u1=1.0, v1=1.0):
        a, b, c, e = colours.places[name, side]
        return [(a + (c - a) * u, b + (e - b) * v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]

    for i, side in enumerate("senw"):
        (ax, az), (bx, bz) = ring[i], ring[(i + 1) % 4]
        k.face([(ax, 0, az), (bx, 0, bz), (bx, y, bz), (ax, y, az)], skin, 1, None, uv(side))
    # The roof lies below its parapet.
    r = y - 1.0
    k.face([(ring[0][0], r, ring[0][1]), (ring[1][0], r, ring[1][1]), (ring[2][0], r, ring[2][1]), (ring[3][0], r, ring[3][1])], skin, 1, None, uv("t"))
    x0, x1, z0, z1 = x - hw / 2, x + hw / 2, z - hd / 2, z + hd / 2
    k.box(x0, x1, r, y + hh, z0, z1, skin, "dt", 0.94)
    part = uv("t", (x0 + w / 2) / w, (d / 2 - z1) / d, (x1 + w / 2) / w, (d / 2 - z0) / d)
    k.face([(x0, y + hh, z1), (x1, y + hh, z1), (x1, y + hh, z0), (x0, y + hh, z0)], skin, 1, None, part)


# These stand on the avenues, well away from every camera. Their near level is built for the
# pictures of the far level only; the middle level is the finest that is shipped.
DISTANT = ("lift12", "lift14", "tower22", "office10")

FAR = {  # height with parapet; the biggest thing on the roof: x, z, width, depth, height
    "walk4": (13.45, (-2.6, -2.2, 9.0, 6.4, 1.9)), "walk5": (17.0, (4.6, -2.2, 11.0, 7.2, 2.1)),
    "slim5": (16.7, (0.4, -2.6, 6.6, 7.2, 1.8)), "row4": (13.1, (0, 1.4, 19.0, 4.0, 2.4)),
    "corner5": (17.3, (-0.6, -4.4, 12.0, 5.2, 1.8)), "town3": (10.4, (0, -2.6, 9.0, 4.4, 1.6)),
    "lift7": (21.3, (0, -1.2, 18.6, 10.4, 4.0)), "lift12": (40.4, (0, -1.6, 11.5, 7.2, 3.1)),
    "lift14": (45.9, (0, 0, 9.0, 7.0, 3.6)), "tower22": (65.1, (0, 0, 20.0, 16.4, 10.0)),
    "office10": (38.5, (-1.0, -3.2, 20.0, 6.0, 2.6)), "school4": (15.6, (0, -1.6, 59.0, 5.6, 1.9)),
}


# ── Small things for roofs, instanced on their own ─────────────────────────────
def top_shed(k, level):
    """A room added on top, with a roof of ribbed sheet."""
    lean_to(k, level, -2.6, 2.6, -2.0, 2.0, 0, 2.3, 2.8, "white-matte", "grey")
    if not level:
        k.box(-2.2, -1.4, 0, 0.56, 2.05, 2.4, "white-matte", "db")


def top_shed_b(k, level):
    """The same habit with a pitched roof and darker sheet."""
    k.box(-3.0, 3.0, 0, 2.4, -1.8, 1.8, "tile-sand", "dt")
    n = 1 if level else 8
    for i in range(n):
        a, b, tone = -3.25 + 6.5 * i / n, -3.25 + 6.5 * (i + 1) / n, 1 if i % 2 else 0.93
        k.face([(a, 2.3, 2.1), (b, 2.3, 2.1), (b, 3.2, 0), (a, 3.2, 0)], "galvanised", tone)
        k.face([(b, 2.3, -2.1), (a, 2.3, -2.1), (a, 3.2, 0), (b, 3.2, 0)], "galvanised", tone)
    for s in (-1, 1):
        q = [(s * 3.0, 2.4, 1.8 * s), (s * 3.0, 2.4, -1.8 * s), (s * 3.0, 3.15, 0)]
        k.face(q, "tile-sand", 0.95)
    if not level:
        for i in range(4):
            k.flat(-2.7 + i * 1.4, -1.5 + i * 1.4, 0.95, 2.05, 1.82, "glass", 0.8 + 0.07 * (i % 3))


def top_tanks(k, level):
    """Two water tanks beside each other with their pump."""
    if level:
        k.box(-1.5, 1.5, 0.4, 2.3, -0.65, 0.65, "stainless")
        return
    tank(k, -0.8, 0, 0, 0.66, 1.6)
    tank(k, 0.8, 0, 0, 0.66, 1.6)
    k.box(1.8, 2.3, 0, 0.45, -0.25, 0.25, "grey")
    k.box(-0.8, 2.0, 0.12, 0.2, 0.72, 0.8, "stainless", "d")


def top_frame(k, level):
    """A steel frame with climbing plants, plant boxes below."""
    if level:
        k.box(-2.0, 2.0, 0, 0.9, -1.4, 1.4, "leaf")
        return
    for x in (-2, 0, 2):
        for z in (-1.4, 1.4):
            k.box(x - 0.04, x + 0.04, 0, 2.3, z - 0.04, z + 0.04, "galvanised", "dt")
        k.box(x - 0.04, x + 0.04, 2.3, 2.38, -1.6, 1.6, "galvanised")
    for i in range(5):
        z = -1.4 + i * 0.7
        k.box(-2.2, 2.2, 2.38, 2.44, z - 0.03, z + 0.03, "galvanised", "d")
    r = random.Random(5)
    for z in (-1.7, 1.75):
        k.box(-2.0, 1.6, 0, 0.4, z - 0.25, z + 0.25, "concrete-dark")
        leaves(k, r, (-0.2, 0.62, z), (1.9, 0.34, 0.3), 26, 0.3)
    leaves(k, r, (-1.0, 2.5, -0.5), (1.2, 0.16, 0.9), 22, 0.34)


def top_units(k, level):
    """A row of outdoor units on a low rail."""
    if level:
        k.box(-1.6, 1.6, 0, 0.9, -0.2, 0.2, "white-matte")
        return
    for x in (-1.5, 1.5):
        k.box(x - 0.05, x + 0.05, 0, 0.2, -0.3, 0.3, "galvanised")
    h = House(k, 0, "white-matte", 3)
    for i in range(3):
        h.cooler(-1.1 + i * 1.05, 0.2, -0.16)
        k.box(-1.5 + i * 1.05, -0.7 + i * 1.05, 0.2, 0.76, -0.17, -0.16, "white-matte", "dftlr")


def cooler(k, level):
    """One outdoor unit, its back on the wall, for fronts that need more of them."""
    House(k, 0, "white-matte", 3).cooler(0, 0, 0.02)


TOPS = {"top-shed": top_shed, "top-shed-b": top_shed_b, "top-tanks": top_tanks, "top-frame": top_frame, "top-units": top_units}
# How far each reaches from its middle: to both sides, to its back and to its front.
REACHES = {"top-shed": (2.85, 2.25, 2.45), "top-shed-b": (3.25, 2.1, 2.1), "top-tanks": (2.3, 0.7, 0.8), "top-frame": (2.2, 1.95, 2.0), "top-units": (1.65, 0.3, 0.3)}


def fitting(house, spot):
    """Numbers of the things that stay inside the parapet at one of the two places on a roof."""
    _, (w, d), _, spots = HOUSES[house]
    x, z = spots[spot]
    out = []
    for i, (side, back, front) in enumerate(REACHES.values()):
        north, south = (front, back) if spot else (back, front)
        if abs(x) + side <= w / 2 - 0.15 and z + south <= d / 2 - 0.15 and z - north >= 0.15 - d / 2:
            out.append(i + 1)
    return out


# ── Trees ──────────────────────────────────────────────────────────────────────
def leaves(k, r, centre, radii, count, size, finishes=("leaf", "leaf", "leaf-dark"), low=-0.75):
    """Tufts of leaves around a crown: small faces that lean away from it, lit like its surface."""
    c, q = np.asarray(centre, float), np.asarray(radii, float)
    for i in range(count):
        y = 1 - (i + 0.5) * (1 - low) / count
        a = i * 2.39996 + r.uniform(-0.3, 0.3)
        s = np.sqrt(max(0, 1 - y * y))
        n = np.array([s * np.cos(a), y, s * np.sin(a)])
        p = c + n * q * r.uniform(0.86, 1.1)
        tuft(k, r, p, n / q, size, finishes, 0.74 + 0.26 * (y + 1) / 2)


def tuft(k, r, p, out, size, finishes=("leaf", "leaf", "leaf-dark"), tone=1.0, lean=0.55):
    """One small face that leans away from the surface it grows on, and is lit like that surface."""
    out = np.asarray(out, float) / np.linalg.norm(out)
    up = out + np.array([r.uniform(-1, 1), r.uniform(-0.6, 0.9), r.uniform(-1, 1)]) * lean
    up /= np.linalg.norm(up)
    u = np.cross(up, [r.uniform(-1, 1), 1.0, r.uniform(-1, 1)])
    u /= np.linalg.norm(u)
    v = np.cross(up, u)
    m = size * r.uniform(0.7, 1.25)
    b = m * r.uniform(0.5, 0.85)
    pts = [p - u * m, p - v * b, p + u * m, p + v * b]
    if np.cross(pts[1] - pts[0], pts[2] - pts[0]) @ up < 0:
        pts = pts[::-1]
    k.face(pts, r.choice(finishes), r.uniform(0.9, 1.06) * tone, [out * 0.8 + UP * 0.35] * 4)


def blob(k, r, centre, radii, finish, tone=0.82, rough=0.14, crumpled=0.55):
    """An uneven body inside a crown, so that one does not look through it, or a whole crown seen from afar."""
    g = (1 + 5**0.5) / 2
    v = [(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]
    fs = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = [np.array(p) / np.linalg.norm(p) for p in v]
    out, seen = [], {}

    def mid(a, b):
        key = (min(a, b), max(a, b))
        if key not in seen:
            seen[key] = len(v)
            m = v[a] + v[b]
            v.append(m / np.linalg.norm(m))
        return seen[key]

    for a, b, c in fs:
        x, y, z = mid(a, b), mid(b, c), mid(c, a)
        out += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
    fs = out
    s = [1 + r.uniform(-rough, rough) for _ in v]
    q = np.asarray(radii, float)
    for a, b, c in fs:
        pts = [np.asarray(centre) + v[i] * q * s[i] for i in (a, b, c)]
        n = [v[i] / q for i in (a, b, c)]
        if np.cross(pts[1] - pts[0], pts[2] - pts[0]) @ (v[a] + v[b] + v[c]) < 0:
            pts, n = pts[::-1], n[::-1]
        light = np.array([m[1] / np.linalg.norm(m) for m in n])
        # Crumpled like foliage, not smooth like a ball.
        flat = np.cross(pts[1] - pts[0], pts[2] - pts[0])
        flat /= np.linalg.norm(flat)
        n = [m / np.linalg.norm(m) * (1 - crumpled) + flat * crumpled for m in n]
        if crumpled > 0.5:
            k.face(pts, finish, tone * (0.86 + 0.14 * float(light.mean())) * r.uniform(0.84, 1.08), n)
        else:
            k.face(pts, finish, tone * (0.86 + 0.14 * light) * r.uniform(0.95, 1.03), n)


def tree(k, seed, high, spread, clear, lobes, count, size, level=0, finishes=("leaf", "leaf", "leaf", "leaf-dark")):
    """A broad-leaved street tree: trunk, limbs, and a crown of several uneven masses."""
    r = random.Random(seed)
    crown = high - clear
    top = np.array([r.uniform(-0.1, 0.1) * spread, clear + crown * 0.35, r.uniform(-0.1, 0.1) * spread])
    thick = 0.016 * high + 0.05
    masses = []
    for i in range(lobes):
        a = i * 2.4 + r.uniform(-0.4, 0.4)
        t_ = (i + 0.5) / lobes
        rad = spread * 0.5 * (0.62 if i else 0.0) * r.uniform(0.8, 1.15)
        y = clear + crown * (0.36 + 0.36 * (1 - t_) + r.uniform(-0.06, 0.06)) if i else high - crown * 0.36
        m = spread * 0.5 * r.uniform(0.46, 0.6) * (1.1 if i == 0 else 1)
        masses.append((np.array([rad * np.cos(a), y, rad * np.sin(a)]), np.array([m, m * r.uniform(0.62, 0.8), m])))
    if level == 2:
        c = np.array([0, clear + crown * 0.52, 0])
        k.tube([(0, 0, 0), (0, clear + crown * 0.2, 0)], thick, "bark", 3, False)
        blob(k, r, c, (spread * 0.49, crown * 0.5, spread * 0.49), finishes[0], 0.94, 0.13, 0.15)
        return
    if level == 1:
        k.tube([(0, 0, 0), (0, clear + crown * 0.3, 0)], thick, "bark", 4, False)
        for c, q in masses[: max(3, lobes // 2 + 1)]:
            blob(k, r, c, q, "leaf", 0.92, 0.14, 0.3)
            leaves(k, r, c, q * 0.98, 34, size * 1.5, finishes)
        return
    k.tube([(0, 0, 0), (top[0] * 0.3, clear * 0.55, top[2] * 0.3), tuple(top)], thick, "bark", 7, False)
    for c, q in masses[1:]:
        a = top * 0.75 + np.array([0, clear * 0.12, 0])
        k.tube([tuple(a), tuple((a + c) / 2 + np.array([0, -0.15, 0])), tuple(c)], thick * 0.45, "bark", 5, False)
    for c, q in masses:
        blob(k, r, c, q * 0.95, "leaf", 0.86, 0.16, 0.4)
        leaves(k, r, c, q, max(8, round(count * (q[0] / masses[0][1][0]) ** 2)), size, finishes)


TREES = {
    # seed, height, spread, height of the clear trunk, masses, tufts per mass, size of a tuft
    "tree-a": (5, 8.0, 6.4, 2.3, 6, 170, 0.2),
    "tree-b": (12, 6.2, 4.4, 1.9, 4, 150, 0.18),
}


# ── Layout ─────────────────────────────────────────────────────────────────────
# Drawn on a straight grid (u east, v south) that is the ground of the neighbourhood around
# the home, and bends by a few degrees further out, as the districts of a real town do.
CENTRE = (-70.0, 0.0)
FULL, RIM = 330.0, 900.0  # every plot is built on within the first radius, none beyond the second
INNER = 345.0  # radius of the ground with kerbs and markings
STREET = [(-66.2, -62.0, 50.0, 59.0), (-214.5, 0.2, -66.2, 15.2)]  # ground of the package `street`
HOME, CELL, EXCHANGE = (t.layout[k]["building"] for k in ("home", "cell", "exchange"))

MAIN = {"lift7": 24, "office10": 20, "lift12": 18, "lift14": 12, "walk5": 18, "tower22": 3, "slim5": 5}
COLLECTOR = {"walk5": 38, "slim5": 12, "lift7": 18, "walk4": 16, "lift12": 5, "town3": 3}
INSIDE = {"walk4": 30, "slim5": 8, "row4": 30, "walk5": 20, "town3": 6, "lift7": 5, "lift12": 2}
TINTS = [(255, 255, 255), (250, 246, 238), (240, 240, 236), (244, 236, 226), (232, 236, 232), (236, 226, 218), (226, 226, 222), (247, 248, 250)]
TINT_WEIGHTS = (20, 20, 14, 14, 8, 8, 8, 8)


def bend(q, start, slope, run=160.0):
    """Nothing up to `start`, then a gentle curve into a straight line of the given slope."""
    s = np.maximum(0, np.asarray(q, float) - start)
    return slope * np.where(s < run, s * s / (2 * run), s - run / 2)


def warp(u, v):
    x = u + bend(v, 330, 0.12) + bend(-v, 350, 0.07)
    z = v - bend(u, 300, 0.09) + bend(-u, 460, 0.1)
    return x, z


def turned_by(u, v):
    """How far the grid is turned at a place, in degrees counter-clockwise from above."""
    e = 0.5
    (x0, z0), (x1, z1), (x2, z2) = warp(u, v), warp(u + e, v), warp(u, v + e)
    return float(np.degrees((np.arctan2(x2 - x0, z2 - z0) - np.arctan2(z1 - z0, x1 - x0)) / 2))


def bent(region, step=45.0):
    return shapely.transform(shapely.segmentize(region, step), lambda q: np.column_stack(warp(q[:, 0], q[:, 1]))).simplify(0.2)


class City:
    def __init__(self, seed=20261216):
        self.r = random.Random(seed)
        self.houses, self.trees, self.roads, self.open = [], [], [], []
        self.taken = []
        self.sights = self.lines_of_sight()

    # What the camera in the south-east looks at must stay in view.
    @staticmethod
    def lines_of_sight():
        points = [(x, 0.0, 0.5) for x in (-9, 0, 9)] + [(x, -1.0, 4.2) for x in range(-190, 6, 12)]
        points += [(x, 1.0, CELL["z"][1]) for x in CELL["x"]] + [(x, 1.0, EXCHANGE["z"][1]) for x in EXCHANGE["x"]]
        return [(p, np.radians(a)) for p in points for a in (8, 16, 24, 32, 40, 47)]

    def hidden(self, ring, high):
        """Whether a house of this height would stand in front of one of those things."""
        shape = shapely.Polygon(ring)
        for (x, y, z), a in self.sights:
            d = np.array([np.sin(a), np.cos(a)])
            line = shapely.LineString([(x, z), (x + d[0] * 420, z + d[1] * 420)])
            cut = line.intersection(shape)
            if cut.is_empty:
                continue
            near = min(np.hypot(q[0] - x, q[1] - z) for q in shapely.get_coordinates(cut))
            if y + near * np.tan(np.radians(24)) < high + 2:
                return True
        return False

    def road(self, u0, v0, u1, v1, kind):
        self.roads.append((u0, v0, u1, v1, kind))

    def share(self, u, v, block):
        """Whether something still stands here: the model thins out towards its rim."""
        x, z = warp(u, v)
        d = np.hypot(x - CENTRE[0], z - CENTRE[1])
        p = np.clip((RIM - d) / (RIM - FULL), 0, 1) ** 1.5
        return 0.55 * block + 0.45 * self.r.random() < p * 1.02

    def house(self, name, u, v, turn, block=0.0, force=False):
        _, (w, d), n, _ = HOUSES[name]
        ww, dd = (w, d) if turn % 180 == 0 else (d, w)
        ring = [(u - ww / 2, v - dd / 2), (u + ww / 2, v - dd / 2), (u + ww / 2, v + dd / 2), (u - ww / 2, v + dd / 2)]
        box = (ring[0][0] + 0.25, ring[0][1] + 0.25, ring[2][0] - 0.25, ring[2][1] - 0.25)
        for q in self.taken:
            if box[0] < q[2] and q[0] < box[2] and box[1] < q[3] and q[1] < box[3]:
                return False
        x, z = (float(c) for c in warp(u, v))
        home = np.hypot(x, z + 6)
        if not force:
            if n >= 12 and home < 190 or n >= 7 and home < 75:
                return False
            if self.hidden(ring, FAR[name][0] + FAR[name][1][4]):
                return False
            if not self.share(u, v, block):
                return True
        tops = 0
        for i in range(2):
            if self.r.random() < (0.55 if n <= 5 else 0.3):
                fit = fitting(name, i)
                tops += fit[self.r.randrange(len(TOPS)) % len(fit)] * 10**i
        self.houses.append(dict(
            type=name, x=x, z=z, turn=(turn + turned_by(u, v)) % 360, high=self.r.randrange(10),
            tint=self.r.choices(range(len(TINTS)), TINT_WEIGHTS)[0], tops=tops,
        ))
        self.taken.append((ring[0][0], ring[0][1], ring[2][0], ring[2][1]))
        return True

    def row(self, a, b, edge, side, mix, setback=1.3, corners=(False, False), block=0.0):
        """Houses side by side along an edge. `side` n, s, e, w: where their fronts look."""
        turn = {"s": 0, "e": 90, "n": 180, "w": 270}[side]
        out = {"s": 1, "e": 1, "n": -1, "w": -1}[side]

        def put(name, centre, extra=0):
            _, (w, d), _, _ = HOUSES[name]
            deep = edge - out * (setback + d / 2)
            return self.house(name, *((centre, deep) if side in "ns" else (deep, centre)), (turn + extra) % 360, block)

        at, end, last = a, b, None
        # The cut corner of the corner house lies at its front on the east; it is turned to suit.
        for which, here in enumerate(corners):
            if here and end - at > 24 and self.r.random() < 0.75:
                front_right = (which == 1) if side in "se" else (which == 0)
                low = side in "sw"
                extra = 0 if (front_right if side in "se" else not front_right) else 90 if False else 270
                del low
                c = at + 8.2 if which == 0 else end - 8.2
                if side in "nw":
                    extra = 0 if which == 0 else 270
                if put("corner5", c, extra):
                    at, end = (at + 16.4, end) if which == 0 else (at, end - 16.4)
        names, weights = list(mix), list(mix.values())
        rest = []
        while True:
            fits = [(n, w) for n, w in zip(names, weights) if HOUSES[n][1][0] <= end - at and not (n == last and HOUSES[n][2] > 5)]
            if not fits:
                break
            name = self.r.choices([q[0] for q in fits], [q[1] for q in fits])[0]
            rest.append((name, at))
            at += HOUSES[name][1][0] + (self.r.choice((0.05, 0.05, 0.1, 0.4, 2.2)) if HOUSES[name][2] <= 5 else self.r.uniform(1.5, 4.5))
            last = name
        spare = max(0, end - at) / max(1, len(rest))
        for i, (name, start) in enumerate(rest):
            c = start + HOUSES[name][1][0] / 2 + spare * (i + 0.5)
            if not put(name, c):
                for other in ("walk5", "walk4", "slim5", "town3"):
                    if HOUSES[other][1][0] <= HOUSES[name][1][0] + 0.1 and put(other, c):
                        break

    def park(self, u0, v0, u1, v1, spacing=8.5, edge=3.0):
        self.open.append(("park", u0, v0, u1, v1))
        n = int((u1 - u0) * (v1 - v0) / spacing**2)
        made = []
        for _ in range(n * 6):
            if len(made) >= n:
                break
            q = (self.r.uniform(u0 + edge, u1 - edge), self.r.uniform(v0 + edge, v1 - edge))
            if all(np.hypot(q[0] - m[0], q[1] - m[1]) > spacing * 0.72 for m in made):
                made.append(q)
        for u, v in made:
            self.tree(u, v)

    def tree(self, u, v, kind=None, size=None):
        x, z = (float(c) for c in warp(u, v))
        if np.hypot(x - CENTRE[0], z - CENTRE[1]) > FULL * 1.45 or any(a - 1 < x < c + 1 and b - 1 < z < d + 1 for a, b, c, d in STREET):
            return
        self.trees.append((kind if kind is not None else self.r.choice((0, 0, 1)), x, z, size or self.r.uniform(0.82, 1.25)))

    def school(self, u0, v0, u1, v1):
        """Class rooms on two sides of a sports field."""
        self.open.append(("school", u0, v0, u1, v1))
        self.house("school4", (u0 + u1) / 2, v1 - 8, 180)
        if u1 - u0 > 92:
            self.house("school4", u1 - 8, (v0 + v1) / 2 - 8, 270)
        for u in np.arange(u0 + 5, u1 - 4, 9):
            self.tree(u, v0 + 2.5)

    def fill(self, rect, sides):
        """A quarter between lanes: houses along its better streets, rows on lanes behind."""
        u0, v0, u1, v1 = rect
        r, block = self.r, self.r.random()
        x, z = warp((u0 + u1) / 2, (v0 + v1) / 2)
        if np.hypot(x - CENTRE[0], z - CENTRE[1]) > RIM + 90:
            return
        w, h = u1 - u0, v1 - v0
        kind = r.random()
        if min(w, h) > 60 and w > 76 and h < 150 and kind < 0.05 and u0 > 260:
            return self.school(u0, v0, u1, v1)
        if min(w, h) > 26 and max(w, h) < 120 and kind > 0.955:
            return self.park(u0, v0, u1, v1)
        for side in "nsew":
            cls = sides[side]
            if cls == "lane" or min(u1 - u0, v1 - v0) < 24:
                continue
            mix, deep = (MAIN, 23.0) if cls == "main" else (COLLECTOR, 15.5)
            a, b = (u0, u1) if side in "ns" else (v0, v1)
            # A way through to the lanes behind, every sixty metres or so.
            gaps, at = [], a
            while b - at > 100:
                at += r.uniform(48, 70)
                gaps.append(at)
                at += 5.5
            edge = {"n": v0, "s": v1, "e": u1, "w": u0}[side]
            start = a
            for g in [*gaps, b]:
                first, last_ = start == a, g == b
                self.row(start, g, edge, side, mix, 0.3 if cls == "main" else 0.8, (first, last_), block)
                if not last_:
                    inner = edge + {"n": deep, "w": deep, "s": -deep, "e": -deep}[side]
                    lo, hi = sorted((edge, inner))
                    self.road(*((g, lo, g + 5.5, hi) if side in "ns" else (lo, g, hi, g + 5.5)), "alley")
                start = g + 5.5
            if side == "n":
                v0 += deep + 2.5
            elif side == "s":
                v1 -= deep + 2.5
            elif side == "e":
                u1 -= deep + 2.5
            else:
                u0 += deep + 2.5
        self.strips((u0, v0, u1, v1), rect, block)

    def strips(self, rect, whole, block):
        u0, v0, u1, v1 = rect
        w, h = u1 - u0, v1 - v0
        if min(w, h) < 9.5:
            return
        # Rows run east and west as a rule: people like a front to the south.
        along = w > h * 0.75 if self.r.random() < 0.8 else w > h * 1.6
        across, length = (h, w) if along else (w, h)
        n = max(1, round((across + 5.5) / (31.5 + 5.5)))
        strip = (across - (n - 1) * 5.5) / n
        base, a0 = (v0, u0) if along else (u0, v0)
        for i in range(n):
            lo = base + i * (strip + 5.5)
            hi = lo + strip
            if i:
                q = (u0, lo - 5.5, u1, lo) if along else (lo - 5.5, v0, lo, v1)
                self.road(*q, "alley")
            # Now and then a lane crosses the row.
            pieces, at = [], a0
            if length > 120:
                c = a0 + length * self.r.uniform(0.4, 0.6)
                pieces = [(at, c - 2.5), (c + 2.5, a0 + length)]
                self.road(*((c - 2.5, lo, c + 2.5, hi) if along else (lo, c - 2.5, hi, c + 2.5)), "alley")
            else:
                pieces = [(at, a0 + length)]
            for a, b in pieces:
                if self.r.random() < 0.035 and b - a < 70 and strip > 24:
                    self.park(*((a, lo, b, hi) if along else (lo, a, hi, b)), 7.5, 2.0)
                    continue
                self.row(a, b, hi, "s" if along else "e", INSIDE, 1.4, (False, False), block)
                if strip > 23.5:
                    self.row(a, b, lo, "n" if along else "w", INSIDE, 1.4, (False, False), block)

    def quarter(self, rect, sides, limit=175.0):
        """Cuts a large block by lanes until its pieces are of a size that people walk through."""
        u0, v0, u1, v1 = rect
        w, h = u1 - u0, v1 - v0
        if max(w, h) <= limit:
            return self.fill(rect, sides)
        wide, f_ = self.r.choice((7.0, 8.0, 8.0, 10.0)), self.r.uniform(0.42, 0.58)
        cls = "collector" if wide > 9 else "lane"
        if w >= h:
            c = u0 + w * f_
            self.road(c - wide / 2, v0, c + wide / 2, v1, cls)
            self.quarter((u0, v0, c - wide / 2, v1), {**sides, "e": cls}, limit)
            self.quarter((c + wide / 2, v0, u1, v1), {**sides, "w": cls}, limit)
        else:
            c = v0 + h * f_
            self.road(u0, c - wide / 2, u1, c + wide / 2, cls)
            self.quarter((u0, v0, u1, c - wide / 2), {**sides, "s": cls}, limit)
            self.quarter((u0, c + wide / 2, u1, v1), {**sides, "n": cls}, limit)

    def around_home(self):
        """The middle of the model: its streets are those of layout/street.json."""
        s = t.layout["street"]
        z0, z1 = s["road"]["pavement"][0], s["road"]["farPavement"][1]
        w0, w1 = s["road"]["x"]
        lane = s["lane"]["carriageway"]
        park = s["park"]
        self.road(w0 - 2, z0, w1, z1, "collector")
        all_ = dict(n="lane", s="lane", e="lane", w="lane")

        def lanes(*q):
            for a in q:
                self.road(*a, "lane")

        # North of the street.
        west, east = (-73.2, -66.2), tuple(lane)
        north, back = -325.0, -166.0
        lanes((west[0], north, west[1], z0), (east[0], back, east[1], z0), (w0, back - 7, west[0], back), (west[1], back, w1, back + 6))
        lanes((-221, back, -214.5, z0), (-160, back, -153.5, z0), (-214.5, -48, -160, -42), (-153.5, -40, west[0], -34))
        lanes((88, back + 6, 94, z0), (east[1], -46, 88, -41), (10.6, -41, 15.6, z0), (east[0] - 47.7, -52, east[0], -46.5))
        self.quarter((w0, north, west[0], back - 7), {**all_, "n": "main", "w": "main"})
        self.quarter((west[1], north, w1, back), {**all_, "n": "main", "e": "main"})
        self.quarter((w0, back, -221, z0), {**all_, "s": "collector", "w": "main"})
        self.quarter((-214.5, back, -160, -48), all_)
        self.quarter((-153.5, back, west[0], -40), all_)
        self.quarter((west[1], back + 6, east[0], -52), all_)
        self.quarter((east[1], back + 6, 88, -46), all_)
        self.quarter((94, back + 6, w1, z0), {**all_, "s": "collector", "e": "main"})
        # The plots of the three buildings that are modelled on their own.
        for b in (HOME, CELL, EXCHANGE):
            self.taken.append((b["x"][0] - 0.6, b["z"][0] - 1.0, b["x"][1] + 0.6, b["z"][1] + 0.5))
        self.taken.append((-206, -14, -174, z0))
        self.taken.append((CELL["x"][1], -32, west[0], z0))
        self.row(-153.3, -93.2, z0, "s", COLLECTOR, 0.8, (True, False))
        self.row(-153.3, -93.2, -34, "n", INSIDE, 1.4)
        self.row(west[1] + 0.2, east[0] - 0.3, z0, "s", {"walk5": 3, "slim5": 2}, 0.8, (False, True))
        self.row(west[1] + 0.2, east[0] - 0.3, -46.5, "n", INSIDE, 1.4)
        self.row(16.0, 87.8, z0, "s", {"walk4": 3, "walk5": 2, "slim5": 3}, 0.8, (False, True))
        self.row(16.0, 87.8, -41, "n", INSIDE, 1.4)
        self.row(east[1] + 0.3, 10.4, -41, "n", {"walk4": 1, "slim5": 1}, 1.4)
        self.trees_along((-214, -2.6), (-174, -2.6), 7)
        for x, z, kind, size in (*s["road"]["trees"], *park["trees"]):
            self.trees.append((list(TREES).index(kind), x, z, size))
        # South of it: a school with its field, the park, and lanes of walk-ups.
        p0, p1, q1 = park["x"][0], park["x"][1], park["z"][1]
        lanes((-214, z1, -208, 290), (-68.2, z1, p0, 290), (p1, z1, p1 + 6, 290), (p0, q1, p1, q1 + 7))
        self.open.append(("school", -208, z1, -68.2, 108))
        self.house("school4", -160.6, 100, 180, force=True)
        self.house("school4", -99.4, 100, 180, force=True)
        self.house("school4", -201.4, 62, 90, force=True)
        self.trees_along((-204, z1 + 3), (-72, z1 + 3), 9)
        lanes((-208, 108, -68.2, 114))
        self.quarter((w0, z1, -214, 290), {**all_, "n": "collector", "s": "main", "w": "main"})
        self.quarter((-208, 114, -68.2, 290), {**all_, "s": "main"})
        self.quarter((p0, q1 + 7, p1, 290), {**all_, "s": "main"})
        self.quarter((p1 + 6, z1, w1, 290), {**all_, "n": "collector", "s": "main", "e": "main"})

    def trees_along(self, a, b, step, chance=0.92):
        n = int(np.hypot(b[0] - a[0], b[1] - a[1]) / step)
        for i in range(n + 1):
            if self.r.random() < chance:
                s = (i + 0.5) / (n + 1)
                self.tree(a[0] + (b[0] - a[0]) * s + self.r.uniform(-0.6, 0.6), a[1] + (b[1] - a[1]) * s)

    def draw(self):
        # Avenues: centre and width from front to front.
        avenues = ((-1290, 26), (-872, 30), (-440, 36), (275, 30), (668, 28), (1075, 26))
        boulevards = ((-1180, 26), (-762, 30), (-345, 40), (305, 30), (716, 26), (1130, 26))
        reach = (-1500, 1400)
        for c, w in avenues:
            self.road(c - w / 2, *reach[:1], c + w / 2, reach[1], "main")
        for c, w in boulevards:
            self.road(reach[0], c - w / 2, reach[1], c + w / 2, "main")
        everywhere = dict(n="main", s="main", e="main", w="main")
        us = [(a + b / 2, c - d / 2) for (a, b), (c, d) in zip(avenues, avenues[1:])]
        vs = [(a + b / 2, c - d / 2) for (a, b), (c, d) in zip(boulevards, boulevards[1:])]
        for i, (u0, u1) in enumerate(us):
            for j, (v0, v1) in enumerate(vs):
                if (i, j) == (2, 2):
                    self.around_home()
                elif (i, j) == (3, 3):
                    # One large park, as every district has.
                    self.park(u0, v0, u1 - 130, v1 - 120, 13.0, 6.0)
                    self.road(u1 - 130, v0, u1 - 122, v1, "lane")
                    self.road(u0, v1 - 120, u1 - 130, v1 - 112, "lane")
                    self.quarter((u1 - 122, v0, u1, v1), {**everywhere, "w": "lane"})
                    self.quarter((u0, v1 - 112, u1 - 130, v1), {**everywhere, "n": "lane", "e": "lane"})
                else:
                    self.quarter((u0, v0, u1, v1), everywhere)
        for c, w in avenues:
            for (v0, v1) in vs:
                for s in (-1, 1):
                    self.trees_along((c + s * (w / 2 - 3.2), v0 + 8), (c + s * (w / 2 - 3.2), v1 - 8), 15, 0.8)
        for c, w in boulevards:
            for (u0, u1) in us:
                for s in (-1, 0, 1) if w >= 40 else (-1, 1):
                    self.trees_along((u0 + 8, c + s * (w / 2 - 3.2)), (u1 - 8, c + s * (w / 2 - 3.2)), 15, 0.8)
        return self

    # ── What the viewer reads ──
    def write(self):
        houses, trees = {}, [[], []]
        order = sorted(self.houses, key=lambda h: np.hypot(h["x"], h["z"]))
        for h in order:
            houses.setdefault(h["type"], []).extend(
                (round(h["x"] * 10), round(h["z"] * 10), round(h["turn"]) % 360, h["tops"] * 100 + h["high"] * 10 + h["tint"])
            )
        for kind, x, z, size in sorted(self.trees, key=lambda q: np.hypot(q[1], q[2])):
            trees[kind] += (round(x), round(z), round(size * 10))
        roads = []
        for u0, v0, u1, v1, kind in self.roads:
            if kind == "alley":
                continue
            long = u1 - u0 >= v1 - v0
            a, b = ((u0, (v0 + v1) / 2), (u1, (v0 + v1) / 2)) if long else (((u0 + u1) / 2, v0), ((u0 + u1) / 2, v1))
            line = bent(shapely.LineString([a, b]), 60).intersection(shapely.Point(CENTRE).buffer(RIM * 0.9)).simplify(0.6)
            if line.geom_type == "LineString" and line.length > 20:
                roads.append([round((v1 - v0) if long else (u1 - u0)), *(round(c) for q in line.coords for c in q)])
        data = {
            "houses": {k: houses[k] for k in HOUSES if k in houses},
            "size": {k: [*HOUSES[k][1], FAR[k][0]] for k in HOUSES},
            "spots": {k: [[*s, SPOT_HEIGHT[k]] for s in HOUSES[k][3]] for k in HOUSES},
            "tops": list(TOPS),
            "tints": ["#%02x%02x%02x" % c for c in TINTS],
            "trees": dict(zip(TREES, trees)),
            "roads": roads,
        }
        path = t.LAYOUT / "city.json"
        path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
        n = {k: len(v) // 4 for k, v in data["houses"].items()}
        print(f":: {sum(n.values())} houses {n}, {len(self.trees)} trees, {len(roads)} roads, {path.stat().st_size / 1000:.1f} kB")
        return data


def footprints(city, wide=0.0):
    """The plans of all houses, those of the three special buildings included."""
    out = [shapely.box(b["x"][0], b["z"][0], b["x"][1], b["z"][1]).buffer(wide, join_style="mitre") for b in (HOME, CELL, EXCHANGE)]
    for h in city.houses:
        w, d = HOUSES[h["type"]][1]
        p = shapely.affinity.rotate(shapely.box(-w / 2, -d / 2, w / 2, d / 2).buffer(wide, join_style="mitre"), -h["turn"], origin=(0, 0))
        out.append(shapely.affinity.translate(p, h["x"], h["z"]))
    return out


def flats(region):
    return [g for g in getattr(region, "geoms", [region]) if g.geom_type == "Polygon" and g.area > 0.5]


REACH = 3.4  # how far the shade of a wall falls on the ground


def yards(k, blocks, houses, y=0.0, finish="paving", tone=1.0, shade=0.6, rough=0.9):
    """Ground between houses: darker at their walls, and dark where they stand close."""
    tree = shapely.STRtree(houses)
    for b in flats(blocks):
        near = [houses[i] for i in tree.query(b.buffer(REACH)) if houses[i].intersects(b.buffer(REACH))]
        if not near:
            k.sheet(b, y, finish, tone)
            continue
        solid = shapely.unary_union([h.buffer(1.6, join_style="mitre") for h in near]).buffer(-1.6, join_style="mitre").simplify(rough)
        rim = solid.buffer(REACH, join_style="mitre").buffer(1.5, join_style="mitre").buffer(-1.5, join_style="mitre").simplify(rough).intersection(b)
        shapely.prepare(solid)

        def dark(q, solid=solid):
            d = shapely.distance(solid, shapely.points(q))
            return tone * (shade + (1 - shade) * np.clip(d / REACH, 0, 1))

        k.sheet(rim.difference(solid.buffer(-0.3, join_style="mitre")), y, finish, dark)
        k.sheet(b.difference(rim), y, finish, tone)


def ground(city):
    """Blocks, roads and lanes: with kerbs and markings in the middle, flat further out."""
    disc = shapely.Point(CENTRE).buffer(INNER, 24)
    lot = t.layout["exchange"]["lot"]
    cut = shapely.unary_union([*(shapely.box(*q) for q in STREET), shapely.box(lot["x"][0], lot["z"][0], lot["x"][1], lot["z"][1])])
    plans = footprints(city)
    # The model ends where its houses end.
    board = shapely.unary_union([p.buffer(20) for p in plans]).buffer(22).buffer(-34).simplify(1.5)
    board = shapely.unary_union([g for g in flats(board) if g.area > 1200]).union(disc)
    board = shapely.Polygon(max(flats(board), key=lambda g: g.area).exterior).union(board)
    band = lambda kinds: bent(shapely.unary_union([shapely.box(*q[:4]) for q in city.roads if q[4] in kinds and q[2] > q[0] and q[3] > q[1]]))  # noqa: E731
    streets, alleys = band(("main", "collector")), band(("lane", "alley"))
    # Corners are rounded by the turning circle of a car.
    streets = streets.buffer(4, 2).buffer(-4, 2)
    alleys = alleys.difference(streets)
    blocks = board.difference(streets).difference(alleys).buffer(-0.6, join_style="mitre").buffer(0.6, join_style="mitre").simplify(0.15).difference(cut)
    special = {}
    for kind, u0, v0, u1, v1 in city.open:
        special.setdefault(kind, []).append(bent(shapely.box(u0 + 1.2, v0 + 1.2, u1 - 1.2, v1 - 1.2)))
    parks = shapely.unary_union(special.get("park", [])).intersection(blocks)
    schools = shapely.unary_union(special.get("school", [])).intersection(blocks)
    fields, tracks = [], []
    for s in special.get("school", []):
        x0, z0, x1, z1 = s.bounds
        free = shapely.box(x0 + 6, z0 + 8, x1 - 6, z1 - 6).difference(shapely.unary_union([p.buffer(5) for p in plans if p.intersects(s)]))
        free = max(flats(free), key=lambda g: g.area)
        x0, z0, x1, z1 = free.bounds
        cx, cz, long, r = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 - 2, min((z1 - z0) / 2 - 2, 27)
        oval = shapely.LineString([(cx - long + r, cz), (cx + long - r, cz)]).buffer(r, 10)
        tracks.append(oval)
        fields.append(oval.buffer(-5.0))
    track, field = shapely.unary_union(tracks).intersection(schools), shapely.unary_union(fields).intersection(schools)
    plain = blocks.difference(parks).difference(schools)
    out = {}
    for name, area, low in (("ground", disc, -0.15), ("ground-far", board.difference(disc), 0.0)):
        k = Kit()
        road = streets.intersection(area).intersection(board).difference(cut)
        k.sheet(road.simplify(0.1), low, "asphalt")
        k.sheet(alleys.intersection(area).intersection(board).difference(cut), 0, "asphalt", 0.93)
        if low:
            yards(k, plain.intersection(area), plans)
        else:
            k.sheet(plain.intersection(area).simplify(0.3), 0, "paving", 0.92)
        yards(k, schools.difference(track).intersection(area), plans, 0, "paving", 0.97)
        k.sheet(track.difference(field).intersection(area), 0, "tile-clay")
        k.sheet(field.intersection(area), 0, "leaf", 1.04)
        k.sheet(parks.intersection(area), 0, "leaf")
        if low:
            k.skirt(blocks.intersection(area.buffer(-0.01)).union(alleys.intersection(area.buffer(-0.01))), low, 0, "kerb", 0.94)
        out[name] = k
    out["marks"] = marks(city, disc.difference(cut.buffer(1)))
    return out


def marks(city, area):
    """Lines on the roads of the inner ground."""
    k = Kit()
    y = -0.12

    def strip(u0, v0, u1, v1, finish="marking"):
        p = bent(shapely.box(u0, v0, u1, v1), 40)
        if area.contains(p):
            k.sheet(p, y, finish)

    mains = [q for q in city.roads if q[4] in ("main", "collector")]
    for u0, v0, u1, v1, kind in mains:
        long = u1 - u0 >= v1 - v0
        c, w, a, b = ((v0 + v1) / 2, v1 - v0, u0, u1) if long else ((u0 + u1) / 2, u1 - u0, v0, v1)
        # Markings stop where another road comes in from the side.
        lo, hi = CENTRE[0 if long else 1] - INNER, CENTRE[0 if long else 1] + INNER
        a, b = max(a, lo), min(b, hi)
        cross = []
        for p0, r0, p1, r1, other in city.roads:
            if other in ("main", "collector") and (p1 - p0 >= r1 - r0) != long:
                s0, s1, e0, e1 = (p0, p1, r0, r1) if long else (r0, r1, p0, p1)
                if e0 < c < e1 or (e0 <= c + w / 2 + 1 and e1 >= c - w / 2 - 1):
                    cross.append((s0, s1))
        side = 3.0 if kind == "collector" else 4.5
        draw = (lambda s0, s1, o0, o1, f_="marking": strip(s0, c + o0, s1, c + o1, f_)) if long else (lambda s0, s1, o0, o1, f_="marking": strip(c + o0, s0, c + o1, s1, f_))
        free = shapely.LineString([(a, 0), (b, 0)])
        for s0, s1 in cross:
            free = free.difference(shapely.box(s0 - 8, -1, s1 + 8, 1))
        half = w / 2 - side
        for g in getattr(free, "geoms", [free]):
            if g.is_empty or g.length < 12:
                continue
            s0, s1 = g.coords[0][0], g.coords[-1][0]
            n = max(1, int((s1 - s0) / 30))
            for i in range(n):
                p, q = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n
                for o in (-0.25, 0.1):
                    draw(p, q, o, o + 0.15, "marking-yellow")
                if kind == "main":
                    for o in (-half + 0.3, half - 0.45):
                        draw(p, q, o, o + 0.15)
            if kind == "main":
                lanes = max(2, round(half / 3.4))
                for m in range(1, lanes):
                    for sign in (-1, 1):
                        at = s0 + 1
                        while at + 4 < s1:
                            draw(at, at + 4, sign * half * m / lanes - 0.06, sign * half * m / lanes + 0.06)
                            at += 10
        for s0, s1 in cross:
            for p, sign in ((s0, -1), (s1, 1)):
                if kind != "main" or not a < p < b:
                    continue
                o = -half + 0.4
                while o < half - 0.6:
                    draw(*sorted((p + sign * 2.2, p + sign * 6.0)), o, o + 0.5)
                    o += 1.15
    return k


SPOT_HEIGHT = {"walk4": 12.35, "walk5": 15.9, "slim5": 15.6, "row4": 12.1, "corner5": 16.2, "town3": 9.4, "lift7": 20.2, "lift12": 39.05, "lift14": 44.7, "tower22": 63.7, "office10": 37.2, "school4": 14.5}


def build(city):
    f.reset()
    colours = Atlas(
        "tile-ivory", "tile-sand", "tile-clay", "tile-grey", "plaster", "concrete", "concrete-dark", "white", "white-matte", "grey",
        "graphite", "glass", "aluminium", "steel", "stainless", "galvanised", "oak-dark", "paving", "asphalt", "marking", "marking-yellow", "kerb",
        "leaf", "leaf-dark", "bark", "soil",
    )
    global BARE
    made, spot = [], 0
    near, rest = [], []

    def add(name, kit, group):
        nonlocal spot
        ob = kit.mesh(name, colours)
        ob.location.x = spot
        spot += 160
        made.append(ob)
        group.append(ob)
        return kit.triangles

    for name, (make, *_rest) in HOUSES.items():
        count = []
        for level in (0, 1):
            k = Kit()
            make(k, level)
            count.append(add(name + ("-mid" if level else ""), k, near))
        print(f"{name:10} {count}")
        BARE = True
        k = Kit()
        make(k, 0)
        BARE = False
        add(name + "-bare", k, near)
    for name, make in TOPS.items():
        count = []
        for level in (0, 1):
            k = Kit()
            make(k, level)
            count.append(add(name + ("-low" if level else ""), k, near))
        print(f"{name:10} {count}")
    for name, spec in TREES.items():
        count = []
        for level in (0, 1, 2):
            k = Kit()
            tree(k, *spec, level=level)
            count.append(add(name + ("", "-mid", "-low")[level], k, near))
        print(f"{name:10} {count}")
    flat = []
    for name, k in ground(city).items():
        print(f"{name:10} [{k.triangles}]")
        ob = k.mesh(name, colours)
        layer = ob.data.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        layer.data.foreach_set("color", [1.0] * 4 * len(layer.data))
        ob.data.color_attributes.active_color = layer
        ob.hide_render = True
        flat.append(ob)
    # The shade of the street is part of it: a ground under everything during the bake.
    bpy.ops.mesh.primitive_plane_add(size=1, location=(spot / 2, 0, -0.002))
    plane = bpy.context.object
    plane.scale = (spot + 400, 400, 1)
    t.shade(near, 2.2, 0.72, 96)
    crowns = [ob for ob in made if ob.name.startswith("tree-") and ob.name.endswith(("-mid", "-low"))]
    settle([ob for ob in made if ob not in crowns])
    settle(crowns, small=0)
    print(":: shaded")
    plane.hide_render = True
    colours.photograph({name: bpy.data.objects[name] for name in HOUSES})
    plane.hide_render = False
    for name in HOUSES:
        k = Kit()
        far(k, name, colours)
        add(name + "-low", k, rest)
    # The pictures carry their shade already; only the outline gets a little more.
    t.shade(rest, 4.0, 0.35, 64)
    settle(rest, small=0)
    settle(flat, small=0)
    bpy.data.objects.remove(plane)
    for ob in made:
        ob.location.x = 0
    return [ob for ob in made if ob.name not in DISTANT and not ob.name.endswith("-bare")] + flat


if __name__ == "__main__":
    city = City().draw()
    city.write()
    if "layout" not in sys.argv:
        t.export("city", build(city))
