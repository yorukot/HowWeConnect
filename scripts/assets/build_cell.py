"""Models the cell site of "How data travels": a nine-storey building with its rooftop station.

Dimensions: data/raw/connectivity/cellular.json, choices: research/cellular-connectivity/modelling-site.md.
Run:  .venv/bin/python scripts/assets/build_cell.py && node scripts/assets/optimize.mjs cell

`Kit` and `Package` are shared with build_exchange.py. Every part exists in three levels
(`name`, `name-mid`, `name-low`). A part that is listed under `places` in the layout file is
modelled at the origin and drawn once for every place, [x, y, z, turn], turn in degrees about
the vertical: 0 looks south, 90 east. All other parts stand at their final place.
"""

import math
import pathlib
import sys
from contextlib import contextmanager

import bpy
import numpy as np
import shapely
from mathutils import Matrix
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import forge as f  # noqa: E402
import travel as t  # noqa: E402

LEVELS = ("", "-mid", "-low")


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def basis(d):
    """Two directions that stand upright on `d`, right-handed with it."""
    n = np.cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (0, 0, 1))
    n = unit(n)
    return n, np.cross(d, n)


class Kit:
    """Collects solids of one part in layout axes (x east, y up, z south), with exact normals.

    Solids are closed except where `skip` names faces that nobody can see: n, s, e, w, t, b.
    """

    def __init__(self, lod=0):
        self.lod = lod
        self.points, self.faces, self.normals, self.finishes = [], [], [], []
        self.frame = np.eye(4)

    def pick(self, *by_level):
        return by_level[min(self.lod, len(by_level) - 1)]

    @contextmanager
    def at(self, x=0, y=0, z=0, turn=0, tilt=0):
        """A frame at (x, y, z), turned like a place of the layout, its top leaning forward by `tilt`."""
        a, e = np.radians(turn), np.radians(tilt)
        m = np.eye(4)
        m[:3, :3] = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]) @ np.array(
            [[1, 0, 0], [0, np.cos(e), -np.sin(e)], [0, np.sin(e), np.cos(e)]]
        )
        m[:3, 3] = (x, y, z)
        before = self.frame
        self.frame = before @ m
        yield self
        self.frame = before

    def world(self, p):
        """A point of the current frame in the axes of the part."""
        return tuple(np.round((self.frame @ np.array([*p, 1.0]))[:3], 4))

    def add(self, points, faces, finish, normals=None, both=False):
        if both:
            # Thin sheets have two sides, each with its own corners.
            self.add(points, [tuple(q)[::-1] for q in faces], finish)
        p = np.asarray(points, float)
        r = self.frame[:3, :3]
        first = len(self.points)
        self.points.extend(p @ r.T + self.frame[:3, 3])
        if normals is not None:
            normals = np.asarray(normals, float) @ r.T
        for face in faces:
            q = p[list(face)]
            if normals is None:
                # Newell's sum, which also holds for polygons with many corners.
                n = np.cross(q, np.roll(q, -1, 0)).sum(0)
                self.normals.append([unit(n) @ r.T] * len(face))
            else:
                self.normals.append([normals[i] for i in face])
            self.faces.append(tuple(first + i for i in face))
            self.finishes.append(finish)

    def quad(self, a, b, c, d, finish):
        self.add([a, b, c, d], [(0, 1, 2, 3)], finish)

    def box(self, lo, hi, finish, skip="", bevel=0.0):
        (x0, y0, z0), (x1, y1, z1) = lo, hi
        if not bevel:
            sides = {
                "s": ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)),
                "n": ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)),
                "e": ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)),
                "w": ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)),
                "t": ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)),
                "b": ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)),
            }
            for key, q in sides.items():
                if key not in skip:
                    self.add(q, [(0, 1, 2, 3)], finish)
            return
        # Rounded edges: the bevels carry the normals of the faces that they join.
        ends = np.array([lo, hi], float)
        names = ("we", "bt", "ns")
        there = lambda axis, side: names[axis][side] not in skip  # noqa: E731
        index, points, normals = {}, [], []
        for axis in range(3):
            for side in (0, 1):
                if not there(axis, side):
                    continue
                for c in np.ndindex(2, 2, 2):
                    if c[axis] != side:
                        continue
                    p = [ends[c[i]][i] for i in range(3)]
                    for other in {0, 1, 2} - {axis}:
                        if there(other, c[other]):
                            p[other] += bevel if c[other] == 0 else -bevel
                    n = [0, 0, 0]
                    n[axis] = 2 * side - 1
                    index[axis, c] = len(points)
                    points.append(p)
                    normals.append(n)
        p, middle, faces = np.array(points), ends.mean(0), []

        def face(*ids):
            q = p[list(ids)]
            n = np.cross(q[1] - q[0], q[2] - q[0])
            faces.append(ids if n @ (q.mean(0) - middle) > 0 else ids[::-1])

        for axis in range(3):
            a, b = sorted({0, 1, 2} - {axis})
            for side in (0, 1):
                if there(axis, side):
                    ring = []
                    for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        c = [0, 0, 0]
                        c[axis], c[a], c[b] = side, u, v
                        ring.append(index[axis, tuple(c)])
                    face(*ring)
            # Edges along `axis` between the faces of the two other axes.
            for u in (0, 1):
                for v in (0, 1):
                    if there(a, u) and there(b, v):
                        c, d = [0, 0, 0], [0, 0, 0]
                        c[a] = d[a] = u
                        c[b] = d[b] = v
                        d[axis] = 1
                        c, d = tuple(c), tuple(d)
                        face(index[a, c], index[a, d], index[b, d], index[b, c])
        for c in np.ndindex(2, 2, 2):
            if all(there(i, c[i]) for i in range(3)):
                face(*(index[i, c] for i in range(3)))
        self.add(points, faces, finish, normals)

    def bar(self, p, q, w, h, finish, ends=True):
        """A bar of rectangular section from p to q; `h` is measured towards the top."""
        p, q = np.asarray(p, float), np.asarray(q, float)
        d = unit(q - p)
        n, b = basis(d)
        ring = [(-w / 2, -h / 2), (-w / 2, h / 2), (w / 2, h / 2), (w / 2, -h / 2)]
        points = [e + a * n + c * -b for e in (p, q) for a, c in ring]
        faces = [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)]
        if ends:
            faces += [(3, 2, 1, 0), (4, 5, 6, 7)]
        centre = (p + q) / 2
        pts = np.array(points)
        out = []
        for face in faces:
            s = pts[list(face)]
            n = np.cross(s[1] - s[0], s[2] - s[0])
            out.append(face if n @ (s.mean(0) - centre) > 0 else face[::-1])
        self.add(points, out, finish)

    def rod(self, p, q, r, finish, sides=12, caps="pq", r2=None):
        """A round bar from p to q, smooth, with flat ends where `caps` says so."""
        self.tube([p, q], r, finish, sides, caps, r2)

    def tube(self, line, r, finish, sides=6, caps="pq", r2=None):
        """A round cable or pipe along a line."""
        p = np.asarray(line, float)
        d = np.gradient(p, axis=0) if len(p) > 2 else np.repeat([p[1] - p[0]], 2, 0)
        d = d / np.linalg.norm(d, axis=1)[:, None]
        n, _ = basis(d[0])
        points, normals = [], []
        for i in range(len(p)):
            n = unit(n - d[i] * (n @ d[i]))
            b = np.cross(d[i], n)
            radius = r if r2 is None else r + (r2 - r) * i / (len(p) - 1)
            for k in range(sides):
                a = 2 * np.pi * k / sides
                normal = np.cos(a) * n + np.sin(a) * b
                normals.append(normal)
                points.append(p[i] + radius * normal)
        m = (len(p) - 1) * sides
        faces = [
            (i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k)
            for i in range(len(p) - 1)
            for k in range(sides)
        ]
        self.add(points, faces, finish, normals)
        if "p" in caps:
            self.add(points[:sides], [tuple(range(sides))[::-1]], finish)
        if "q" in caps:
            self.add(points[m:], [tuple(range(sides))], finish)

    def cable(self, points, bend, r, finish, sides=6, corner=4, caps=""):
        self.tube(t.rounded(points, bend, corner), r, finish, sides, caps)

    def lathe(self, profile, finish, sides=16, sharp=35):
        """Turns (radius, height) pairs, listed from the bottom to the top, about the vertical."""
        p = np.asarray(profile, float)
        s = np.diff(p, axis=0)
        flat = np.column_stack([s[:, 1], -s[:, 0]]) / np.linalg.norm(s, axis=1)[:, None]
        a = 2 * np.pi * np.arange(sides) / sides
        c, w = np.cos(a), -np.sin(a)
        for i in range(len(s)):
            ends = []
            for j, k in ((i, i - 1), (i + 1, i + 1)):
                n = flat[i]
                if 0 <= k < len(s) and flat[i] @ flat[k] > math.cos(math.radians(sharp)):
                    n = unit(flat[i] + flat[k])
                ends.append((p[j], n))
            points, normals = [], []
            for (r, h), n in ends:
                points += [(r * x, h, r * z) for x, z in zip(c, w)]
                normals += [(n[0] * x, n[1], n[0] * z) for x, z in zip(c, w)]
            faces = []
            for k in range(sides):
                m = (k + 1) % sides
                face = (k, m, sides + m, sides + k)
                if p[i][0] < 1e-9:
                    face = (k, sides + m, sides + k)
                elif p[i + 1][0] < 1e-9:
                    face = (k, m, sides + k)
                faces.append(face)
            self.add(points, faces, finish, normals)

    def prism(self, ring, y0, y1, finish, caps="tb", sharp=35):
        """An upright prism over an outline in (x, z); gentle corners are shaded round."""
        r = np.asarray(ring, float)
        if shapely.LinearRing(r).is_ccw:
            r = r[::-1]
        e = np.roll(r, -1, 0) - r
        flat = np.column_stack([-e[:, 1], e[:, 0]]) / np.linalg.norm(e, axis=1)[:, None]
        m, limit = len(r), math.cos(math.radians(sharp))
        for i in range(m):
            j, before, after = (i + 1) % m, flat[i - 1], flat[(i + 1) % m]
            a = unit(flat[i] + before) if flat[i] @ before > limit else flat[i]
            b = unit(flat[i] + after) if flat[i] @ after > limit else flat[i]
            (xa, za), (xb, zb) = r[i], r[j]
            self.add(
                [(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)],
                [(0, 1, 2, 3)],
                finish,
                [(a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], 0, b[1]), (a[0], 0, a[1])],
            )
        if "t" in caps:
            self.add([(x, y1, z) for x, z in r], [tuple(range(m))], finish)
        if "b" in caps:
            self.add([(x, y0, z) for x, z in r], [tuple(range(m))[::-1]], finish)

    def plate(self, poly, depth, finish, edge=None, back=False):
        """A flat plate with holes: front at z = 0, facing south, `depth` thick."""
        rings = [np.asarray(q.coords)[:-1] for q in (poly.exterior, *poly.interiors)]
        pts = np.vstack(rings)
        tris = tessellate_polygon([[(*p, 0) for p in q] for q in rings])
        faces = []
        for tri in tris:
            a, b, c = pts[list(tri)]
            turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            faces.append(tuple(tri) if turn > 0 else tuple(tri)[::-1])
        self.add([(x, y, 0) for x, y in pts], faces, finish)
        if back:
            self.add([(x, y, -depth) for x, y in pts], [q[::-1] for q in faces], finish)
        if not depth:
            return
        for k, q in enumerate(rings):
            if shapely.LinearRing(q).is_ccw != (k == 0):
                q = q[::-1]
            for (xa, ya), (xb, yb) in zip(q, np.roll(q, -1, 0)):
                self.quad((xa, ya, -depth), (xb, yb, -depth), (xb, yb, 0), (xa, ya, 0), edge or finish)

    def wall(self, x0, y0, x1, y1, finish, holes=(), step=None, xs=(), ys=()):
        """A flat wall in the plane z = 0 that faces south, with rectangular openings.

        All cells share their corners, so nothing cracks; `step` adds lines that carry shade.
        """

        def lines(a, b, cuts):
            q = sorted({round(v, 4) for v in (a, b, *cuts) if a - 1e-6 <= v <= b + 1e-6})
            if step:
                out = [q[0]]
                for u, v in zip(q, q[1:]):
                    n = max(1, math.ceil((v - u) / step - 0.25))
                    out += [u + (v - u) * k / n for k in range(1, n + 1)]
                q = out
            return q

        gx = lines(x0, x1, [v for h in holes for v in (h[0], h[2])] + list(xs))
        gy = lines(y0, y1, [v for h in holes for v in (h[1], h[3])] + list(ys))
        m = len(gx)
        points = [(x, y, 0) for y in gy for x in gx]
        faces = []
        for j in range(len(gy) - 1):
            for i in range(m - 1):
                cx, cy = (gx[i] + gx[i + 1]) / 2, (gy[j] + gy[j + 1]) / 2
                if not any(h[0] < cx < h[2] and h[1] < cy < h[3] for h in holes):
                    k = j * m + i
                    faces.append((k, k + 1, k + m + 1, k + m))
        self.add(points, faces, finish)

    def floor(self, x0, z0, x1, z1, y, finish, step=None, holes=(), down=False):
        """A horizontal sheet; `holes` are (x0, z0, x1, z1)."""
        before = self.frame
        m = np.eye(4)
        # The wall's plane laid down: its x stays, its y runs north (or south, seen from below).
        m[:3, :3] = [[1, 0, 0], [0, 0, 1], [0, -1, 0]] if not down else [[1, 0, 0], [0, 0, -1], [0, 1, 0]]
        m[1, 3] = y
        self.frame = before @ m
        if down:
            self.wall(x0, z0, x1, z1, finish, holes, step)
        else:
            self.wall(x0, -z1, x1, -z0, finish, [(a, -d, c, -b) for a, b, c, d in holes], step)
        self.frame = before

    def reveal(self, x0, y0, x1, y1, depth, finish, skip=""):
        """The four inner faces of an opening in a wall, going `depth` inwards."""
        if "b" not in skip:
            self.quad((x0, y0, 0), (x1, y0, 0), (x1, y0, -depth), (x0, y0, -depth), finish)
        if "t" not in skip:
            self.quad((x0, y1, -depth), (x1, y1, -depth), (x1, y1, 0), (x0, y1, 0), finish)
        if "w" not in skip:
            self.quad((x0, y0, 0), (x0, y0, -depth), (x0, y1, -depth), (x0, y1, 0), finish)
        if "e" not in skip:
            self.quad((x1, y0, -depth), (x1, y0, 0), (x1, y1, 0), (x1, y1, -depth), finish)

    def build(self, name, palette):
        points = np.array(self.points)
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in np.column_stack([points[:, 0], -points[:, 2], points[:, 1]])], [], self.faces)
        uv = me.uv_layers.new(name="UVMap")
        uv.data.foreach_set("uv", [v for face, key in zip(self.faces, self.finishes) for v in palette.uv(key) * len(face)])
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.normals_split_custom_set([(n[0], -n[2], n[1]) for face in self.normals for n in face])
        me.materials.append(palette.material)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def even(ob, strength, reach, steps=16):
    """Makes the baked shade smooth and small.

    Corners that meet with the same normal get one value, in few steps. A corner that sits
    inside another solid is black in the bake; it takes the shade of the rest of its face.
    Shade fills whole faces from their corners although it belongs to a margin as wide as
    `reach`: on larger faces it is weakened so that its amount stays right.
    """
    me = ob.data
    layer = me.color_attributes["shade"]
    n = len(me.loops)
    c = np.empty(n * 4, np.float32)
    layer.data.foreach_get("color", c)
    c = c.reshape(-1, 4)
    v = np.empty(n, int)
    me.loops.foreach_get("vertex_index", v)
    normal = np.empty(n * 3, np.float32)
    me.corner_normals.foreach_get("vector", normal)
    where = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", where)
    key = np.column_stack([np.round(where.reshape(-1, 3)[v], 4), np.round(normal.reshape(-1, 3), 2)])
    _, group = np.unique(key, axis=0, return_inverse=True)
    group = group.ravel()
    mean = np.bincount(group, c[:, 0]) / np.bincount(group)
    buried = mean < 1 - strength * 0.95
    face = np.repeat(np.arange(len(me.polygons)), [len(p.vertices) for p in me.polygons])
    clear = ~buried[group]
    count = np.bincount(face, clear)
    rest = np.where(count > 0, np.bincount(face, np.where(clear, mean[group], 0)) / np.maximum(count, 1), 0.85)
    mean = np.where(buried, np.bincount(group, rest[face]) / np.bincount(group), mean)
    points = where.reshape(-1, 3)[v]
    first = np.array([p.loop_start for p in me.polygons])[face]
    size = np.array([p.loop_total for p in me.polygons])[face]
    after = first + (np.arange(n) - first + 1) % size
    edge = np.linalg.norm(points[after] - points, axis=1)
    before = np.empty(n)
    before[after] = edge
    length = np.bincount(group, (edge + before) / 2) / np.bincount(group)
    mean = 1 - (1 - mean) * np.minimum(1, reach / np.maximum(length, 1e-6))
    c[:, :3] = (np.round(mean[group] * steps) / steps)[:, None]
    layer.data.foreach_set("color", c.ravel())


class Package:
    """The parts of one .glb in three levels, with their places, shade and export."""

    def __init__(self, name, finishes):
        f.reset()
        self.name = name
        self.palette = t.palette(name, *finishes)
        self.layout = t.layout[name]
        self.parts = []

    def part(self, name, make, shade=0.6, strength=0.75, inside=False, steps=14):
        """`make(kit)` draws one level. `inside`: shaded as it is seen when the cuts are open."""
        made = []
        for lod, suffix in enumerate(LEVELS):
            kit = Kit(lod)
            make(kit)
            made.append(kit.build(name + suffix, self.palette) if kit.faces else None)
        self.parts.append((name, made, shade, strength, inside, steps))

    def export(self, bake=True):
        places = self.layout.get("places", {})
        scene = bpy.context.scene
        copies = {lod: [] for lod in range(3)}
        for name, made, *_ in self.parts:
            for lod, ob in enumerate(made):
                for k, (x, y, z, turn) in enumerate(places.get(name, ())):
                    if not ob:
                        continue
                    o = ob
                    if k:
                        o = bpy.data.objects.new(f"{ob.name}.{k}", ob.data)
                        scene.collection.objects.link(o)
                        copies[lod].append((name, o))
                    o.matrix_world = Matrix.Translation(t.place(x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z")
        if bake:
            for lod in range(3):
                mine = [(n, m[lod], *rest) for n, m, *rest in self.parts if m[lod]]
                for inside in (False, True):
                    for o in scene.objects:
                        o.hide_render = True
                    for n, o in [(n, o) for n, o, *_ in mine] + copies[lod]:
                        o.hide_render = inside and n.startswith("cut-")
                    for shade, strength in sorted({(d, s) for _, _, d, s, i, _ in mine if i == inside}):
                        group = [(o, n) for _, o, d, s, i, n in mine if (d, s, i) == (shade, strength, inside)]
                        t.shade([o for o, _ in group], shade, strength, (96, 48, 32)[lod])
                        for o, n in group:
                            even(o, strength, shade * 0.5, n)
        for group in copies.values():
            for _, o in group:
                bpy.data.objects.remove(o)
        objects = [o for _, made, *_ in self.parts for o in made if o]
        for o in objects:
            o.matrix_world = Matrix()
        t.export(self.name, objects)
        for lod, suffix in enumerate(LEVELS):
            own = drawn = calls = 0
            for name, made, *_ in self.parts:
                if made[lod]:
                    n = sum(len(p.vertices) - 2 for p in made[lod].data.polygons)
                    own += n
                    drawn += n * len(places.get(name, (1,)))
                    calls += 1
            print(f"{self.name}{suffix}: {drawn} triangles drawn, {own} stored, {calls} draw calls")


def outline(w, d, front, back, steps=4):
    """A rectangle in (x, z) from z = 0 to d with rounded front and back corners."""
    ring = []
    for cx, cz, r, a0 in (
        (w / 2 - front, d - front, front, 0),
        (-w / 2 + front, d - front, front, 90),
        (-w / 2 + back, back, back, 180),
        (w / 2 - back, back, back, 270),
    ):
        n = steps if r > 0.02 else 1
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            ring.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return ring


# ── Building ───────────────────────────────────────────────────────────────────
B = t.layout["cell"]["building"]
CX, CZ = sum(B["x"]) / 2, sum(B["z"]) / 2
W, D = B["x"][1] - B["x"][0], B["z"][1] - B["z"][0]
ROOF = B["roof"]
WALL, BAND = "tile-grey", "tile-ivory"


def window(k, x, y, w, h, panes=2, sill=True, hood=False, depth=0.14):
    """A sliding aluminium window in an opening that the wall leaves free."""
    if k.lod == 2:
        k.quad((x, y, -0.04), (x + w, y, -0.04), (x + w, y + h, -0.04), (x, y + h, -0.04), "glass")
        return
    k.reveal(x, y, x + w, y + h, depth, WALL)
    b = 0.05
    if k.lod == 1:
        k.quad((x, y, -depth), (x + w, y, -depth), (x + w, y + h, -depth), (x, y + h, -depth), "aluminium")
        n = panes
        for i in range(n):
            a, c = x + b + (w - b) * i / n, x + (w - b) * (i + 1) / n
            z = -depth + 0.012
            k.quad((a, y + b, z), (c, y + b, z), (c, y + h - b, z), (a, y + h - b, z), "glass")
    else:
        z = -depth
        ring = shapely.box(x, y, x + w, y + h).difference(shapely.box(x + b, y + b, x + w - b, y + h - b))
        with k.at(0, 0, z + 0.07):
            k.plate(ring, 0.05, "aluminium")
        step = (w - 2 * b) / panes
        for i in range(panes):
            a = x + b + step * i
            s = z + (0.05 if i % 2 else 0.025)
            k.quad((a, y + b, s), (a + step, y + b, s), (a + step, y + h - b, s), (a, y + h - b, s), "glass")
            if i:
                k.box((a - 0.025, y + b, s - 0.02), (a + 0.025, y + h - b, s + 0.02), "aluminium", "tbn")
        if h > 1.3:
            k.box((x + b, y + h - 0.46, z + 0.03), (x + w - b, y + h - 0.42, z + 0.062), "aluminium", "ewn")
    if sill:
        k.box((x - 0.06, y - 0.07, 0), (x + w + 0.06, y, 0.07), BAND, "n")
    if hood:
        k.add(
            [(x - 0.12, y + h + 0.2, 0), (x + w + 0.12, y + h + 0.2, 0), (x + w + 0.12, y + h + 0.06, 0.42), (x - 0.12, y + h + 0.06, 0.42)],
            [(3, 2, 1, 0)],
            "white-matte",
            both=True,
        )


def balcony(k, x, w, h=2.82, depth=1.25):
    """A recessed balcony with its sliding doors, parapet and rail. The opening starts at y = 0.12."""
    y0 = 0.12
    if k.lod == 2:
        k.quad((x, 1.15, -0.05), (x + w, 1.15, -0.05), (x + w, y0 + h, -0.05), (x, y0 + h, -0.05), "glass")
        k.box((x, y0, -0.1), (x + w, 1.18, 0.05), BAND, "nb")
        return
    k.reveal(x, y0, x + w, y0 + h, depth, "plaster")
    door = (x + 0.5, y0 + 0.05, x + w - 0.5, y0 + 2.3)
    with k.at(0, 0, -depth):
        k.wall(x, y0, x + w, y0 + h, "plaster", [door])
        if k.lod == 0:
            window(k, door[0], door[1], door[2] - door[0], door[3] - door[1], 3, sill=False, depth=0.08)
            k.box((x + 0.2, 2.5, 0.02), (x + 0.32, 2.72, 0.1), "white", "n")
        else:
            k.quad((door[0], door[1], -0.05), (door[2], door[1], -0.05), (door[2], door[3], -0.05), (door[0], door[3], -0.05), "glass")
    k.box((x, y0, -0.12), (x + w, 1.06, 0.05), BAND, "b")
    if k.lod == 0:
        k.box((x, 1.06, -0.1), (x + w, 1.1, 0.07), "concrete", "n")
        k.rod((x, 1.22, -0.03), (x + w, 1.22, -0.03), 0.022, "stainless", 8, "")
        for i in range(5):
            a = x + w * (i + 0.5) / 5
            k.rod((a, 1.1, -0.03), (a, 1.22, -0.03), 0.012, "stainless", 5, "")
        # A pole for laundry under the ceiling.
        k.rod((x + 0.3, 2.55, -0.55), (x + w - 0.3, 2.55, -0.55), 0.014, "stainless", 6, "")


def storey(k):
    """One of eight equal storeys; its floor is y = 0 and its middle the origin."""
    h = B["storey"]
    windows = [(0.95, 0.95, 2.1, 1.55), (-3.05, 0.95, 2.1, 1.55)]
    balconies = [(3.9, 4.35), (-8.25, 4.35)]
    with k.at(0, 0, D / 2):
        holes = [(x, y, x + w, y + g) for x, y, w, g in windows] + [(x, 0.12, x + w, 2.94) for x, w in balconies]
        k.wall(-W / 2, 0, W / 2, h, WALL, holes if k.lod < 2 else [])
        for q in windows:
            window(k, *q) if k.lod < 2 else k.quad(*[(q[0] + a * q[2], q[1] + b * q[3], 0.02) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], "glass")
        for x, w in balconies:
            if k.lod < 2:
                balcony(k, x, w)
            else:
                k.quad((x, 1.1, 0.02), (x + w, 1.1, 0.02), (x + w, 2.94, 0.02), (x, 2.94, 0.02), "glass")
                k.box((x, 0.1, 0), (x + w, 1.1, 0.06), BAND, "nb")
        if k.lod < 2:
            k.box((-W / 2 - 0.06, -0.12, 0), (W / 2 + 0.06, 0.12, 0.06), BAND, "nw")
            for x in (-8.62, 0, 8.62):
                k.box((x - 0.2, 0.12, 0), (x + 0.2, h - 0.12, 0.05), BAND, "ntb")
    # East: the strip around x = −4.1 stays free for the conduits of the station.
    with k.at(W / 2, 0, 0, 90):
        windows = [(-7.3, 0.95, 1.9, 1.55, 2), (-2.95, 1.25, 1.2, 1.1, 2), (-0.75, 1.75, 0.6, 0.6, 1), (4.4, 0.95, 2.2, 1.55, 2)]
        screen = (0.9, 0.35, 3.1, 2.75)
        holes = [(x, y, x + w, y + g) for x, y, w, g, _ in windows] + [screen]
        k.wall(-D / 2, 0, D / 2, h, WALL, holes if k.lod < 2 else [], 4 if k.lod == 0 else None)
        for x, y, w, g, n in windows:
            if k.lod < 2:
                window(k, x, y, w, g, n, hood=k.lod == 0 and w > 1)
            else:
                k.quad((x, y, 0.02), (x + w, y, 0.02), (x + w, y + g, 0.02), (x, y + g, 0.02), "glass")
        x0, y0, x1, y1 = screen
        if k.lod < 2:
            k.reveal(*screen, 0.5, "plaster")
            k.quad((x0, y0, -0.5), (x1, y0, -0.5), (x1, y1, -0.5), (x0, y1, -0.5), "concrete-dark")
            for i in range(k.pick(15, 6)):
                g = (y1 - y0) / k.pick(15, 6)
                a = y0 + g * (i + 0.5)
                k.add(
                    [(x0, a - g * 0.2, 0.02), (x1, a - g * 0.2, 0.02), (x1, a + g * 0.25, -0.05), (x0, a + g * 0.25, -0.05)],
                    [(0, 1, 2, 3)],
                    "aluminium",
                    both=k.lod == 0,
                )
            k.box((-D / 2, -0.12, 0), (D / 2, 0.12, 0.06), BAND, "new")
        else:
            k.quad((x0, y0, 0.02), (x1, y0, 0.02), (x1, y1, 0.02), (x0, y1, 0.02), "grey")
    for turn, across, out, xs in ((180, W, D / 2, (-6.6, -3.0, 1.2, 4.8)), (270, D, W / 2, (-5.2, 0.4, 4.2))):
        with k.at(*((0, 0, -out) if turn == 180 else (-out, 0, 0)), turn):
            holes = [(x, 1.0, x + 1.7, 2.45) for x in xs]
            k.wall(-across / 2, 0, across / 2, h, WALL, holes if k.lod < 2 else [])
            for x in xs:
                if k.lod < 2:
                    k.reveal(x, 1.0, x + 1.7, 2.45, 0.12, WALL)
                z = -0.12 if k.lod < 2 else 0.02
                k.quad((x, 1.0, z), (x + 1.7, 1.0, z), (x + 1.7, 2.45, z), (x, 2.45, z), "glass")
            if k.lod < 2:
                k.box((-across / 2, -0.12, 0), (across / 2, 0.12, 0.06), BAND, "new")


def base(k):
    """The ground storey: an arcade with shops to the street, as usual in Taiwan."""
    h, back = B["groundStorey"], 3.2
    x0, x1, z0, z1 = B["x"][0], B["x"][1], B["z"][0], B["z"][1]
    if k.lod == 2:
        k.box((x0, 0, z0), (x1, h, z1 - back), WALL, "tb")
        k.box((x0, 2.9, z1 - back), (x1, h, z1), BAND, "nt")
        for i in range(4):
            x = x0 + 0.35 + (W - 0.7) * i / 3
            k.box((x - 0.35, 0, z1 - 0.7), (x + 0.35, 2.9, z1), BAND, "tb")
        return
    k.box((x0 - 0.02, 0.02, z0 - 0.02), (x1 + 0.02, 0.5, z1 - back), "concrete-dark", "bst")
    with k.at(x1, 0, CZ, 90):
        # The strip of the conduits again stays free.
        holes = [(4.6, 0.02, 7.2, 2.7), (-1.9, 1.3, 0.1, 2.3), (1.3, 0.02, 2.3, 2.2)]
        k.wall(-D / 2 + back, 0, D / 2, h, WALL, holes, 3)
        k.reveal(*holes[0], 0.25, WALL)
        k.reveal(*holes[2], 0.15, WALL)
        x, y, a, b = holes[0]
        for i in range(k.pick(14, 1)):
            s = (b - y) / k.pick(14, 1)
            k.box((x, y + s * i, -0.3), (a, y + s * (i + 0.86), -0.22), "galvanised", "nebw")
        if k.lod == 0:
            k.quad((x, y, -0.29), (a, y, -0.29), (a, b, -0.29), (x, b, -0.29), "grey")
        x, y, a, b = holes[2]
        k.quad((x, y, -0.15), (a, y, -0.15), (a, b, -0.15), (x, b, -0.15), "grey")
        x, y, a, b = holes[1]
        window(k, x, y, a - x, b - y)
    with k.at(CX, 0, z0, 180):
        k.wall(-W / 2, 0, W / 2, h, WALL)
    with k.at(x0, 0, CZ, 270):
        k.wall(-D / 2, 0, D / 2 - back, h, WALL)
    # Beam, soffit and columns of the arcade.
    k.box((x0, 3.0, z1 - 0.35), (x1, h, z1), BAND, "t")
    k.box((x1 - 0.35, 3.0, z1 - back), (x1, h, z1 - 0.35), BAND, "tns")
    k.box((x0, 3.0, z1 - back), (x0 + 0.35, h, z1 - 0.35), BAND, "tns")
    k.floor(x0, z1 - back, x1, z1, 3.35, "ceiling", 3 if k.lod == 0 else None, down=True)
    k.floor(x0, z1 - back, x1, z1, 0.12, "paving", 2 if k.lod == 0 else None)
    k.box((x0, 0, z1 - back), (x1, 0.12, z1), "kerb", "tnb")
    for i in range(5):
        x = x0 + 0.35 + (W - 0.7) * i / 4
        k.box((x - 0.35, 0.12, z1 - 0.7), (x + 0.35, 3.0, z1), BAND, "tb", k.pick(0.02, 0))
        if k.lod == 0:
            k.box((x - 0.37, 0.12, z1 - 0.72), (x + 0.37, 0.4, z1 + 0.02), "concrete-dark", "b")
    with k.at(CX, 0, z1 - back):
        bays = [(-W / 2 + 0.35 + (W - 0.7) * i / 4 + 0.45, -W / 2 + 0.35 + (W - 0.7) * (i + 1) / 4 - 0.45) for i in range(4)]
        holes = [(a, 0.15, b, 2.6) for a, b in bays]
        k.wall(-W / 2, 0.12, W / 2, h, "plaster", holes)
        for i, (a, b) in enumerate(bays):
            k.reveal(a, 0.15, b, 2.6, 0.15, "plaster")
            if i == 2:
                # One shop is closed: a roller shutter.
                n = k.pick(16, 1)
                for j in range(n):
                    k.box((a, 0.15 + 2.45 * j / n, -0.16), (b, 0.15 + 2.45 * (j + 0.85) / n, -0.1), "galvanised", "newb")
                k.quad((a, 0.15, -0.15), (b, 0.15, -0.15), (b, 2.6, -0.15), (a, 2.6, -0.15), "grey")
            else:
                n = 4
                k.quad((a, 0.15, -0.12), (b, 0.15, -0.12), (b, 2.6, -0.12), (a, 2.6, -0.12), "glass")
                for j in range(n + 1):
                    x = a + (b - a) * j / n
                    k.box((x - 0.03, 0.15, -0.12), (x + 0.03, 2.6, -0.06), "aluminium", "ntb")
                k.box((a, 2.1, -0.12), (b, 2.16, -0.07), "aluminium", "new")
            # Signs stay blank.
            k.box((a - 0.2, 2.68, 0), (b + 0.2, 3.22, 0.16), "white", "n", k.pick(0.015, 0))


# ── Roof ───────────────────────────────────────────────────────────────────────
PARAPET = 0.16
# North stair with the lift machine room and the tanks on top of it.
TOWER = (-91.2, -25.2, -84.6, -19.2, 3.0)
MACHINE = (-91.2, -25.2, -87.4, -19.2, 2.3)
# Roof of the east stair, 2.8 × 5.0 m. Its slab ends 2.8 m above the main roof and carries the antennas.
STAIR = (-79.4, -21.0, -76.6, -16.0, 2.64)
SLAB = 0.16
DECK = ROOF + STAIR[4] + SLAB


def louvre(k, x0, y0, x1, y1, n, depth=0.05, finish="aluminium", back="graphite"):
    """A louvred panel in front of a wall."""
    k.quad((x0, y0, 0.004), (x1, y0, 0.004), (x1, y1, 0.004), (x0, y1, 0.004), back)
    g = (y1 - y0) / n
    for i in range(n):
        a = y0 + g * i
        k.add(
            [(x0, a, depth), (x1, a, depth), (x1, a + g * 0.75, 0.006), (x0, a + g * 0.75, 0.006), (x0, a, 0.006), (x1, a, 0.006)],
            [(0, 1, 2, 3), (4, 5, 1, 0)] if k.lod == 0 else [(0, 1, 2, 3)],
            finish,
        )


def door(k, x0, y0, x1, y1):
    """A steel door in its frame, with a step and a small roof."""
    k.reveal(x0, y0, x1, y1, 0.1, WALL)
    k.quad((x0, y0, -0.1), (x1, y0, -0.1), (x1, y1, -0.1), (x0, y1, -0.1), "grey")
    k.box((x0 - 0.15, 0, 0), (x1 + 0.15, 0.14, 0.35), "concrete", "nb")
    k.box((x0 - 0.1, y1 + 0.16, 0), (x1 + 0.1, y1 + 0.25, 0.6), BAND, "n", k.pick(0.01, 0))
    if k.lod == 0:
        ring = shapely.box(x0, y0, x1, y1).difference(shapely.box(x0 + 0.06, y0, x1 - 0.06, y1 - 0.06))
        with k.at(0, 0, -0.04):
            k.plate(ring, 0.06, "galvanised")
        k.box((x1 - 0.2, 1.05, -0.1), (x1 - 0.14, 1.25, -0.05), "stainless", "n", 0.006)
        k.box((x1 + 0.14, 1.9, 0), (x1 + 0.24, 2.06, 0.1), "white", "n", 0.01)


def rungs(k, top):
    """A fixed ladder with hoops over the edge of a roof. Origin: foot of the wall."""
    for x in (-0.22, 0.22):
        k.cable([(x, 0.1, 0.2), (x, top + 0.95, 0.2), (x, top + 0.95, -0.45), (x, top, -0.45)], 0.08, 0.019, "stainless", 6, 2, "")
        for h in (0.5, 1.6, 2.7):
            k.rod((x, h, 0), (x, h, 0.2), 0.012, "stainless", 5, "")
    for i in range(round(top / 0.28)):
        k.rod((-0.22, 0.3 + 0.28 * i, 0.2), (0.22, 0.3 + 0.28 * i, 0.2), 0.012, "stainless", 5, "")


def roof(k):
    x0, x1, z0, z1 = B["x"][0], B["x"][1], B["z"][0], B["z"][1]
    top, p, y = ROOF + B["parapet"], PARAPET, ROOF
    if k.lod == 2:
        k.floor(x0, z0, x1, z1, y, "concrete")
        for a, b, c, d in ((x0, z1 - p, x1, z1), (x0, z0, x1, z0 + p), (x0, z0, x0 + p, z1), (x1 - p, z0, x1, z1)):
            k.box((a, y - 0.1, b), (c, top, d), BAND, "b")
        for a, b, c, d, h, foot in ((*TOWER, y), (*MACHINE, y + TOWER[4]), (*STAIR, y)):
            k.box((a, foot, b), (c, foot + h + SLAB, d), WALL, "b")
        return
    a, b, c, d, height = TOWER
    k.floor(x0 + p, z0 + p, x1 - p, z1 - p, y, "concrete", k.pick(1.5, 4), [(a, b, c, d), STAIR[:4]])
    # Parapet: tile outside, painted concrete inside, a coping that throws its own shadow.
    for cx, cz, turn, across in ((CX, z1, 0, W), (x1, CZ, 90, D), (CX, z0, 180, W), (x0, CZ, 270, D)):
        with k.at(cx, 0, cz, turn):
            s = across / 2
            k.wall(-s, y - 0.12, s, top, WALL, step=k.pick(2, None))
            with k.at(0, 0, -p, 180):
                k.wall(-s + p, y, s - p, top, "plaster", step=k.pick(1.5, None))
            k.box((-s - 0.04, top, -p - 0.04), (s + 0.04, top + 0.06, 0.04), BAND, "ew" if turn % 180 else "", k.pick(0.012, 0))
            k.box((-s - 0.06, y - 0.12, 0), (s + 0.06, y + 0.12, 0.06), BAND, "new")
            # The waterproof skirt and the gutter in front of it.
            i = s - p
            k.add(
                [(-i, y + 0.2, -p - 0.008), (i, y + 0.2, -p - 0.008), (i - 0.13, y + 0.012, -p - 0.14), (-i + 0.13, y + 0.012, -p - 0.14)],
                [(0, 3, 2, 1)],
                "concrete-dark",
            )
    if k.lod == 0:
        # Seams of the waterproofing sheets, and walkway slabs from the door to the station.
        for i in range(1, 6):
            k.box((x0 + W * i / 6 - 0.03, y, z0 + 0.3), (x0 + W * i / 6 + 0.03, y + 0.008, z1 - 0.3), "concrete-dark", "bns")
        for i in range(8):
            z = -18.4 + 0.62 * i
            k.box((-84.05, y, z), (-83.5, y + 0.05, z + 0.55), "concrete-dark", "b")
        for i in range(5):
            x = -83.3 + 0.62 * i
            k.box((x, y, -12.15), (x + 0.55, y + 0.05, -11.6), "concrete-dark", "b")
        for x, z in ((x0 + 0.5, z1 - 0.5), (x1 - 0.5, z0 + 0.5), (x1 - 0.5, z1 - 5.6)):
            with k.at(x, y, z):
                k.lathe([(0.1, 0), (0.1, 0.05), (0.06, 0.11), (0, 0.12)], "galvanised", 10)
    # Tower and machine room.
    for a, b, c, d, h, foot, kind in ((*TOWER, y, 0), (*MACHINE, y + height, 1), (*STAIR, y, 2)):
        for cx, cz, turn, across in (((a + c) / 2, d, 0, c - a), (c, (b + d) / 2, 90, d - b), ((a + c) / 2, b, 180, c - a), (a, (b + d) / 2, 270, d - b)):
            with k.at(cx, foot, cz, turn):
                s = across / 2
                holes = []
                if kind == 0 and turn == 0:
                    holes = [(1.6, 0.14, 2.6, 2.2), (-2.4, 1.2, -0.9, 2.2)]
                if kind == 1 and turn == 90:
                    holes = [(-1.0, 0.6, 0.6, 1.5)]
                if kind == 2 and turn == 0:
                    holes = [(0.2, 0.14, 1.1, 2.2)]
                if kind == 2 and turn == 90:
                    holes = [(0.6, 1.3, 1.5, 2.2)]
                k.wall(-s, 0, s, h, WALL, holes, k.pick(1.2, None))
                if kind == 2 and turn == 0:
                    door(k, *holes[0])
                if kind == 2 and turn == 90:
                    q = holes[0]
                    window(k, q[0], q[1], q[2] - q[0], q[3] - q[1])
                if kind == 0 and turn == 0:
                    q, w = holes
                    door(k, *q)
                    window(k, w[0], w[1], w[2] - w[0], w[3] - w[1])
                if kind == 1 and turn == 90:
                    q = holes[0]
                    k.reveal(*q, 0.1, WALL)
                    with k.at(0, 0, -0.1):
                        louvre(k, *q, k.pick(10, 4))
        k.box((a - 0.1, foot + h, b - 0.1), (c + 0.1, foot + h + SLAB, d + 0.1), BAND, "", k.pick(0.015, 0))
        if k.lod == 0:
            k.floor(a + 0.2, b + 0.2, c - 0.2, d - 0.2, foot + h + 0.168, "concrete", 1.2)
    # Ladders to the tanks and to the antennas.
    if k.lod == 0:
        with k.at(c, y, -21.2, 90):
            rungs(k, height + SLAB)
        with k.at(STAIR[2], y, -20.1, 90):
            rungs(k, STAIR[4] + SLAB)
    # Water pipes from the tanks, down the tower and along the west parapet.
    n, g = k.pick(6, 4), k.pick(2, 1)
    for i in range(3 if k.lod == 0 else 2):
        o = 0.11 * i
        k.cable(
            [(-87.2 + o, y + 3.5, -20.2), (-87.2 + o, y + 3.28, -20.2), (-87.2 + o, y + 3.28, -19.08), (-87.2 + o, y + 0.2 + o * 0.6, -19.08), (-87.2 + o, y + 0.2 + o * 0.6, -18.7 + o), (x0 + 0.5 + o, y + 0.2 + o * 0.6, -18.7 + o), (x0 + 0.5 + o, y + 0.2 + o * 0.6, -14.2 - o)],
            0.08, 0.024, "stainless" if i else "duct-grey", n, g,
        )
    if k.lod == 0:
        for i in range(5):
            z = -18.4 + 1.0 * i
            k.box((x0 + 0.42, y, z), (x0 + 0.8, y + 0.17, z + 0.12), "concrete", "b", 0.012)
        for i in range(2):
            k.box((-90.2 + 2.4 * i, y, -18.82), (-90.05 + 2.4 * i, y + 0.17, -18.35), "concrete", "b", 0.012)
    # Vents of the drains, with hoods.
    for x, z in ((-82.4, -24.6), (-76.2, -20.6), (-85.6, -10.9)):
        with k.at(x, y, z):
            k.lathe([(0.055, 0), (0.055, 0.75), (0.1, 0.78), (0.1, 0.84), (0, 0.9)], "white-matte", k.pick(10, 6))
            if k.lod == 0:
                k.box((-0.15, 0, -0.15), (0.15, 0.1, 0.15), "concrete", "b", 0.015)
    with k.at(-82.0, y, -22.9):
        # A light well, closed with a sheet-metal hood.
        k.box((-1.1, 0, -0.8), (1.1, 0.55, 0.8), "plaster", "tb")
        k.box((-1.25, 0.55, -0.95), (1.25, 0.66, 0.95), "galvanised", "", k.pick(0.015, 0))
    if k.lod == 0:
        # Air terminal on the machine room with its down conductor.
        with k.at(-87.8, y + height + MACHINE[4] + 0.16, -19.7):
            k.rod((0, 0, 0), (0, 2.2, 0), 0.02, "galvanised", 8, "")
            k.rod((0, 2.2, 0), (0, 2.9, 0), 0.009, "copper", 6, "q", 0.002)
            k.box((-0.12, 0, -0.12), (0.12, 0.02, 0.12), "galvanised", "b")


def tank(k):
    """A stainless water tank on its stand; the beads are rolled into the sheet."""
    r, n = 0.62, k.pick(20, 12, 8)
    with k.at(0, 0.35, 0):
        if k.lod == 2:
            k.lathe([(r, 0), (r, 1.62), (0, 1.84)], "stainless", n)
            return
        profile = [(r * 0.94, 0), (r, 0.05)]
        if k.lod == 0:
            for y in (0.28, 0.4, 0.78, 0.9, 1.28, 1.4):
                profile += [(r, y), (r + 0.011, y + 0.022), (r, y + 0.044)]
        profile += [(r, 1.6), (r * 0.82, 1.72), (0.24, 1.82), (0.24, 1.86), (0, 1.87)]
        k.lathe(profile, "stainless", n)
    for a in (45, 135, 225, 315):
        x, z = 0.5 * math.cos(math.radians(a)), 0.5 * math.sin(math.radians(a))
        k.bar((x * 1.12, 0, z * 1.12), (x, 0.37, z), 0.045, 0.045, "stainless", False)
    if k.lod == 0:
        with k.at(0, 0.32, 0):
            k.lathe([(0.52, 0), (0.56, 0), (0.56, 0.035), (0.52, 0.035)], "stainless", n)
        for s in (-1, 1):
            k.bar((-0.39, 0.1, 0.39 * s), (0.39, 0.1, 0.39 * s), 0.025, 0.025, "stainless", False)
            k.bar((0.39 * s, 0.1, -0.39), (0.39 * s, 0.1, 0.39), 0.025, 0.025, "stainless", False)


def condenser(k):
    """The outdoor unit of a split air conditioner, 0.8 m wide, its fan looking south."""
    w, h, d = 0.8, 0.56, 0.29
    k.box((-w / 2, 0.06, -d), (w / 2, 0.06 + h, 0), "white", "b" if k.lod else "", k.pick(0.012, 0, 0))
    if k.lod == 2:
        return
    with k.at(-0.12, 0.06 + h / 2, 0, tilt=90):
        n = k.pick(16, 8)
        k.lathe([(0.235, 0), (0.235, 0.012), (0.215, 0.012), (0.21, 0.004), (0, 0.004)], "graphite", n)
        if k.lod == 0:
            for r in (0.07, 0.12, 0.17, 0.21):
                k.lathe([(r, 0.006), (r, 0.018), (r - 0.007, 0.018)], "white", n)
            with k.at(0, 0.016, 0):
                k.lathe([(0.05, 0), (0.045, 0.006), (0, 0.006)], "white", 10)
    if k.lod == 0:
        for x in (-0.27, 0.27):
            k.box((x - 0.03, 0, -d - 0.01), (x + 0.03, 0.06, 0.01), "galvanised")
        k.box((0.17, 0.1, 0), (0.38, 0.1 + h - 0.08, 0.004), "white-matte", "n")
        k.box((w / 2, 0.14, -0.24), (w / 2 + 0.05, 0.34, -0.08), "white", "w", 0.01)


# ── Sector ─────────────────────────────────────────────────────────────────────
# Sizes and heights: data/raw/connectivity/cellular.json. The frame of a sector stands on the
# roof of the stair, its origin is the axis of the pipe, and the antennas look along +z.
POLE, TOP = 0.0445, 4.0
PANEL = dict(y=3.15, w=0.35, h=1.4, d=0.208, tilt=3, gap=0.085, below=0.45, above=0.45)
ACTIVE = dict(y=1.415, w=0.395, h=0.73, d=0.16, tilt=4, gap=0.1, below=0.26, above=0.26)
RADIO = dict(y=1.85 + 0.2285, w=0.276, h=0.457, d=0.123, gap=0.06)
SPACING = 1.8
RAILS = (2.38, 3.8)


def mounted(k, unit_):
    """The frame of a unit: middle of its back, tilted about the lower bracket."""
    e = math.radians(unit_["tilt"])
    return k.at(0, unit_["y"], POLE + unit_["gap"] + math.sin(e) * unit_["below"], tilt=unit_["tilt"])


def clamp(k, y, reach, finish="galvanised"):
    """A bracket from a pole at the origin to a unit whose back is `reach` in front of it."""
    if k.lod == 1:
        k.box((-0.05, y - 0.04, POLE), (0.05, y + 0.04, reach), finish, "sn")
        k.box((-0.08, y - 0.03, -POLE - 0.03), (0.08, y + 0.03, POLE + 0.02), finish)
        return
    for s in (-1, 1):
        # The side plates of the arm, the jaws, and two threaded rods with their nuts.
        k.box((s * 0.045 - 0.003, y - 0.035, POLE + 0.012), (s * 0.045 + 0.003, y + 0.035, reach), finish, "sn")
        k.rod((s * 0.068, y, -POLE - 0.055), (s * 0.068, y, POLE + 0.05), 0.006, "steel", 6, "pq")
        for z in (-POLE - 0.034, POLE + 0.036):
            k.rod((s * 0.068, y, z - 0.006), (s * 0.068, y, z + 0.006), 0.012, "steel", 6, "pq")
        # Bolt through the hinge.
        k.rod((s * 0.045, y, reach - 0.03), (s * 0.062, y, reach - 0.03), 0.009, "steel", 6, "q" if s > 0 else "q")
    k.box((-0.09, y - 0.03, POLE + 0.004), (0.09, y + 0.03, POLE + 0.026), finish)
    k.box((-0.09, y - 0.03, -POLE - 0.026), (0.09, y + 0.03, -POLE - 0.004), finish)
    k.box((-0.06, y - 0.06, reach - 0.008), (0.06, y + 0.06, reach), finish, "s")


SOCKETS = (-0.09, 0, 0.09)


def panel(k):
    """A panel antenna for 4G. Origin: middle of its back; it looks along +z."""
    w, h, d = PANEL["w"], PANEL["h"], PANEL["d"]
    if k.lod == 2:
        k.box((-w / 2, -h / 2, 0), (w / 2, h / 2, d), "white")
        return
    steps = k.pick(6, 2)
    k.prism(outline(w, d, 0.045, 0.015, steps), -h / 2 + 0.036, h / 2 - 0.036, "white", "")
    if k.lod == 1:
        k.prism(outline(w, d, 0.045, 0.015, steps), -h / 2, -h / 2 + 0.035, "grey", "b")
        k.prism(outline(w, d, 0.045, 0.015, steps), h / 2 - 0.035, h / 2, "white-matte", "t")
        return
    big = [(x * 1.018, (z - d / 2) * 1.03 + d / 2) for x, z in outline(w, d, 0.045, 0.015, steps)]
    k.prism(big, h / 2 - 0.035, h / 2 - 0.006, "white-matte", "b")
    k.prism([(x * 0.97, (z - d / 2) * 0.94 + d / 2) for x, z in big], h / 2 - 0.006, h / 2, "white-matte", "t")
    k.add([(x, h / 2 - 0.006, z) for x, z in big[::-1]], [tuple(range(len(big)))], "white-matte")
    k.prism(big, -h / 2, -h / 2 + 0.035, "grey", "bt")
    # Six connectors in two rows, and the drive of the electrical tilt.
    for x in SOCKETS:
        for z in (0.07, 0.14):
            k.rod((x, -h / 2 - 0.025, z), (x, -h / 2, z), 0.0135, "steel", 8, "p")
            k.rod((x, -h / 2 - 0.016, z), (x, -h / 2 - 0.006, z), 0.018, "steel", 6, "pq")
    for x in (-0.045, 0.045):
        k.rod((x, -h / 2 - 0.02, 0.1), (x, -h / 2, 0.1), 0.009, "black", 6, "p")
    # The aluminium channel on its back.
    k.box((-0.07, -h / 2 + 0.06, -0.012), (0.07, h / 2 - 0.06, 0.002), "aluminium", "s")


def active(k):
    """An active 5G antenna: radome in front, radio and cooling fins behind it."""
    w, h, d = ACTIVE["w"], ACTIVE["h"], ACTIVE["d"]
    if k.lod == 2:
        k.box((-w / 2, -h / 2, 0), (w / 2, h / 2, d), "white")
        return
    k.box((-w / 2, -h / 2, d - 0.075), (w / 2, h / 2, d), "white", "n", k.pick(0.016, 0))
    k.box((-w / 2 + 0.008, -h / 2 + 0.01, 0.028), (w / 2 - 0.008, h / 2 - 0.01, d - 0.075), "grey", "s")
    n = k.pick(21, 7)
    for i in range(n):
        x = -w / 2 + 0.02 + (w - 0.04) * i / (n - 1)
        if abs(x) > 0.06 or k.lod:
            k.box((x - 0.002, -h / 2 + 0.03, -0.012), (x + 0.002, h / 2 - 0.03, 0.028), "grey", "s")
        else:
            for y0, y1 in ((-h / 2 + 0.03, -0.3), (-0.2, 0.2), (0.3, h / 2 - 0.03)):
                k.box((x - 0.002, y0, -0.012), (x + 0.002, y1, 0.028), "grey", "s")
    if k.lod:
        return
    # A seam around the housing, fins on both sides, a handle, connectors under a rain lip.
    for s in (-1, 1):
        for i in range(8):
            y = -h / 2 + 0.07 + 0.08 * i
            k.box((s * (w / 2 - 0.008) - 0.006, y, 0.034), (s * (w / 2 - 0.008) + 0.006, y + 0.05, 0.078), "grey", "w" if s > 0 else "e")
    for s in (-1, 1):
        k.cable([(s * 0.07, h / 2 - 0.01, 0.05), (s * 0.07, h / 2 + 0.035, 0.05), (0, h / 2 + 0.035, 0.05)], 0.02, 0.006, "graphite", 6, 3)
        for y in (-0.33, 0.33):
            k.rod((s * 0.17, y, d - 0.001), (s * 0.17, y, d + 0.0015), 0.007, "grey", 6, "q")
    for x, r in ((-0.11, 0.013), (-0.055, 0.013), (0, 0.016), (0.06, 0.013), (0.11, 0.009)):
        k.rod((x, -h / 2 - 0.03, 0.06), (x, -h / 2 + 0.01, 0.06), r, "graphite" if r > 0.01 else "steel", 8, "p")
        k.rod((x, -h / 2 - 0.014, 0.06), (x, -h / 2 - 0.004, 0.06), r * 1.3, "graphite", 6, "pq")
    k.box((-0.15, -h / 2 - 0.006, 0.02), (0.15, -h / 2 + 0.01, 0.1), "grey", "t")


OUTLETS = (-0.105, -0.06, 0.06, 0.105)


def radio(k):
    """A radio unit with its fins to the front. Origin: middle of its back."""
    w, h, d = RADIO["w"], RADIO["h"], RADIO["d"]
    if k.lod == 2:
        k.box((-w / 2, -h / 2, 0), (w / 2, h / 2, d), "white-matte", "n")
        return
    k.box((-w / 2, -h / 2, 0), (w / 2, h / 2, d - 0.04), "white-matte", "", k.pick(0.008, 0))
    n = k.pick(17, 6)
    for i in range(n):
        x = -w / 2 + 0.016 + (w - 0.032) * i / (n - 1)
        k.box((x - 0.002, -h / 2 + 0.02, d - 0.04), (x + 0.002, h / 2 - 0.02, d), "white-matte", "n")
    if k.lod:
        return
    k.box((-0.06, 0.07, d - 0.02), (0.06, 0.15, d + 0.004), "white", "n")
    for s in (-1, 1):
        k.box((s * 0.115 - 0.008, h / 2 - 0.005, 0.02), (s * 0.115 + 0.008, h / 2 + 0.03, 0.05), "grey", "b")
    k.rod((-0.115, h / 2 + 0.022, 0.035), (0.115, h / 2 + 0.022, 0.035), 0.007, "grey", 6, "")
    for x in OUTLETS:
        k.rod((x, -h / 2 - 0.028, 0.05), (x, -h / 2, 0.05), 0.0125, "steel", 8, "p")
    for x in (-0.015, 0.015):
        k.rod((x, -h / 2 - 0.03, 0.05), (x, -h / 2, 0.05), 0.011, "graphite", 6, "p")


def sector(k):
    """One pipe of the triangle with its antennas, the rails to the next pipe, and its stay."""
    n = k.pick(16, 8, 5)
    k.rod((0, 0, 0), (0, TOP, 0), POLE, "galvanised", n, "q")
    centre = -SPACING / math.sqrt(3)
    # Rails to the next corner of the triangle, 120 degrees on.
    side, back = SPACING / 2, centre * 1.5
    way = np.array([side, 0, back]) / SPACING
    for y in RAILS:
        k.bar(way * 0.04 + (0, y, 0), way * (SPACING - 0.04) + (0, y, 0), 0.04, 0.04, "galvanised", False)
    # The stay points past the middle, so that the three of them do not meet.
    a = math.radians(194)
    out = np.array([math.sin(a), 0, math.cos(a)])
    foot, head = out * 1.65 + (0, 0.07, 0), out * 0.06 + (0, 2.25, 0)
    k.rod(foot, head, 0.024, "galvanised", k.pick(10, 5, 3), "")
    if k.lod < 2:
        k.box((-0.125, 0, -0.125), (0.125, 0.012, 0.125), "galvanised", "b")
        with k.at(*(out * 1.65), 194):
            k.box((-0.1, 0, -0.1), (0.1, 0.012, 0.1), "galvanised", "b")
            for s in (-1, 1):
                k.box((s * 0.033 - 0.003, 0.012, -0.05), (s * 0.033 + 0.003, 0.115, 0.05), "galvanised", "b")
    if k.lod == 0:
        for a in (45, 135, 225, 315):
            with k.at(turn=a):
                # Gusset between the pipe and its plate, and an anchor with its nut.
                tri = [(POLE, 0.012), (0.13, 0.012), (0.13, 0.026), (POLE, 0.14)]
                for z, order in ((0.004, 1), (-0.004, -1)):
                    k.add([(u, v, z) for u, v in tri], [(0, 1, 2, 3)[::order]], "galvanised")
                k.quad((0.13, 0.026, 0.004), (0.13, 0.026, -0.004), (POLE, 0.14, -0.004), (POLE, 0.14, 0.004), "galvanised")
            with k.at(turn=a - 45):
                k.rod((0.095, 0.012, 0.095), (0.095, 0.05, 0.095), 0.008, "steel", 6, "q")
                k.rod((0.095, 0.012, 0.095), (0.095, 0.026, 0.095), 0.014, "steel", 6, "q")
        with k.at(*(out * 1.65), 194):
            k.rod((-0.05, 0.07, 0), (0.05, 0.07, 0), 0.01, "steel", 6, "pq")
        with k.at(0, 2.2, 0):
            # Collars that hold the stay and the rails.
            for y, h in ((0, 0.1), *((y - 2.2 - 0.035, 0.07) for y in RAILS)):
                k.lathe([(POLE, y), (POLE + 0.008, y), (POLE + 0.008, y + h), (POLE, y + h)], "galvanised", n)
        for y in RAILS:
            # The rail that arrives from the third corner ends in a plate on the collar.
            for turn in (150, 210):
                with k.at(0, y, 0, turn):
                    k.box((-0.004, -0.035, POLE), (0.004, 0.035, 0.15), "galvanised", "n")
                    for z in (0.09, 0.125):
                        k.rod((-0.03, 0, z), (0.03, 0, z), 0.007, "steel", 6, "pq")

    for unit_, make in ((PANEL, panel), (ACTIVE, active)):
        with mounted(k, unit_):
            make(k)
        if k.lod < 2:
            e, gap = math.radians(unit_["tilt"]), POLE + unit_["gap"] + 0.003
            clamp(k, unit_["y"] - unit_["below"] * math.cos(e), gap)
            clamp(k, unit_["y"] + unit_["above"] * math.cos(e), gap + math.sin(e) * (unit_["below"] + unit_["above"]))
    y, gap = RADIO["y"], POLE + RADIO["gap"]
    with k.at(0, y, -gap, 180):
        radio(k)
    if k.lod < 2:
        for s in (-0.14, 0.14):
            with k.at(0, y + s, 0, 180):
                clamp(k, 0, gap)
    if k.lod == 2:
        return
    # Four jumpers from the radio unit to the panel. They hang lower than both of their ends.
    with mounted(k, PANEL):
        ends = [k.world((x, -PANEL["h"] / 2 - 0.02, z)) for x, z in ((-0.09, 0.07), (0, 0.07), (0, 0.14), (0.09, 0.07))]
    low, zs = y - RADIO["h"] / 2 - 0.02, -gap - 0.05
    for i in range(0, 4, k.pick(1, 3)):
        xs, (xe, ye, ze) = OUTLETS[i], ends[i]
        s = -1 if i < 2 else 1
        wide = s * (0.085 + (0.035 if i in (0, 3) else 0))
        dip = low - 0.15 - 0.03 * (i % 2)
        line = [(xs, low, zs), (xs, dip, zs), (wide, dip - 0.02, zs + 0.06), (wide, dip + 0.12, 0.05), (xe, ye - 0.24, ze), (xe, ye, ze)]
        k.cable(line, 0.1, 0.00685, "cable-black", k.pick(6, 3), k.pick(4, 1))
        if k.lod == 0:
            k.rod((xs, low - 0.05, zs), (xs, low - 0.004, zs), 0.0115, "cable-black", 6, "")
            k.rod((xe, ye - 0.05, ze), (xe, ye - 0.006, ze), 0.0115, "cable-black", 6, "")
    # Lightning rod on two insulating arms, its forked tip 1 m above the pipe.
    x, z = 0.1273, -0.1273
    k.rod((x, 3.6, z), (x, TOP + 1, z), 0.006 if k.lod == 0 else 0.009, "galvanised", k.pick(6, 3), "pq" if k.lod == 0 else "", 0.004)
    if k.lod:
        return
    for y in (3.68, 3.92):
        k.rod((x * 0.2, y, z * 0.2), (x * 1.06, y, z * 1.06), 0.011, "black", 6, "q")
        k.rod((x, y - 0.02, z), (x, y + 0.02, z), 0.016, "steel", 6, "pq")
    for a in (0, 120, 240):
        c, d = math.cos(math.radians(a)), math.sin(math.radians(a))
        k.rod((x, TOP + 0.9, z), (x + 0.05 * c, TOP + 0.985, z + 0.05 * d), 0.003, "galvanised", 4, "")


# ── Cabinets, ladder, cables ───────────────────────────────────────────────────
def cabinet(k, kind):
    """An outdoor cabinet, 0.70 × 0.71 m and 1.75 m high, door to the south, floor at y = 0."""
    w, h, d = 0.7, 1.7, 0.71
    if k.lod == 2:
        k.box((-w / 2, 0, -d / 2), (w / 2, h + 0.05, d / 2), "white", "b")
        return
    k.box((-w / 2, 0, -d / 2), (w / 2, h, d / 2 - 0.03), "white", "bs" if k.lod else "s", k.pick(0.008, 0))
    k.box((-w / 2 - 0.02, h, -d / 2 - 0.02), (w / 2 + 0.02, h + 0.05, d / 2 + 0.03), "white", "", k.pick(0.012, 0))
    s, front = w / 2 - 0.006, d / 2
    k.box((-s, 0.03, front - 0.03), (s, h - 0.012, front), "white", "n", k.pick(0.006, 0))
    with k.at(0, 0, front):
        louvre(k, -0.2, 0.14, 0.2, 0.36, k.pick(9, 3), 0.014, "white-matte")
        if kind == 0:
            louvre(k, -0.2, 1.3, 0.2, 1.48, k.pick(7, 3), 0.014, "white-matte")
        else:
            # A heat exchanger in the door.
            k.box((-0.22, 0.62, 0), (0.22, 1.42, 0.09), "white", "n", k.pick(0.012, 0))
            with k.at(0, 0, 0.09):
                louvre(k, -0.17, 1.2, 0.17, 1.36, k.pick(6, 2), 0.012, "white-matte")
                louvre(k, -0.17, 0.68, 0.17, 0.84, k.pick(6, 2), 0.012, "white-matte")
        if k.lod == 0:
            for y in (0.22, 0.85, 1.48):
                k.rod((-s - 0.004, y - 0.045, -0.012), (-s - 0.004, y + 0.045, -0.012), 0.011, "stainless", 8, "pq")
            # Swing handle with its lock, and the stops of the rods.
            x = 0.29
            k.box((x - 0.018, 0.72, 0), (x + 0.018, 0.96, 0.008), "graphite", "n")
            k.box((x - 0.011, 0.735, 0.008), (x + 0.011, 0.9, 0.026), "graphite", "n", 0.005)
            k.rod((x, 0.925, 0.008), (x, 0.925, 0.016), 0.011, "stainless", 10, "q")
            for y in (0.12, 1.6):
                k.box((x - 0.012, y - 0.02, 0), (x + 0.012, y + 0.02, 0.012), "white", "n")
            if kind == 0:
                k.box((-0.16, 0.95, 0), (0.1, 1.12, 0.002), "white-matte", "n")
    for side in (-1, 1):
        with k.at(side * w / 2, 0, 0, 90 * side):
            if k.lod == 0:
                louvre(k, -0.2, 1.25, 0.2, 1.46, 8, 0.014, "white-matte")
                louvre(k, -0.2, 0.14, 0.2, 0.32, 7, 0.014, "white-matte")
    if k.lod == 0:
        # Lifting eyes and the gland plate at the back.
        for x in (-0.29, 0.29):
            for z in (-0.29, 0.29):
                with k.at(x, h + 0.05, z):
                    k.lathe([(0.014, 0), (0.014, 0.03), (0, 0.035)], "stainless", 6)
        with k.at(0, 0, -d / 2, 180):
            k.box((-0.22, 0.1, 0), (0.22, 0.36, 0.012), "galvanised", "n")
            for i in range(6):
                x = -0.175 + 0.07 * i
                k.rod((x, 0.2, 0.012), (x, 0.2, 0.045), 0.02, "graphite", 5, "q")


PAIR = t.layout["cell"]["cabinet"]["at"]
PLINTH = 0.2


def cabinets(k):
    x, y, z = PAIR
    with k.at(x, y, z, t.layout["cell"]["cabinet"]["turn"]):
        for i, s in enumerate((-0.365, 0.365)):
            with k.at(s, PLINTH, 0):
                cabinet(k, i)
        # Steel frame on two concrete beams.
        for s in (-0.26, 0.26):
            k.box((-0.8, 0, s - 0.1), (0.8, 0.1, s + 0.1), "concrete", "b", k.pick(0.015, 0, 0))
        if k.lod == 2:
            return
        for s in (-0.3, 0.3):
            k.box((-0.76, 0.1, s - 0.03), (0.76, PLINTH, s + 0.03), "galvanised")
        for s in (-0.71, 0, 0.71):
            k.box((s - 0.03, 0.11, -0.27), (s + 0.03, PLINTH - 0.005, 0.27), "galvanised", "ns")
        # Mains box on a post, and the GPS antenna on the same post.
        k.rod((1.05, 0, -0.3), (1.05, 2.35, -0.3), 0.024, "galvanised", k.pick(10, 6), "q")
        k.box((0.9, 0.85, -0.275), (1.2, 1.35, -0.09), "white", "n" if k.lod else "", k.pick(0.01, 0))
        if k.lod:
            return
        k.box((0.92, 0, -0.43), (1.18, 0.12, -0.17), "concrete", "b", 0.015)
        k.box((0.93, 0.88, -0.09), (1.17, 1.32, -0.082), "white", "n")
        k.rod((1.15, 1.1, -0.082), (1.15, 1.1, -0.07), 0.012, "graphite", 8, "q")
        k.box((1.0, 1.32, -0.36), (1.1, 1.345, -0.24), "galvanised")
        with k.at(1.05, 2.35, -0.3):
            k.lathe([(0.03, 0), (0.03, 0.02), (0.045, 0.028), (0.045, 0.06), (0.034, 0.085), (0.014, 0.099), (0, 0.1)], "white", 14)
        k.cable([(1.05, 0.0 + 2.33, -0.325), (1.05, 2.1, -0.335), (1.05, 0.5, -0.335), (0.9, 0.32, -0.5), (0.35, 0.36, -0.6)], 0.1, 0.005, "cable-black", 6, 3)
        for s in (0.98, 1.05, 1.12):
            k.cable([(s, 0.85, -0.18), (s, 0.5, -0.18), (s - 0.2, 0.3, -0.5), (0.45 + (s - 1) * 0.5, 0.34, -0.62)], 0.12, 0.011, "cable-black", 6, 3)
        # Earth bar with its conductors.
        k.box((-0.6, 0.03, 0.365), (-0.2, 0.08, 0.372), "copper", "")
        for i in range(4):
            k.rod((-0.56 + 0.1 * i, 0.055, 0.372), (-0.56 + 0.1 * i, 0.055, 0.385), 0.009, "steel", 6, "q")


LADDER = ROOF + 0.36
# Runs of the cable ladder: along the cabinets to the parapet, to the stair, and up its south wall.
MAIN_Z = -14.02
DOWN_X, DOWN_Z = -79.0, -15.8
RUNS = (
    ((-81.3, LADDER, MAIN_Z), (-74.5, LADDER, MAIN_Z)),
    ((DOWN_X, LADDER, DOWN_Z + 0.06), (DOWN_X, LADDER, MAIN_Z - 0.18)),
    ((DOWN_X, LADDER, DOWN_Z), (DOWN_X, DECK + 0.1, DOWN_Z)),
)
# Six cables come down from the antennas: two for each sector, the last one carries the signal.
LANES = tuple((DOWN_X - 0.1 + 0.04 * i, MAIN_Z - 0.13 + 0.04 * i, -80.85 + 0.126 * i) for i in range(6))


def ladder(k, p, q, width=0.356, rung=0.3, finish="galvanised"):
    """A cable ladder between two points: side rails, rungs on their lower flange."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    d = unit(q - p)
    side = unit(np.cross(d, (0, 1, 0))) if abs(d[1]) < 0.9 else np.array([1.0, 0, 0])
    for s in (-1, 1):
        o = side * s * width / 2
        k.bar(p + o, q + o, 0.012 if k.lod == 0 else 0.02, 0.06, finish)
    if k.lod == 2:
        return
    n = max(2, round(np.linalg.norm(q - p) / (rung * k.pick(1, 3))))
    up = np.cross(side, d)
    for i in range(n):
        c = p + (q - p) * (i + 0.5) / n - up * 0.018 * np.sign(up[1] if abs(up[1]) > 0.1 else 1)
        k.bar(c - side * width / 2, c + side * width / 2, 0.03, 0.014, finish, False)


def frame_of(name, n):
    """The frame of the n-th place of a part, as a function from its points to the layout."""
    x, y, z, turn = t.layout["cell"]["places"][name][n]
    kit = Kit()
    with kit.at(x, y, z, turn):
        m = kit.frame.copy()
    return lambda p: tuple(np.round((m @ np.array([*p, 1.0]))[:3], 3))


def active_port():
    """Where the cable of the active antenna begins, in the frame of a sector."""
    kit = Kit()
    with mounted(kit, ACTIVE):
        return kit.world((0, -ACTIVE["h"] / 2 - 0.03, 0.06))


def feeder(n, i):
    """The way of a cable from sector n to the cabinet; i is 0 for the radio unit, 1 for the 5G unit."""
    to = frame_of("cell-sector", n)
    lane_x, lane_z, end = LANES[((4, 5), (2, 3), (0, 1))[n][i]]
    deck, top = DECK + 0.06, LADDER + 0.03
    if i:
        x, y, z = active_port()
        start = [(x, y, z), (x, y - 0.2, z), (0.0, 0.62, 0.062), (0.0, 0.3, 0.062)]
        base = (0.0, 0.06, 0.17)
    else:
        y = RADIO["y"] - RADIO["h"] / 2 - 0.03
        z = -POLE - RADIO["gap"] - 0.05
        start = [(-0.015, y, z), (-0.015, y - 0.2, z), (-0.055, y - 0.42, -0.03), (-0.055, 0.3, -0.03)]
        base = (-0.17, 0.06, -0.03)
    line = [to(p) for p in start]
    x, _, z = to(base)
    if n == 0:
        line += [(x, deck, z), (x, deck, -16.45 + 0.05 * i), (lane_x, deck, -16.45 + 0.05 * i)]
    else:
        line += [(x, deck, z), (lane_x, deck, z)]
    line += [(lane_x, deck, DOWN_Z + 0.055), (lane_x, top, DOWN_Z + 0.055), (lane_x, top, lane_z), (end, top, lane_z)]
    inside = ROOF + PLINTH + 0.2
    return line + [(end, top, -13.66), (end, inside, -13.46), (end, inside, PAIR[2] - 0.15)]


def run(k):
    """The ladders and everything that lies on them."""
    y = ROOF
    for p, q in RUNS:
        ladder(k, p, q)
        if p[0] == q[0] and p[2] == q[2]:
            continue
        length = math.hypot(q[0] - p[0], q[2] - p[2])
        n = max(2, round(length / 1.6) + 1)
        along_x = p[2] == q[2]
        for i in range(n):
            s = (0.25 + (length - 0.5) * i / (n - 1)) / length
            with k.at(p[0] + (q[0] - p[0]) * s, y, p[2] + (q[2] - p[2]) * s, 0 if along_x else 90):
                k.box((-0.09, 0, -0.25), (0.09, 0.1, 0.25), "concrete", "b")
                if k.lod < 2:
                    for z in (-0.19, 0.19):
                        k.box((-0.02, 0.1, z - 0.02), (0.02, 0.36, z + 0.02), "galvanised", "b")
                    k.box((-0.02, 0.27, -0.19), (0.02, 0.31, 0.19), "galvanised", "ns")
    sides, corner = k.pick(8, 4, 3), k.pick(5, 2, 1)
    cables = t.layout["cables"]
    # The two cables that the signal takes: the same curve as in the viewer.
    for key, upto in (("cell-jumper", None), ("cell-fiber", -74.6)):
        c = cables[key]
        line = t.rounded(c["points"], c["bend"], corner)
        if upto:
            line = line[: next(i for i, p in enumerate(line) if p[0] > upto)]
        k.tube(line, c["diameter"] / 2, "cable-black", sides, "")
    # The other five cables between the antennas and the cabinets.
    for n, i in ((0, 0), (1, 0), (1, 1), (2, 0), (2, 1)):
        if k.lod < 2 or i == 0:
            k.cable(feeder(n, i), 0.2, 0.00915, "cable-black", k.pick(5, 3, 3), k.pick(3, 2, 1))
    if k.lod:
        return
    # Rubber feet under the cables on the stair, with a strap each.
    for x0, x1, z in ((-79.15, -78.86, -16.2), (-79.15, -78.94, -17.4), (-79.15, -79.02, -18.4)):
        k.box((x0, DECK, z - 0.05), (x1, DECK + 0.05, z + 0.05), "black", "b")
        k.box((x0 + 0.01, DECK + 0.05, z - 0.012), (x1 - 0.01, DECK + 0.073, z + 0.012), "galvanised", "b")
    for x in (-78.3, -77.5):
        k.box((x - 0.05, DECK, -16.5), (x + 0.05, DECK + 0.05, -16.35), "black", "b")
        k.box((x - 0.012, DECK + 0.05, -16.49), (x + 0.012, DECK + 0.073, -16.36), "galvanised", "b")
    # Clamps on the pipes and on the ladders.
    for x, yy, z, turn in t.layout["cell"]["places"]["cell-sector"]:
        with k.at(x, yy, z, turn):
            for h in (0.45, 0.72):
                k.box((-0.05, h - 0.012, POLE - 0.005), (0.05, h + 0.012, 0.076), "graphite", "n")
            for h in (0.4, 0.8, 1.2):
                k.box((-0.07, h - 0.012, -0.05), (-0.035, h + 0.012, -0.01), "graphite", "e")
    top = LADDER + 0.03
    for i in range(8):
        x = -81.0 + 0.9 * i
        k.box((x - 0.012, top - 0.012, MAIN_Z - 0.15), (x + 0.012, top + 0.014, MAIN_Z + 0.14), "graphite", "b")
    for i in range(3):
        k.box((DOWN_X - 0.13, 29.95 + 0.75 * i, DOWN_Z + 0.04), (DOWN_X + 0.13, 29.975 + 0.75 * i, DOWN_Z + 0.07), "graphite", "n")
    # Earthing: a copper strip along the ladder, and a green conductor from the pipes.
    k.bar((-81.2, LADDER - 0.06, MAIN_Z + 0.205), (-74.5, LADDER - 0.06, MAIN_Z + 0.205), 0.004, 0.025, "copper")
    to = frame_of("cell-sector", 1)
    x = DOWN_X + 0.145
    k.cable([to((0.1, 0.03, -0.1)), to((0.2, 0.02, -0.1)), (x, DECK + 0.02, -16.8), (x, DECK + 0.02, DOWN_Z + 0.05), (x, LADDER - 0.02, DOWN_Z + 0.05), (x, LADDER - 0.02, MAIN_Z + 0.2)], 0.12, 0.004, "connector-green", 5, 2)


CONDUIT = 0.017


def drop(k):
    """Conduits over the parapet, down the east side and into the ground."""
    c = t.layout["cables"]["cell-fiber"]
    sides = k.pick(8, 5, 3)
    line = t.rounded(c["points"], c["bend"], k.pick(5, 3, 1))
    first = next(i for i, p in enumerate(line) if p[0] > -74.62)
    last = next(i for i, p in enumerate(line) if p[2] < -20)
    path = line[first : last + 1].copy()
    path[-1] = [path[-2][0], path[-2][1], -60]
    k.tube(path, CONDUIT, "duct-grey", sides, "pq" if k.lod == 0 else "")
    x0, z0 = -73.88, c["points"][-6][2]
    others = ((-0.085, 0.021), (0.085, 0.017)) if k.lod < 2 else ()
    for dz, r in others:
        pts = [(-74.44, LADDER - 0.02, z0 + dz), (-74.44, 30.56, z0 + dz), (x0, 30.56, z0 + dz), (x0, -0.8, z0 + dz)]
        k.cable(pts, 0.2, r, "galvanised", sides, k.pick(4, 3), "p")
    if k.lod == 2:
        return
    n = k.pick(19, 6)
    for i in range(n):
        y = 0.9 + 28.2 * i / (n - 1)
        k.box((-74, y - 0.02, z0 - 0.16), (-73.925, y + 0.02, z0 + 0.16), "galvanised", "w")
        if k.lod == 0:
            for dz, r in ((0, CONDUIT), *others):
                # A saddle over each pipe.
                k.box((-73.925, y - 0.012, z0 + dz - r - 0.004), (x0 + r + 0.004, y + 0.012, z0 + dz + r + 0.004), "steel", "w")
    if k.lod == 0:
        # A plate on the parapet that carries the bends, and sockets where the pipes are joined.
        k.box((-74.5, ROOF + 1.16, z0 - 0.17), (-73.95, ROOF + 1.185, z0 + 0.17), "galvanised", "b")
        for y in (6.2, 12.2, 18.2, 24.2):
            for dz, r in ((0, CONDUIT), *others):
                k.rod((x0, y, z0 + dz), (x0, y + 0.09, z0 + dz), r + 0.004, "grey", 6, "pq")
        k.box((-74.0, 0, z0 - 0.25), (-73.6, 0.12, z0 + 0.25), "concrete", "bw", 0.015)
    # Hand hole where the pipes join the ducts to the north.
    k.box((-70.1, -1.45, -17.0), (-69.1, -0.02, -15.6), "concrete", "t")
    k.box((-70.0, -0.04, -16.9), (-69.2, 0.01, -15.7), "grey", "b", k.pick(0.01, 0))


def main():
    package = Package("cell", ["tile-grey", "tile-ivory", "concrete", "concrete-dark", "plaster", "ceiling", "paving", "kerb", "white", "white-matte", "grey", "graphite", "black", "glass", "aluminium", "steel", "stainless", "galvanised", "copper", "duct-grey", "cable-black", "connector-green"])
    package.part("cell-storey", storey, 0.9, 0.75, steps=12)
    package.part("cell-base", base, 1.8, 0.8, steps=12)
    package.part("cell-roof", roof, 1.0, 0.75, steps=12)
    package.part("cell-tank", tank, 0.5, 0.7, steps=8)
    package.part("cell-condenser", condenser, 0.4, 0.7, steps=8)
    package.part("cell-sector", sector, 0.25, 0.8, steps=10)
    package.part("cell-cabinets", cabinets, 0.3, 0.8, steps=10)
    package.part("cell-run", run, 0.25, 0.75, steps=7)
    package.part("cell-drop", drop, 0.2, 0.7, steps=7)
    # The signal enters and leaves at real openings.
    start = feeder(0, 1)[0]
    given = t.layout["cables"]["cell-jumper"]["points"][0]
    if np.linalg.norm(np.subtract(start, given)) > 0.002:
        print(f"cell-jumper should start at {start}, not at {given}")
    package.export("--plain" not in sys.argv)


if __name__ == "__main__":
    main()
