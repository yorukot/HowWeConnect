"""Models the home building of "How data travels": a five-storey walk-up with its top flat.

Taipei walk-ups of the 1970s to 1990s: two flats on every storey, the stair behind the middle of
the front, small ceramic tiles, balconies that their owners have closed, caged or left open.
Dimensions, sources and simplifications: research/architectural-references/modelling-home.md.
Positions: src/lib/travel/layout/home.json. Coordinates in this file are those of the layout
(x east, y up, z south, metres); `Model.build` turns them into Blender's.

Parts, each with up to three levels (`name`, `name-mid`, `name-low`):
  shell                       walls, roof and ground floor: what stays of the building
  apartment, furniture        the flat on the top floor
  cut-roof, cut-ceiling, cut-south, cut-east
                              what the cutaway takes away
  everything in KIT           windows, hoods, grilles, balconies, condensers, tanks: modelled once
                              at the origin and drawn at the `places` of the layout file, which
                              this script writes

Run:  .venv/bin/python scripts/assets/build_home.py && node scripts/assets/optimize.mjs home
"""

import json
import subprocess
import sys
from collections import defaultdict
from contextlib import contextmanager

import bpy
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import forge as f  # noqa: E402
import travel as t  # noqa: E402

LAYOUT = t.layout["home"]
B = LAYOUT["building"]
W, E = B["x"]
N, S = B["z"]
FLOORS = [0.0] + [B["groundStorey"] + i * B["storey"] for i in range(B["storeys"] - 1)]
H = B["storey"]
ROOF = B["roof"]
PARAPET = ROOF + B["parapet"]
CORE = B["core"]["x"][1]
CORE_N = B["core"]["z"][0]
FLOOR = LAYOUT["flat"]["floor"]
CEILING = LAYOUT["flat"]["ceiling"]
WALLS = LAYOUT["walls"]
CUT = WALLS["cut"]  # height at which the beams begin and the walls are cut
OUTER = WALLS["outer"]
ROOM = LAYOUT["room"]
RX0, RX1 = ROOM["x"]
RZ0, RZ1 = ROOM["z"]
HX0, HX1 = LAYOUT["hall"]["x"]
HZ0, HZ1 = LAYOUT["hall"]["z"]
BALCONY = LAYOUT["balcony"]
rng = np.random.default_rng(7)


# ── Geometry ───────────────────────────────────────────────────────────────────
def turn(deg, x=0.0, y=0.0, z=0.0):
    """Turns about the vertical, counter-clockwise from above, then moves."""
    a = np.radians(deg)
    m = np.eye(4)
    m[:3, :3] = [[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]
    m[:3, 3] = (x, y, z)
    return m


def tilt(deg, x=0.0, y=0.0, z=0.0):
    """Turns about the x axis: the top comes forward (+z) for positive angles."""
    a = np.radians(deg)
    m = np.eye(4)
    m[:3, :3] = [[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]
    m[:3, 3] = (x, y, z)
    return m


MIRROR = np.diag([-1.0, 1, 1, 1])
# A facade is always built as if it looked south: x to the right, y up, z towards the viewer.
SOUTH = np.eye(4)
EAST = turn(90, E)
NORTH = turn(180, 0, 0, N)
WEST = turn(-90, W)
PLACES = defaultdict(list)


class Model:
    """Collects faces with a finish. Tiled walls and panes have materials of their own."""

    def __init__(self, name, level=0):
        self.name, self.level = name, level
        self.v, self.count = [], 0
        self.f, self.n, self.uv, self.finish = [], [], [], []
        self.m = np.eye(4)

    @contextmanager
    def at(self, m):
        old = self.m
        self.m = old @ m
        yield self
        self.m = old

    def put(self, kit, x, y, z=0.0, deg=0.0):
        """Notes a place of something from the kit; its level is the engine's business."""
        if self.level == 0:
            m = self.m @ turn(deg, x, y, z)
            angle = np.degrees(np.arctan2(m[0, 2], m[2, 2]))
            PLACES[kit].append([round(float(q), 3) + 0.0 for q in m[:3, 3]] + [round(float(angle), 1) + 0.0])

    def add(self, v, faces, finish, normals=None, both=False, uv=None):
        """`uv` gives positions within a picture of the atlas, for finishes called pic:…"""
        if both:
            # Thin things have two sides, each with its own vertices.
            self.add(v, [tuple(q)[::-1] for q in faces], finish, None if normals is None else -np.asarray(normals, float))
        v = np.asarray(v, float) @ self.m[:3, :3].T + self.m[:3, 3]
        if np.linalg.det(self.m[:3, :3]) < 0:
            faces = [tuple(q)[::-1] for q in faces]
        if normals is not None:
            normals = np.asarray(normals, float) @ self.m[:3, :3].T
        for q in faces:
            if normals is None:
                a = v[list(q)]
                d = np.cross(a, np.roll(a, -1, 0)).sum(0)
                self.n.append([d / (np.linalg.norm(d) or 1)] * len(q))
            else:
                self.n.append([normals[i] for i in q])
            self.uv.append(None if uv is None else [uv[i] for i in q])
            self.f.append(tuple(i + self.count for i in q))
            self.finish.append(finish)
        self.v.append(v)
        self.count += len(v)

    def quad(self, a, b, c, d, finish):
        """Corners from the lower left, counter-clockwise; that is also how a picture lies on it."""
        self.add([a, b, c, d], [(0, 1, 2, 3)], finish, uv=[(0, 0), (1, 0), (1, 1), (0, 1)] if finish.startswith("pic:") else None)

    def face(self, x0, x1, y0, y1, z, finish, parts=(1, 1)):
        """An upright face; `parts` divides it so that the shade can vary over it."""
        n, m = parts
        at = [(i / n, j / m) for j in range(m + 1) for i in range(n + 1)]
        v = [(x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, z) for a, b in at]
        k = n + 1
        self.add(v, [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(m) for i in range(n)], finish, uv=at if finish.startswith("pic:") else None)

    def grid(self, origin, eu, ev, us, vs, finish, holes=()):
        """Cells between lines; the normal is eu × ev. Holes are (u0, u1, v0, v1)."""
        o, eu, ev = (np.asarray(q, float) for q in (origin, eu, ev))
        n = len(us)
        v = [o + eu * u + ev * w for w in vs for u in us]
        faces = []
        for j in range(len(vs) - 1):
            for i in range(n - 1):
                cu, cv = (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2
                if any(a < cu < b and c < cv < d for a, b, c, d in holes):
                    continue
                faces.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
        used = sorted({i for q in faces for i in q})
        index = {k: i for i, k in enumerate(used)}
        self.add([v[k] for k in used], [tuple(index[i] for i in q) for q in faces], finish)

    def wall(self, x0, x1, y0, y1, z, finish, holes=(), step=1.2, lines=(), back=False):
        """An upright face at z that looks to +z, or to −z with `back`."""
        us = cuts(x0, x1, [a for h in holes for a in h[:2]], step)
        vs = cuts(y0, y1, [a for h in holes for a in h[2:]] + list(lines), step)
        if back:
            self.grid((0, 0, z), (-1, 0, 0), (0, 1, 0), [-u for u in us[::-1]], vs, finish, [(-h[1], -h[0], h[2], h[3]) for h in holes])
        else:
            self.grid((0, 0, z), (1, 0, 0), (0, 1, 0), us, vs, finish, holes)

    def floor(self, x0, x1, z0, z1, y, finish, step=1.2, down=False, holes=()):
        us = cuts(x0, x1, [a for h in holes for a in h[:2]], step)
        ws = cuts(z0, z1, [a for h in holes for a in h[2:]], step)
        if down:
            self.grid((0, y, 0), (1, 0, 0), (0, 0, 1), us, ws, finish, holes)
        else:
            self.grid((0, y, 0), (1, 0, 0), (0, 0, -1), us, [-w for w in ws[::-1]], finish, [(h[0], h[1], -h[3], -h[2]) for h in holes])

    def box(self, x0, x1, y0, y1, z0, z1, finish, skip="", c=0.0):
        """Faces: l r (x), b t (y), n f (z; f looks to the viewer). `c` rounds the edges."""
        if c and self.level == 0:
            return self.soft(x0, x1, y0, y1, z0, z1, finish, c)
        v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        sides = {"l": (0, 4, 6, 2), "r": (1, 3, 7, 5), "b": (0, 1, 5, 4), "t": (2, 6, 7, 3), "n": (0, 2, 3, 1), "f": (4, 5, 7, 6)}
        self.add(v, [q for k, q in sides.items() if k not in skip], finish)

    def soft(self, x0, x1, y0, y1, z0, z1, finish, c):
        """A box with rounded edges: 24 vertices that keep the normals of the six sides."""
        lo, hi = np.array([x0, y0, z0]), np.array([x1, y1, z1])
        c = min(c, *(0.49 * (hi - lo)))
        v, n, index = [], [], {}
        for axis in range(3):
            for s in (0, 1):
                for a in (0, 1):
                    for b in (0, 1):
                        corner = [0, 0, 0]
                        corner[axis], corner[(axis + 1) % 3], corner[(axis + 2) % 3] = s, a, b
                        p = np.where(corner, hi - c, lo + c)
                        p[axis] = (lo, hi)[s][axis]
                        normal = np.zeros(3)
                        normal[axis] = 2 * s - 1
                        index[(tuple(corner), axis)] = len(v)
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
                    ring.append(index[(tuple(q), axis)])
                faces.append(tuple(ring if s else ring[::-1]))
            for a in (0, 1):
                for b in (0, 1):
                    q0, q1 = [0, 0, 0], [0, 0, 0]
                    q0[axis], q1[axis] = 0, 1
                    q0[u] = q1[u] = a
                    q0[w] = q1[w] = b
                    q0, q1 = tuple(q0), tuple(q1)
                    e = (index[(q0, u)], index[(q1, u)], index[(q1, w)], index[(q0, w)])
                    faces.append(e if a != b else e[::-1])
        for k in range(8):
            q = (k & 1, k >> 1 & 1, k >> 2 & 1)
            tri = tuple(index[(q, a)] for a in range(3))
            faces.append(tri if sum(q) % 2 else tri[::-1])
        # The winding of the edges follows from their normals.
        va, na = np.array(v), np.array(n)
        out = []
        for q in faces:
            a = va[list(q)]
            d = np.cross(a[1] - a[0], a[2] - a[0])
            out.append(q if d @ na[list(q)].sum(0) >= 0 else q[::-1])
        self.add(v, out, finish, n)

    def ring(self, x0, x1, y0, y1, w, z0, z1, finish, outer=False):
        """A frame in the plane of a wall: front, inner sides and, if asked, outer sides."""
        wl, wr, wb, wt = w if isinstance(w, tuple) else (w,) * 4
        a = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        b = [(x0 + wl, y0 + wb), (x1 - wr, y0 + wb), (x1 - wr, y1 - wt), (x0 + wl, y1 - wt)]
        v = [(*p, z1) for p in a + b] + [(*p, z0) for p in a + b]
        faces = [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
        if self.level < 2:
            faces += [(i + 4, (i + 1) % 4 + 4, (i + 1) % 4 + 12, i + 12) for i in range(4)]
        if outer:
            faces += [((i + 1) % 4, i, i + 8, (i + 1) % 4 + 8) for i in range(4)]
        self.add(v, faces, finish)

    def tube(self, points, radius, finish, sides=6, caps=False, taper=None):
        """A round bar along a line; `taper` is the radius at the end."""
        p = np.asarray(points, float)
        d = np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        up = np.array([0, 1.0, 0]) if abs(d[0][1]) < 0.9 else np.array([1.0, 0, 0])
        n = np.cross(d[0], up)
        v, nn = [], []
        r = np.linspace(radius, taper or radius, len(p))
        for i in range(len(p)):
            n = n - d[i] * (n @ d[i])
            n /= np.linalg.norm(n)
            b = np.cross(d[i], n)
            for k in range(sides):
                a = 2 * np.pi * (k + 0.5) / sides
                q = np.cos(a) * n + np.sin(a) * b
                v.append(p[i] + r[i] * q)
                nn.append(q)
        faces = [
            (i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k)
            for i in range(len(p) - 1)
            for k in range(sides)
        ]
        self.add(v, faces, finish, nn)
        if caps:
            self.add(v[:sides], [tuple(range(sides))[::-1]], finish)
            self.add(v[-sides:], [tuple(range(sides))], finish)

    def lathe(self, profile, at, finish, sides=16, axis="y", soft=0.8):
        """Turns (radius, height) pairs, listed from the bottom outside to the top, about an axis.
        Where two parts of the profile meet at less than acos(`soft`) the edge is rounded."""
        p = np.asarray(profile, float)
        seg = np.diff(p, axis=0)
        sn = np.column_stack([seg[:, 1], -seg[:, 0]])
        sn /= np.linalg.norm(sn, axis=1)[:, None]
        v, n, faces = [], [], []
        ang = np.arange(sides) * 2 * np.pi / sides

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
                j = (i + 1) % sides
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
        self.add(v + np.asarray(at, float), faces, finish, n)

    def slab(self, x0, x1, z0, z1, y0, y1, r, finish, c=0.002, corner=4):
        """A board with rounded corners and a soft upper edge."""
        pts, out = [], []
        for cx, cz, a0 in ((x1 - r, z0 + r, -90), (x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180)):
            for k in range(corner + 1):
                a = np.radians(a0 + 90 * k / corner)
                out.append((np.cos(a), np.sin(a)))
                pts.append((cx + r * np.cos(a), cz + r * np.sin(a)))
        n = len(pts)
        pts, out = np.array(pts), np.array(out)
        v, nn = [], []
        for q, y, normal in ((pts - out * c, y1, (0, 1, 0)), (pts, y1 - c, None), (pts, y0, None)):
            for i in range(n):
                v.append((q[i][0], y, q[i][1]))
                nn.append(normal or (out[i][0], 0, out[i][1]))
        faces = [tuple(range(n))[::-1]]
        for a in (0, 1):
            faces += [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for i in range(n)]
        self.add(v, faces, finish, nn)
        self.add(v[2 * n :], [tuple(range(n))], finish)

    def drape(self, x0, x1, y0, y1, z, finish, pitch=0.08, depth=0.03, both=False):
        """Cloth in folds. The folds are in the normals as much as in the shape, which keeps
        them soft with two rows of points to a fold."""
        n = 2 * max(2, round((x1 - x0) / pitch / (1 if self.level == 0 else 1.8)))
        v, nn = [], []
        for y in (y0, y1):
            for i, x in enumerate(np.linspace(x0, x1, n + 1)):
                s = (1 if i % 2 else -1) * (0.5 if i in (0, n) else 1)
                v.append((x, y, z + depth / 2 * np.sin(i * 2.1)))
                nn.append((0.72 * s, 0, 0.69))
        m = n + 1
        self.add(v, [(i, i + 1, m + i + 1, m + i) for i in range(n)], finish, nn, both)

    # ── Output ──
    def build(self, suffix="", glass=True):
        """The object, with one material slot for each kind of finish."""
        use = [i for i, n in enumerate(self.finish) if glass or n != "pane"]
        me = bpy.data.meshes.new(self.name + suffix)
        v = np.vstack(self.v)
        me.from_pydata(np.column_stack([v[:, 0], -v[:, 2], v[:, 1]]).tolist(), [], [self.f[i] for i in use])
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        normals = np.array([q for i in use for q in self.n[i]])
        me.normals_split_custom_set(np.column_stack([normals[:, 0], -normals[:, 2], normals[:, 1]]).tolist())
        ob = bpy.data.objects.new(self.name + suffix, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def probe(self):
        """The same faces, each drawn in a little from its corners and raised by a hair.

        Light is measured there: a corner itself is often buried in the next thing and would be
        black. Returns the object and, for each of its corners, which point of the model it is."""
        v = np.vstack(self.v)
        points, faces, keys = [], [], []
        for q, n, name in zip(self.f, self.n, self.finish):
            if name == "pane":
                continue
            a = v[list(q)]
            c = a.mean(0)
            d = c - a
            length = np.linalg.norm(d, axis=1)[:, None] + 1e-9
            flat = np.cross(a, np.roll(a, -1, 0)).sum(0)
            flat /= np.linalg.norm(flat) or 1
            p = a + d * np.minimum(0.33, 0.12 / length) + flat * 0.0012
            faces.append(tuple(range(len(points), len(points) + len(q))))
            points += p.tolist()
            keys += [(*np.round(x, 3), *np.round(m, 1)) for x, m in zip(a, n)]
        p = np.array(points)
        me = bpy.data.meshes.new(self.name + "-probe")
        me.from_pydata(np.column_stack([p[:, 0], -p[:, 2], p[:, 1]]).tolist(), [], faces)
        ob = bpy.data.objects.new(self.name + "-probe", me)
        bpy.context.scene.collection.objects.link(ob)
        return ob, keys

    def dress(self, ob, atlas, materials, light):
        """Materials, positions in their pictures, and the baked light as vertex colours."""
        me = ob.data
        slots = {}
        v = np.vstack(self.v)
        uv, colour, index = [], [], []
        k = 0
        for q, n, name, own in zip(self.f, self.n, self.finish, self.uv):
            key, _, tone = name.lstrip("!").partition("@")
            tiled = name.startswith("tile-") and self.level < 2
            boards = key == "floor" and self.level < 2
            kind = "glass" if name == "pane" else "tiles" if tiled else "boards" if boards else "home"
            index.append(slots.setdefault(kind, len(slots)))
            tint = np.full(3, float(tone or 1))
            if tiled:
                tint = tint * linear(t.FINISHES[key][0]) / IVORY
                a = np.abs(n[0])
                p = v[list(q)]
                uv += (p[:, [2, 1]] if a[0] > 0.7 else p[:, [0, 2]] if a[1] > 0.7 else p[:, [0, 1]]).tolist()
            elif boards:
                uv += (v[list(q)][:, [0, 2]] / BOARD_SPAN).tolist()
            elif kind == "glass":
                uv += [(0.5, 0.5)] * len(q)
            elif own:
                uv += [atlas.within(key, *p) for p in own]
            else:
                uv += [atlas.uv(key)] * len(q)
            for _ in q:
                if kind == "glass":
                    shade = 1.0
                else:
                    shade = 1.0 if name == "section" else light[k]
                    k += 1
                colour.append((*(tint * shade), 1))
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array(uv, float).ravel())
        layer = me.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        layer.data.foreach_set("color", np.clip(np.array(colour, np.float32), 0, 1).ravel())
        me.color_attributes.active_color = layer
        me.color_attributes.render_color_index = 0
        for kind in slots:
            me.materials.append(atlas.material if kind == "home" else materials[kind])
        me.polygons.foreach_set("material_index", index)
        return ob


def cuts(a, b, marks, step):
    """Sorted lines from a to b through the marks, no further apart than `step`."""
    keys = sorted({round(a, 4), round(b, 4), *(round(m, 4) for m in marks if a < m < b)})
    out = [keys[0]]
    for p, q in zip(keys, keys[1:]):
        n = max(1, int(np.ceil((q - p) / step - 1e-6)))
        out += [p + (q - p) * k / n for k in range(1, n + 1)]
    return out


def linear(rgb):
    c = np.asarray(rgb, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


IVORY = linear(t.FINISHES["tile-ivory"][0])


# ── Materials ──────────────────────────────────────────────────────────────────
class Atlas:
    """The finishes as swatches, and a few small pictures for things of many thin parts."""

    SIZE = (512, 256)
    # name: left, top, width, height in pixels; roughness
    PICTURES = {
        "condenser": (4, 28, 160, 112, 0.5),
        "window": (172, 28, 84, 60, 0.3),
        "window-drawn": (264, 28, 84, 60, 0.3),
        "window-blind": (172, 96, 84, 60, 0.3),
        "window-bare": (4, 152, 84, 60, 0.3),
        "glazing": (100, 152, 60, 84, 0.3),
        "door": (264, 96, 72, 77, 0.3),
        "meter": (368, 28, 32, 64, 0.5),
        "letters": (408, 28, 48, 88, 0.4),
        "shutter": (472, 20, 24, 232, 0.5),
        "print": (172, 164, 60, 80, 0.8),
        "louvres": (368, 100, 32, 32, 0.6),
    }

    def __init__(self, finishes):
        self.names = list(finishes)
        w, h = self.SIZE
        base = Image.new("RGB", (w, h), t.FINISHES["white"][0])
        orm = Image.new("RGB", (w, h), (255, 128, 0))
        a, b = ImageDraw.Draw(base), ImageDraw.Draw(orm)
        for i, key in enumerate(self.names):
            colour, rough, metal = t.FINISHES[key]
            a.rectangle((i * 8, 0, i * 8 + 7, 15), fill=colour)
            b.rectangle((i * 8, 0, i * 8 + 7, 15), fill=(255, round(rough * 255), round(metal * 255)))
        for name, (x, y, pw, ph, rough) in self.PICTURES.items():
            k = 6
            big = Image.new("RGB", (pw * k, ph * k), t.FINISHES["white"][0])
            getattr(self, "draw_" + name.replace("-", "_"))(ImageDraw.Draw(big), pw * k, ph * k)
            small = big.resize((pw, ph), Image.LANCZOS)
            # A margin in the colour of the edge keeps the mip levels clean.
            for m in (3, 2, 1):
                base.paste(small.resize((pw + 2 * m, ph + 2 * m)), (x - m, y - m))
            base.paste(small, (x, y))
            b.rectangle((x - 3, y - 3, x + pw + 2, y + ph + 2), fill=(255, round(rough * 255), 0))
        self.material = f.material("home", base=f.image("home-base", np.asarray(base)), orm=f.image("home-orm", np.asarray(orm)))
        self.material.use_backface_culling = True

    def uv(self, key):
        return ((self.names.index(key) * 8 + 4) / self.SIZE[0], 1 - 8 / self.SIZE[1])

    def within(self, key, u, v):
        x, y, w, h, _ = self.PICTURES[key.removeprefix("pic:")]
        return ((x + 0.5 + u * (w - 1)) / self.SIZE[0], 1 - (y + 0.5 + (1 - v) * (h - 1)) / self.SIZE[1])

    @staticmethod
    def draw_condenser(d, w, h):
        """Front of an outdoor unit, 0.8 × 0.56 m: fan behind its guard, outlet panel, seams."""
        white, dark, grey = t.FINISHES["white"][0], t.FINISHES["graphite"][0], (205, 205, 200)
        cx, cy, r = w * 0.4, h * 0.5, h * 0.42
        d.ellipse((cx - r * 1.06, cy - r * 1.06, cx + r * 1.06, cy + r * 1.06), fill=grey)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=dark)
        for k in range(3):
            a = k * 120 + 20
            d.pieslice((cx - r * 0.93, cy - r * 0.93, cx + r * 0.93, cy + r * 0.93), a, a + 72, fill=(104, 107, 110))
        for k in range(1, 9):
            q = r * k / 8.5
            d.ellipse((cx - q, cy - q, cx + q, cy + q), outline=white, width=round(h * 0.008))
        for k in range(12):
            a = k * np.pi / 6
            d.line((cx, cy, cx + r * np.cos(a), cy + r * np.sin(a)), fill=white, width=round(h * 0.009))
        d.ellipse((cx - r * 0.24, cy - r * 0.24, cx + r * 0.24, cy + r * 0.24), fill=white)
        d.line((w * 0.775, 0, w * 0.775, h), fill=grey, width=round(h * 0.01))
        for k in range(7):
            y = h * (0.2 + 0.05 * k)
            d.rectangle((w * 0.83, y, w * 0.95, y + h * 0.018), fill=(150, 152, 152))

    @staticmethod
    def draw_window(d, w, h, curtains=((0.04, 0.3), (0.76, 0.97)), cloth="white-matte", blind=0.0):
        """A whole window for the far view: shadow of the lintel, two sashes, curtains."""
        behind, frame = np.array((96, 106, 112.0)), (186, 190, 191)
        # Cloth and dark as they look through the pane.
        tint = np.array(t.FINISHES["glass"][0], float)
        cloth = np.array(t.FINISHES[cloth][0], float) * 0.82
        soft = tuple(int(c) for c in cloth * 0.75 + tint * 0.25)
        fold = tuple(int(c) for c in cloth * 0.64 + tint * 0.22)
        d.rectangle((0, 0, w, h), fill=tuple(int(c) for c in behind))
        for a, b in curtains:
            d.rectangle((w * a, 0, w * b, h), fill=soft)
            n = max(3, round((b - a) * 18))
            for k in range(n):
                x = w * (a + (b - a) * (k + 0.5) / n)
                d.line((x, 0, x, h), fill=fold, width=round(w * 0.016))
        if blind:
            d.rectangle((0, 0, w, h * blind), fill=soft)
            d.rectangle((0, h * blind, w, h * blind + h * 0.02), fill=fold)
        d.rectangle((0, 0, w, h * 0.13), fill=tuple(int(c) for c in behind * 0.75))
        e = round(h * 0.04)
        d.rectangle((0, 0, w - 1, h - 1), outline=frame, width=e)
        d.rectangle((w * 0.48, 0, w * 0.52, h), fill=frame)
        d.rectangle((0, 0, w, h * 0.045), fill=(150, 151, 148))
        d.rectangle((0, h * 0.955, w, h), fill=t.FINISHES["concrete"][0])

    @staticmethod
    def draw_window_drawn(d, w, h):
        Atlas.draw_window(d, w, h, ((0.03, 0.97),), "textile-warm")

    @staticmethod
    def draw_window_blind(d, w, h):
        Atlas.draw_window(d, w, h, (), "white", 0.48)

    @staticmethod
    def draw_window_bare(d, w, h):
        Atlas.draw_window(d, w, h, ())

    @staticmethod
    def draw_glazing(d, w, h):
        """One sash of a closed balcony, through which its pale wall shows; transom above."""
        for k in range(40):
            q = 0.78 + 0.22 * k / 39
            d.rectangle((0, h * k / 40, w, h * (k + 1) / 40), fill=(int(160 * q), int(168 * q), int(170 * q)))
        d.rectangle((w * 0.3, h * 0.4, w * 0.8, h), fill=(112, 122, 127))
        frame = (186, 190, 191)
        d.rectangle((0, 0, w - 1, h - 1), outline=frame, width=round(w * 0.04))
        d.rectangle((0, h * 0.2, w, h * 0.235), fill=frame)

    @staticmethod
    def draw_door(d, w, h):
        Atlas.draw_window(d, w, h)

    @staticmethod
    def draw_meter(d, w, h):
        """A meter box, 0.2 × 0.4 m, with the dial behind its window."""
        d.rectangle((0, 0, w, h), fill=t.FINISHES["grey"][0])
        d.rectangle((w * 0.05, h * 0.03, w * 0.95, h * 0.97), outline=(146, 149, 149), width=round(w * 0.03))
        d.ellipse((w * 0.18, h * 0.12, w * 0.82, h * 0.44), fill=(92, 98, 102), outline=(206, 208, 206), width=round(w * 0.05))
        d.rectangle((w * 0.3, h * 0.22, w * 0.7, h * 0.3), fill=(224, 224, 218))
        d.rectangle((w * 0.28, h * 0.6, w * 0.72, h * 0.72), fill=(226, 225, 219))

    @staticmethod
    def draw_letters(d, w, h):
        """Letter boxes: two columns of five, without names."""
        d.rectangle((0, 0, w, h), fill=(150, 153, 154))
        for i in range(2):
            for j in range(5):
                x, y = w * (0.04 + 0.48 * i), h * (0.02 + 0.195 * j)
                d.rectangle((x, y, x + w * 0.44, y + h * 0.175), fill=(200, 203, 204))
                d.rectangle((x + w * 0.07, y + h * 0.04, x + w * 0.37, y + h * 0.066), fill=(84, 87, 90))
                d.ellipse((x + w * 0.2, y + h * 0.115, x + w * 0.25, y + h * 0.14), fill=(110, 113, 115))

    @staticmethod
    def draw_shutter(d, w, h):
        """Slats of a roller shutter over 2.6 m: each catches light above and has a joint below."""
        n = 29
        tone = np.array(t.FINISHES["grey"][0], float)
        for k in range(n):
            for j in range(12):
                q = j / 12
                s = 1.1 - 0.16 * q if q < 0.86 else 0.62
                y = (k + q) * h / n
                d.rectangle((0, y, w, y + h / n / 12 + 1), fill=tuple(int(c) for c in np.clip(tone * s, 0, 255)))

    @staticmethod
    def draw_print(d, w, h):
        """A quiet landscape for the wall: mount, hills, sky."""
        d.rectangle((0, 0, w, h), fill=t.FINISHES["white"][0])
        a, b, c, e = w * 0.18, w * 0.82, h * 0.16, h * 0.8
        d.rectangle((a, c, b, e), fill=(221, 214, 198))
        d.polygon([(a, h * 0.5), (w * 0.36, h * 0.4), (w * 0.55, h * 0.52), (w * 0.7, h * 0.45), (b, h * 0.53), (b, e), (a, e)], fill=t.FINISHES["leaf"][0])
        d.polygon([(a, h * 0.62), (w * 0.42, h * 0.57), (w * 0.62, h * 0.68), (b, h * 0.61), (b, e), (a, e)], fill=t.FINISHES["leaf-dark"][0])
        d.rectangle((a, h * 0.74, b, e), fill=(198, 196, 186))

    @staticmethod
    def draw_louvres(d, w, h):
        d.rectangle((0, 0, w, h), fill=t.FINISHES["grey"][0])
        for k in range(8):
            d.rectangle((w * 0.08, h * (0.08 + 0.11 * k), w * 0.92, h * (0.13 + 0.11 * k)), fill=(112, 115, 116))


TILE_SPAN = 1.0  # metres that the picture of the tiles covers


def tile_material():
    """Glazed tiles of 45 × 95 mm in running bond with sunk joints. Their tones vary a little, as fired clay
    does; with distance the mip levels blend joints and tiles into one even colour."""
    px, cols, rows = 512, 10, 20
    y, x = np.mgrid[0:px, 0:px] + 0.5
    u, v = x / px * cols, y / px * rows
    j = v.astype(int)
    u = u + 0.5 * (j % 2)
    i = u.astype(int)
    r = np.random.default_rng(3)
    joint = 0.0055 / 2 / TILE_SPAN
    d = np.minimum(np.minimum(u - i, 1 - (u - i)) / cols, np.minimum(v - j, 1 - (v - j)) / rows)
    inside = np.clip((d - joint * 0.6) / (joint * 0.8), 0, 1)
    tone = 1 + r.normal(0, 0.016, (rows, cols))[j, i % cols]
    warm = r.normal(0, 0.006, (rows, cols))[j, i % cols]
    tile = np.array(t.FINISHES["tile-ivory"][0], float) * 1.02 * np.dstack([tone + warm, tone, tone - warm])
    grout = np.array([186, 181, 170.0])
    base = grout + (tile - grout) * inside[..., None]
    # Grooves, and a slight tilt of every tile that makes the wall glitter unevenly.
    gv, gu = np.gradient(inside * 0.55)
    tu, tv = (r.normal(0, 0.012, (rows, cols))[j, i % cols] * inside for _ in range(2))
    normal = f.normal_image(gu + tu, -gv + tv)
    name = "home-tiles"
    m = f.material(name, rough=0.55, base=f.image(f"{name}-base", np.uint8(np.clip(base, 0, 255))), normal=f.image(f"{name}-normal", normal))
    m.use_backface_culling = True
    return m


BOARD_SPAN = 1.92  # metres that the picture of the boards covers: 16 boards of 120 mm


def board_material():
    """Boards laid from west to east with staggered ends, a faint grain and narrow joints."""
    px, rows = 512, 16
    r = np.random.default_rng(5)
    y, x = np.mgrid[0:px, 0:px] + 0.5
    grain = r.normal(0, 1, (px, px))
    k = np.exp(-0.5 * (np.fft.fftfreq(px) * px / 5) ** 2)  # long along the board, fine across it
    grain = np.real(np.fft.ifft(np.fft.fft(grain, axis=1) * k, axis=1))
    grain /= grain.std()
    tone = np.ones((px, px))
    joint = y % (px / rows) < 1
    for j in range(rows):
        a = r.uniform(0, 0.5) * px
        b = a + r.uniform(0.4, 0.6) * px
        row = slice(j * px // rows, (j + 1) * px // rows)
        inside = (x[row] > a) & (x[row] < b)
        tone[row] = np.where(inside, 1 + r.normal(0, 0.022), 1 + r.normal(0, 0.022))
        joint[row] |= (np.abs(x[row] - a) < 0.5) | (np.abs(x[row] - b) < 0.5)
    tone = tone * (1 + 0.011 * grain) * np.where(joint, 0.66, 1)
    base = np.array(t.FINISHES["floor"][0], float) * 1.02 * tone[..., None]
    m = f.material("home-boards", rough=t.FINISHES["floor"][1], base=f.image("home-boards-base", np.uint8(np.clip(base, 0, 255))))
    m.use_backface_culling = True
    return m


def glass_material():
    """Clear panes with a grey tint: interiors and curtains stay visible behind them."""
    m = f.material("home-glass", color=tuple(linear(t.FINISHES["glass"][0])), rough=0.06)
    next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Alpha"].default_value = 0.3
    m.surface_render_method = "BLENDED"
    m.use_backface_culling = True
    return m


# ── Windows and what hangs on facades ──────────────────────────────────────────
def window(M, x0, x1, y0, y1, frame="aluminium", curtain="both", cloth="white-matte", sashes=2, sill=True, real=False, picture="window"):
    """A sliding window in a wall whose outer face is z = 0.

    Reveal, fixed frame, sashes in two tracks, panes, sill and, unless a modelled room lies
    behind it (`real`), a dark space with a curtain. From afar it is a picture."""
    if M.level == 2 or M.level and real:
        return M.face(x0, x1, y0, y1, 0.02, f"pic:{picture}")
    z = -0.085
    deep = -OUTER if real else z - 0.07
    for x, s in ((x0, 1), (x1, -1)):
        q = [(x, y0, 0), (x, y0, deep), (x, y1, deep), (x, y1, 0)]
        M.quad(*(q if s > 0 else q[::-1]), "!tile-ivory")
    M.quad((x0, y1, 0), (x0, y1, deep), (x1, y1, deep), (x1, y1, 0), "plaster")
    if sill:
        # A sill of cast stone, 40 mm in front of the tiles.
        M.box(x0 - 0.04, x1 + 0.04, y0 - 0.05, y0 + 0.014, 0, 0.04, "concrete", "n")
        M.quad((x0, y0 + 0.014, 0), (x1, y0 + 0.014, 0), (x1, y0 + 0.022, z), (x0, y0 + 0.022, z), "concrete")
    else:
        M.quad((x0, y0, deep), (x0, y0, 0), (x1, y0, 0), (x1, y0, deep), "concrete")
    w = 0.038
    M.ring(x0, x1, y0, y1, (w, w, 0.055, w), z - 0.07, z, frame)
    a, b = x0 + w * 0.6, x1 - w * 0.6
    c, d = y0 + 0.04, y1 - w * 0.6
    step = (b - a) / sashes
    for k in range(sashes):
        track = z - 0.018 - 0.03 * (k % 2)
        s0, s1 = a + k * step - 0.02 * (k > 0), a + (k + 1) * step + 0.02 * (k < sashes - 1)
        M.ring(s0, s1, c, d, (0.036, 0.036, 0.045, 0.036), track - 0.024, track, frame)
        M.face(s0, s1, c, d, track - 0.012, "pane")
    if real:
        # The inner side in one piece: frame and meeting stiles.
        with M.at(turn(180, 0, 0, 2 * z - 0.07)):
            M.ring(-x1, -x0, y0, y1, (0.06, 0.06, 0.075, 0.06), z - 0.04, z, frame)
            for k in range(1, sashes):
                M.box(-a - k * step - 0.025, -a - k * step + 0.025, y0 + 0.075, y1 - 0.06, z - 0.04, z - 0.01, frame, "nbt")
        return
    back = z - 0.5
    # The dark behind: one shape whose normals look at the opening.
    v = [(x, y, q) for q in (deep, back) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    mid = np.array([(x0 + x1) / 2, (y0 + y1) / 2, 0])
    n = mid - np.array(v)
    M.add(v, [(4, 5, 6, 7), (0, 4, 7, 3), (5, 1, 2, 6), (7, 6, 2, 3), (0, 1, 5, 4)], "graphite", n / np.linalg.norm(n, axis=1)[:, None])
    cz, width = z - 0.15, x1 - x0
    if curtain in ("both", "left"):
        M.drape(x0, x0 + width * 0.27, y0, y1, cz, cloth)
    if curtain in ("both", "right"):
        M.drape(x1 - width * 0.22, x1, y0, y1, cz, cloth)
    if curtain == "drawn":
        M.drape(x0, x1, y0, y1, cz, cloth, 0.13)
    if curtain == "blind":
        h = y1 - (y1 - y0) * 0.48
        M.face(x0, x1, h, y1, cz + 0.05, cloth)
        M.box(x0, x1, h - 0.025, h, cz + 0.04, cz + 0.06, "grey", "nlr")


def hood(M, x0, x1, y, depth=0.5, drop=0.17, finish="connector-green", z=0.0):
    """A rain hood of sheet with cover strips, on brackets."""
    d = 0.014
    v = [(x, y - s * drop - e, z + s * depth) for e in (0, d) for x, s in ((x0, 0), (x1, 0), (x1, 1), (x0, 1))]
    M.add(v, [(0, 3, 2, 1), (3, 7, 6, 2)] + ([(4, 5, 6, 7), (0, 4, 7, 3), (1, 2, 6, 5)] if M.level < 2 else []), finish)
    if M.level == 2:
        return
    n = max(2, round((x1 - x0) / 0.6)) + 1
    for k, x in enumerate(np.linspace(x0 + 0.02, x1 - 0.02, n)):
        if M.level == 0:
            q = (y + 0.008, y - drop + 0.008)
            M.add([(x - 0.016, q[0], z), (x - 0.016, q[1], z + depth + 0.004), (x + 0.016, q[1], z + depth + 0.004), (x + 0.016, q[0], z)], [(0, 1, 2, 3)], "aluminium")
        if k % 2 == 0:
            M.tube([(x, y - 0.3, z), (x, y - drop - 0.02, z + depth * 0.95)], 0.01, "galvanised", 3)


def bars(M, x0, x1, y0, y1, z, finish, pitch=0.12, rails=4, w=0.012):
    """Upright bars with cross rails, in a plane."""
    if M.level == 1:
        pitch, w, rails = pitch * 1.9, w * 1.35, min(rails, 3)
    n = max(1, round((x1 - x0) / pitch))
    for x in np.linspace(x0, x1, n + 1):
        M.tube([(x, y0, z), (x, y1, z)], w * 0.62, finish, 3)
    for y in np.linspace(y0, y1, rails):
        M.tube([(x0, y, z + w * 0.8), (x1, y, z + w * 0.8)], w * 0.75, finish, 3)


def cage(M, x0, x1, y0, y1, depth, finish="white", z=0.0, rails=4, roof=None):
    """A security grille that stands out from the wall, with a floor of slats and a hood."""
    if M.level < 2:
        bars(M, x0, x1, y0, y1, z + depth, finish, rails=rails)
        for x, s in ((x1, 90), (x0, -90)):
            with M.at(turn(s, x)):
                bars(M, *((-z - depth, -z) if s > 0 else (z, z + depth)), y0, y1, 0, finish, rails=rails)
        M.ring(x0 - 0.01, x1 + 0.01, y0 - 0.02, y1 + 0.02, 0.028, z + depth - 0.02, z + depth + 0.01, finish, outer=M.level == 0)
        for zz in np.linspace(z + 0.04, z + depth - 0.04, 2 if M.level else 5):
            M.box(x0, x1, y0 - 0.015, y0, zz - 0.014, zz + 0.014, finish, "lrbn")
        for x in (x0 + 0.06, x1 - 0.06):
            M.tube([(x, y0 - 0.35, z), (x, y0 - 0.02, z + depth * 0.9)], 0.01, finish, 3)
    else:
        M.ring(x0, x1, y0, y1, 0.04, z, z + depth, finish)
    if roof:
        hood(M, x0 - 0.06, x1 + 0.06, y1 + 0.16, depth + 0.16, 0.13, roof, z=z)


def condenser(M, x=-0.4, y=0.0, z=0.0, brackets=False):
    """An outdoor unit of 0.80 × 0.56 × 0.29 m, on the wall or on blocks."""
    w, h, d = 0.8, 0.56, 0.29
    M.box(x, x + w, y, y + h, z, z + d, "white", "" if M.level < 2 else "nb", 0.012)
    M.face(x + 0.012, x + w - 0.012, y + 0.012, y + h - 0.012, z + d + 0.001, "pic:condenser")
    if M.level == 2:
        return
    # Pipes leave at the side through a cover.
    M.box(x + w, x + w + 0.035, y + 0.06, y + 0.24, z + 0.06, z + 0.2, "white", "lb")
    M.quad((x + w + 0.0005, y + 0.28, z + 0.26), (x + w + 0.0005, y + 0.28, z + 0.04), (x + w + 0.0005, y + 0.5, z + 0.04), (x + w + 0.0005, y + 0.5, z + 0.26), "pic:louvres")
    if brackets:
        for bx in (x + 0.12, x + w - 0.16):
            M.box(bx, bx + 0.035, y - 0.035, y, 0, z + d + 0.02, "galvanised", "n")
            M.box(bx, bx + 0.035, y - 0.36, y - 0.035, 0, 0.03, "galvanised", "nbt")
            M.tube([(bx + 0.017, y - 0.34, 0.02), (bx + 0.017, y - 0.03, z + d - 0.02)], 0.012, "galvanised", 3)
        sx = x + w + 0.03
        M.tube(t.rounded([(sx, y + 0.12, z + 0.12), (sx + 0.1, y + 0.12, z + 0.1), (sx + 0.1, y + 0.52, 0.03), (sx + 0.1, y + 0.6, -0.03)], 0.07, 2), 0.022, "white-matte", 5)
    else:
        for bx in (x + 0.06, x + w - 0.16):
            M.box(bx, bx + 0.1, y - 0.1, y, z, z + d, "concrete", "bt")


def window_unit(M, x, y):
    """An older air conditioner that sits in the window and hangs over the street."""
    M.box(x, x + 0.62, y, y + 0.4, -0.05, 0.42, "textile-warm", "n", 0.01)
    if M.level < 2:
        M.face(x + 0.05, x + 0.57, y + 0.05, y + 0.35, 0.421, "pic:louvres")
        for bx in (x + 0.08, x + 0.5):
            M.tube([(bx, y - 0.3, 0), (bx, y, 0.36)], 0.011, "galvanised", 4)


def downpipe(M, x, y0, y1, r=0.05, z=0.075, finish="duct-grey", foot=True, plain=False):
    """A plastic pipe with a socket and a clip on every storey."""
    if M.level == 2:
        return
    plain = plain or M.level > 0
    sides = 4 if plain else 6
    line = [(x, y0 + (0.14 if foot else 0), z), (x, y1, z)]
    if foot and not plain:
        line = [(x, y0 + 0.02, z + 0.1), (x, y0 + 0.07, z + 0.03), *line]
    M.tube(line, r, finish, sides)
    if not plain:
        for y in np.arange(y0 + 1.1, y1 - 0.3, H):
            M.tube([(x, y - 0.05, z), (x, y + 0.05, z)], r + 0.007, finish, sides)
            for a, b in ((x - r - 0.02, x - r + 0.01), (x + r - 0.01, x + r + 0.02)):
                M.box(a, b, y - 0.3, y - 0.27, 0, z, "galvanised", "nblr")


def pot(M, x, y, z, r, h, finish="duct", leaves=14, size=0.3, upright=0.6, seed=5, coarse=False):
    """A plant in a pot. Leaves have two sides and a fold along the middle."""
    q = np.random.default_rng(seed)
    M.lathe([(r * 0.72, 0), (r, h), (r * 0.9, h), (0, h * 0.97)], (x, y, z), finish, 8 if coarse else 12, soft=0.5)
    for k in range(leaves):
        a = k * 2.4 + q.uniform(-0.3, 0.3)
        lift = q.uniform(0.25, 1) * upright
        length = size * q.uniform(0.7, 1.1)
        out = np.array([np.cos(a), 0, np.sin(a)])
        root = np.array([x, y + h * 0.9, z]) + out * r * 0.4 * q.uniform()
        base = root + out * length * 0.2 * (1 - lift) + [0, length * 0.25 * lift, 0]
        tip = base + out * length * (1.05 - 0.6 * lift) + [0, length * q.uniform(0.2, 1.0) * (0.35 + lift), 0]
        leaf(M, root if coarse else base, tip, length * 0.2, "leaf-dark" if k % 3 else "leaf", length * 0.05)
        if not coarse:
            M.tube([root, base], 0.004 + size * 0.004, "leaf-dark", 3)


def leaf(M, base, tip, width, finish, fold):
    """Two halves that meet in a fold; four points a side."""
    d = np.asarray(tip) - base
    side = np.cross(d, [0, 1.0, 0])
    side /= np.linalg.norm(side) + 1e-9
    up = np.cross(side, d)
    up /= np.linalg.norm(up) + 1e-9
    mid = base + d * 0.45 + up * length_of(d) * 0.06
    v = [base, mid + side * width + up * fold, tip, mid - side * width + up * fold]
    n = [up, up - side * 0.45, up, up + side * 0.45]
    M.add(v, [(0, 1, 2), (0, 2, 3)], finish, np.array([q / np.linalg.norm(q) for q in n]), True)


def length_of(v):
    return float(np.linalg.norm(v))


# ── Balconies ──────────────────────────────────────────────────────────────────
BX0, BX1 = BALCONY["x"]
BMID, BHALF = (BX0 + BX1) / 2, (BX1 - BX0) / 2
DEEP = BALCONY["depth"]
WALL = 0.12  # parapets of balconies


def balcony_slab(M, x0, x1, top=True):
    M.box(x0, x1, -0.15, 0, 0, DEEP, "concrete", "n" if top else "nt")
    if M.level == 0:
        # A drip groove along the edge, and the spout that drains the floor.
        M.box(x0 + 0.04, x1 - 0.04, -0.165, -0.15, DEEP - 0.06, DEEP - 0.04, "concrete-dark", "t")
        M.tube([(x1 - 0.3, -0.05, DEEP - 0.02), (x1 - 0.3, -0.07, DEEP + 0.11)], 0.022, "duct-grey", 6, True)


def parapet(M, x0, x1, top, tile, step=1.4):
    """Tiled outside, plastered inside, with a coping; its floor is y = 0."""
    for x, s in ((x0, -1), (x1, 1)):
        with M.at(turn(90 * s, x)):
            M.wall(*((-DEEP, 0) if s > 0 else (0, DEEP)), 0, top, 0, tile, step=step)
        if M.level < 2:
            with M.at(turn(-90 * s, x - s * WALL)):
                M.wall(*((0, DEEP - WALL) if s > 0 else (-DEEP + WALL, 0)), 0, top, 0, "plaster", step=step)
    M.wall(x0, x1, 0, top, DEEP, tile, step=step)
    if M.level < 2:
        M.wall(x0 + WALL, x1 - WALL, 0, top, DEEP - WALL, "plaster", step=step, back=True)
    c = 0.025
    q = DEEP - WALL - c
    for a, b, d, e, skip in ((x0 - c, x1 + c, q, DEEP + c, ""), (x0 - c, x0 + WALL + c, 0, q, "nf"), (x1 - WALL - c, x1 + c, 0, q, "nf")):
        M.box(a, b, top, top + 0.045, d, e, "concrete", skip + ("b" if M.level else ""))


def glazing(M, x0, x1, y0, y1, z, sashes):
    """Windows with which an owner has closed a balcony: frame, transom, sliding sashes."""
    step = (x1 - x0 - 0.09) / sashes
    if M.level == 2:
        for k in range(sashes):
            M.face(x0 + k * step, x0 + (k + 1) * step, y0, y1, z, "pic:glazing")
        return
    t0 = y1 - 0.42
    M.ring(x0, x1, y0, y1, 0.045, z - 0.07, z, "aluminium", outer=True)
    M.box(x0 + 0.045, x1 - 0.045, t0, t0 + 0.04, z - 0.07, z, "aluminium", "lrn")
    for k in range(sashes):
        a, b = x0 + 0.045 + k * step, x0 + 0.045 + (k + 1) * step
        track = z - 0.015 - 0.026 * (k % 2)
        M.ring(a - 0.015, b + 0.015, y0 + 0.045, t0, 0.034, track - 0.022, track, "aluminium", outer=M.level == 0)
        M.face(a, b, y0 + 0.05, t0, track - 0.01, "pane")
        M.face(a, b, t0 + 0.04, y1 - 0.04, z - 0.04, "pane")
        if k:
            M.box(a - 0.015, a + 0.015, t0 + 0.04, y1 - 0.045, z - 0.06, z - 0.005, "aluminium", "btn")


def balcony_glazed(M):
    x0, x1 = -BHALF, BHALF
    balcony_slab(M, x0, x1)
    parapet(M, x0, x1, 1.1, "tile-clay")
    y0, y1 = 1.145, H - 0.15
    glazing(M, x0 + 0.03, x1 - 0.03, y0, y1, DEEP - 0.03, 4)
    for x, s in ((x1 - 0.03, 90), (x0 + 0.03, -90)):
        with M.at(turn(s, x)):
            glazing(M, *((-DEEP + 0.03, 0) if s > 0 else (0, DEEP - 0.03)), y0, y1, 0, 1)


def balcony_cage(M):
    x0, x1 = -BHALF, BHALF
    balcony_slab(M, x0, x1)
    parapet(M, x0, x1, 1.1, "tile-sand")
    cage(M, x0 - 0.03, x1 + 0.03, 1.03, 2.5, DEEP + 0.28, "white", rails=6, roof="connector-green")


def balcony_rail(M):
    x0, x1 = -BHALF, BHALF
    balcony_slab(M, x0, x1)
    parapet(M, x0, x1, 0.38, "tile-clay")
    top, rail, z, finish = 0.425, 1.12, DEEP - WALL / 2, "graphite"
    a, b = x0 + 0.06, x1 - 0.06
    M.box(a - 0.03, b + 0.03, rail - 0.03, rail, z - 0.03, z + 0.03, finish, "")
    for x in (a, b):
        M.box(x - 0.03, x + 0.03, rail - 0.03, rail, 0, z - 0.03, finish, "nf")
    if M.level < 2:
        bars(M, a, b, top, rail - 0.03, z, finish, 0.125, 2, 0.014)
        for x, s in ((b, 90), (a, -90)):
            with M.at(turn(s, x)):
                bars(M, *((-z, 0) if s > 0 else (0, z)), top, rail - 0.03, 0, finish, 0.125, 2, 0.014)


def tank(M, r=0.49, h=1.38, stand=0.35):
    """A stainless water tank on a steel stand, with ribs, a domed lid, level pipe and outlet."""
    sides = (14, 12, 7)[M.level]
    b = stand
    prof = [(r * 0.93, b), (r, b + 0.05)]
    if M.level == 0:
        for k in range(1, 4):
            q = b + h * k / 4
            prof += [(r, q - 0.05), (r + 0.02, q), (r, q + 0.05)]
    prof += [(r, b + h - 0.06), (r * 0.93, b + h), (r * 0.5, b + h + 0.1), (0.21, b + h + 0.13)]
    prof += [(0.21, b + h + 0.19), (0, b + h + 0.21)] if M.level < 2 else [(0, b + h + 0.14)]
    M.lathe(prof, (0, 0, 0), "stainless", sides, soft=0.55)
    c = r * 0.72
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * c, sz * c
            M.box(x - 0.025, x + 0.025, 0, b - 0.05, z - 0.025, z + 0.025, "galvanised", "bt")
        M.box(sx * c - 0.025, sx * c + 0.025, b - 0.05, b, -r, r, "galvanised", "b")
    if M.level:
        return
    for sz in (-1, 1):
        M.box(-r, r, b - 0.05, b, sz * c - 0.025, sz * c + 0.025, "galvanised", "b")
    q = np.array([0.707, 0.707])
    M.tube(t.rounded([(*(q * (r - 0.02))[:1], b + 0.12, (q * (r - 0.02))[1]), ((q * (r + 0.07))[0], b + 0.12, (q * (r + 0.07))[1]), ((q * (r + 0.07))[0], b + h - 0.1, (q * (r + 0.07))[1]), ((q * (r - 0.02))[0], b + h - 0.1, (q * (r - 0.02))[1])], 0.04, 1), 0.013, "white", 4)


# ── The kit ────────────────────────────────────────────────────────────────────
def win(w, h, *a, **k):
    return lambda M: window(M, -w / 2, w / 2, 0, h, *a, **k)


def over(w, finish):
    """A hood over an opening; its origin is the middle of the head of the window."""
    return lambda M: hood(M, -w / 2 - 0.12, w / 2 + 0.12, 0.2, finish=finish)


def grille(w, h, roof):
    return lambda M: cage(M, -w / 2 - 0.08, w / 2 + 0.08, -0.08, h + 0.06, 0.34, "white", roof=roof)


# name: what draws it, and what it stands or hangs on when its shade is baked. All are drawn
# fine up to about 40 m and then in their low form, except the ONE that have no other.
ONE = {"hood-180-green", "hood-180-steel", "hood-140-green", "hood-140-white", "pot-broad", "pot-tall"}
KIT = {
    "window-180-a": (win(1.8, 1.3, "aluminium", "both", "white-matte"), "opening"),
    "window-180-b": (win(1.8, 1.3, "white", "drawn", "textile-warm", picture="window-drawn"), "opening"),
    "window-180-c": (win(1.8, 1.3, "aluminium", "blind", "white", picture="window-blind"), "opening"),
    "window-140-a": (win(1.4, 1.3, "aluminium", "left", "textile-warm"), "opening"),
    "window-140-b": (win(1.4, 1.3, "white", "both", "white-matte"), "opening"),
    "window-140-c": (win(1.4, 1.3, "aluminium", "blind", "white", picture="window-blind"), "opening"),
    "window-stair": (win(1.4, 1.2, "aluminium", None, picture="window-bare"), "opening"),
    "window-small": (win(0.6, 0.6, "aluminium", "drawn", "white-matte", 1, picture="window-drawn"), "opening"),
    "door-200-a": (win(2.0, 2.14, "aluminium", "both", "white-matte", 2, False, picture="door"), "opening"),
    "door-200-b": (win(2.0, 2.14, "white", "left", "textile-warm", 2, False, picture="door"), "opening"),
    "hood-180-green": (over(1.8, "connector-green"), "wall"),
    "hood-180-steel": (over(1.8, "galvanised"), "wall"),
    "hood-140-green": (over(1.4, "connector-green"), "wall"),
    "hood-140-white": (over(1.4, "white-matte"), "wall"),
    "cage-180": (grille(1.8, 1.3, "connector-green"), "wall"),
    "cage-140": (grille(1.4, 1.3, "galvanised"), "wall"),
    "bars-140": (lambda M: bars(M, -0.7, 0.7, 0, 1.3, -0.01, "graphite") if M.level < 2 else M.ring(-0.7, 0.7, 0, 1.3, 0.03, 0.0, 0.016, "graphite"), "opening"),
    "condenser": (lambda M: condenser(M, z=-0.145, y=0.1), "floor"),
    "condenser-wall": (lambda M: condenser(M, z=0.07, brackets=True), "wall"),
    "balcony-glazed": (balcony_glazed, "storey"),
    "balcony-cage": (balcony_cage, "storey"),
    "balcony-rail": (balcony_rail, "storey"),
    "tank": (tank, "floor"),
    "pot-broad": (lambda M: pot(M, 0, 0, 0, 0.15, 0.25, "duct", 10, 0.46, coarse=True), "floor"),
    "pot-tall": (lambda M: pot(M, 0, 0, 0, 0.13, 0.22, "white-matte", 10, 0.58, 1.0, 8, True), "floor"),
}


def surroundings(kind):
    """A wall, a floor or a storey for the shade of a thing that is baked by itself."""
    M = Model("around")
    if kind == "floor":
        M.floor(-3, 3, -3, 3, -0.001, "concrete", 9)
    if kind in ("wall", "storey"):
        M.wall(-5, 5, -3, 5, -0.001, "concrete", step=12)
    if kind == "storey":
        M.box(-BHALF, BHALF, H - 0.15, H, 0, DEEP, "concrete", "n")
    return M


# ── Facades ────────────────────────────────────────────────────────────────────
FIN = 0.15  # half the width of the fins beside the stair
OPEN = LAYOUT["openings"]
DOOR, BACK, HALL = OPEN["balconyDoor"], OPEN["roomWindow"], OPEN["hallWindow"]
BATH, BED = OPEN["bathWindow"], OPEN["bedWindow"]
WEST_WINDOW = ROOM["window"]


def middle(pair):
    return (pair[0] + pair[1]) / 2


def front_openings(y):
    """Balcony door, window beside it and window of the hall, as holes in the south wall."""
    return [
        (*DOOR["x"], y + 0.06, y + DOOR["head"]),
        (*BACK["x"], y + BACK["sill"], y + BACK["head"]),
        (*HALL["x"], y + HALL["sill"], y + HALL["head"]),
    ]


# What the owners have made of their balconies and windows; storeys count from the first above
# the street, the west flat before the east one.
FRONT = {
    (1, 0): ("cage", "door-200-a", "window-140-c", "window-140-a", ["hood-140-green", "bars-140"], False),
    (1, 1): ("glazed", "door-200-b", "window-140-b", "window-140-b", ["cage-140"], False),
    (2, 0): ("rail", "door-200-b", "window-140-a", "window-140-b", ["hood-140-green", "bars-140"], False),
    (2, 1): ("cage", "door-200-a", "window-140-a", "window-140-c", ["hood-140-white"], True),
    (3, 0): ("glazed", "door-200-a", "window-140-b", "window-140-a", ["hood-140-white"], True),
    (3, 1): ("rail", "door-200-a", "window-140-c", "window-140-b", ["cage-140"], False),
    (4, 1): ("glazed", "door-200-b", "window-140-a", "window-140-a", ["hood-140-white"], True),
}


def street_side(M):
    """South front without the cut part of the top storey."""
    end = -CORE - FIN
    for (storey, side), (kind, door, back, hall, extras, cooled) in FRONT.items():
        y = FLOORS[storey]
        with M.at(MIRROR if side else SOUTH):
            top = PARAPET if storey == 4 else y + H
            # From the distance of the second level windows are pictures in front of the wall.
            if M.level == 0:
                M.wall(W, end, y, top, 0, "tile-ivory", front_openings(y), 1.2, (y + 0.3, y + 2.75))
            else:
                M.face(W, end, y, top, 0, "tile-ivory", (3, 1) if M.level == 1 else (1, 1))
            M.put(door, middle(DOOR["x"]), y + 0.06)
            M.put(back, middle(BACK["x"]), y + BACK["sill"])
            M.put(hall, middle(HALL["x"]), y + HALL["sill"])
            M.put(f"balcony-{kind}", BMID, y)
            for e in extras:
                M.put(e, middle(HALL["x"]), y + (HALL["head"] if e.startswith("hood") else HALL["sill"]))
            if cooled:
                M.put("condenser-wall", middle(HALL["x"]) - 0.1, y + HALL["sill"] - 0.8)
            if kind == "rail":
                M.put("condenser", BX0 + 0.75 if side else -6.4, y, 0.3)
                for k, x in enumerate((-9.05, -8.55, -7.9, -5.0, -4.55) if not side else (-5.1, -4.6)):
                    M.put(["pot-broad", "pot-tall"][k % 2], x, y, 0.7, k * 70)
            if (storey, side) == (3, 1) and M.level < 2:
                laundry(M, BX0 + 0.3, BX1 - 0.3, y + 2.4, 0.65)
    # The slab of the top balcony stays: it is one piece with the floor of the room.
    with M.at(turn(0, BMID, FLOOR)):
        balcony_slab(M, -BHALF, BHALF, False)
    stair_bay(M)
    ground_floor(M)


def laundry(M, x0, x1, y, z):
    """A pole under the ceiling of a balcony with a few things on it."""
    M.tube([(x0, y, z), (x1, y, z)], 0.014, "stainless", 5)
    x = x0 + 0.5
    for w, h, finish in ((0.5, 0.62, "white-matte"), (0.42, 0.55, "textile"), (0.62, 0.95, "textile-warm"), (0.45, 0.6, "white-matte")):
        M.drape(x, x + w, y - h, y - 0.01, z, finish, 0.16, 0.03, True)
        x += w + 0.1


def stair_bay(M):
    """The middle of the front: tiled bay between two fins, with a window on every half landing."""
    z, top = 0.15, ROOF + 2.7
    middles = [(FLOORS[k] + FLOORS[k + 1]) / 2 for k in range(1, 4)] + [(FLOORS[4] + ROOF) / 2]
    wins = [(-0.7, 0.7, y + 0.98, y + 2.18) for y in middles]
    with M.at(turn(0, 0, 0, z)):
        if M.level == 0:
            M.wall(-CORE + FIN, CORE - FIN, FLOORS[1] - 0.35, top, 0, "tile-ivory", wins, lines=[w[3] + d for w in wins for d in (0.1, 0.45)])
        else:
            M.face(-CORE + FIN, CORE - FIN, FLOORS[1] - 0.35, top, 0, "tile-ivory")
        for k, (_, _, y, head) in enumerate(wins):
            M.put("window-stair", 0, y)
            if M.level < 2:
                M.box(-0.8, 0.8, head + 0.04, head + 0.1, 0, 0.28, "concrete", "n")
    for s in (-1, 1):
        x0, x1 = s * CORE - FIN, s * CORE + FIN
        step = 1.8 if M.level == 0 else 20
        M.wall(x0, x1, 0, PARAPET + 0.08, 0.4, "tile-clay", step=step)
        # The fin is deeper on the side of the balconies than on the side of the stair.
        inner, outer = (x1, x0) if s < 0 else (x0, x1)
        for x, d, look in ((outer, 0.4, s), (inner, 0.25, -s)):
            with M.at(turn(90 * look, x)):
                M.wall(*((-0.4, d - 0.4) if look > 0 else (0.4 - d, 0.4)), 0, PARAPET + 0.08, 0, "tile-clay", step=step)
        M.box(x0 - 0.02, x1 + 0.02, PARAPET + 0.08, PARAPET + 0.13, 0.0, 0.42, "concrete", "n")


def shutter(M, x0, x1, y1, z=-0.12):
    """A steel roller shutter in its guides; the slats are a picture."""
    M.face(x0, x1, 0, y1, z, "pic:shutter", (4, 4) if M.level == 0 else (1, 1))
    if M.level == 2:
        return
    M.box(x0, x1, 0, 0.055, z - 0.01, z + 0.03, "aluminium", "nblr")
    for a in (x0, x1 - 0.06):
        M.box(a, a + 0.06, 0, y1, z, z + 0.05, "aluminium", "nbt")
    M.box((x0 + x1) / 2 - 0.08, (x0 + x1) / 2 + 0.08, 0.5, 0.54, z, z + 0.03, "graphite", "nb")


def ground_floor(M):
    head = 2.62
    end = -CORE - FIN
    # Piers, shutters, a small shop and blank sign boards.
    for side in (0, 1):
        with M.at(MIRROR if side else SOUTH):
            holes = [(W + 0.45, -5.6, 0, head), (-5.2, end, 0, head)]
            M.wall(W, end, -0.15, FLOORS[1], 0, "tile-ivory", holes, 1.5 if M.level == 0 else 9, (0, head))
            for k, (a, b, _, h) in enumerate(holes):
                q = -0.18
                M.quad((a, 0, 0), (a, 0, q), (a, h, q), (a, h, 0), "tile-ivory")
                if b < end:
                    M.quad((b, 0, q), (b, 0, 0), (b, h, 0), (b, h, q), "tile-ivory")
                M.quad((a, h, 0), (a, h, q), (b, h, q), (b, h, 0), "plaster")
                if (side, k) == (1, 1):
                    shopfront(M, a, b, h)
                else:
                    shutter(M, a, b, h)
                if (side, k) != (0, 0):
                    M.box(a + 0.05, b - 0.05, head + 0.08, head + 0.66, 0, 0.1, "white-matte", "n", 0.006)
                    if M.level == 0:
                        M.ring(a + 0.04, b - 0.04, head + 0.07, head + 0.67, 0.02, 0.0, 0.106, "aluminium", outer=True)
            if M.level < 2:
                for a, b in ((W, W + 0.45), (-5.6, -5.2)):
                    M.box(a - 0.01, b + 0.01, 0, 0.3, 0, 0.015, "concrete-dark", "nb")
            if side:
                hood(M, -5.25, end - 0.05, 2.62, 0.9, 0.26, "connector-green")
            M.box(W, end, 0, 0.06, 0, 0.18, "concrete", "nb")
    # Entrance: recessed steel door with a side light, letter boxes, intercom, canopy, step.
    z = 0.15
    a, b, h = -0.42, 1.12, 2.35
    x0, x1 = -CORE + FIN, CORE - FIN
    d = z - 0.45
    M.wall(x0, x1, -0.15, FLOORS[1] - 0.35, z, "tile-grey", [(a, b, 0.12, h)], 1.0 if M.level == 0 else 9)
    for q in ([(a, 0.12, z), (a, 0.12, d), (a, h, d), (a, h, z)], [(b, 0.12, d), (b, 0.12, z), (b, h, z), (b, h, d)], [(a, h, z), (a, h, d), (b, h, d), (b, h, z)]):
        M.quad(*q, "tile-grey")
    M.floor(a, b, d, z, 0.12, "concrete")
    M.face(a, b, 0.12, h, d + 0.005, "graphite")
    m = 0.55
    if M.level < 2:
        M.ring(a, b, 0.12, h, 0.05, d, d + 0.07, "stainless")
        M.box(m - 0.02, m + 0.03, 0.17, h - 0.05, d, d + 0.07, "stainless", "nbt")
        leaf0, leaf1 = a + 0.05, m - 0.02
        M.box(leaf0, leaf1, 0.17, 1.05, d + 0.01, d + 0.045, "stainless", "nb", 0.004)
        M.ring(leaf0, leaf1, 1.05, h - 0.05, (0.09, 0.09, 0.02, 0.09), d + 0.01, d + 0.045, "stainless")
        bars(M, leaf0 + 0.09, leaf1 - 0.09, 1.07, h - 0.14, d + 0.035, "stainless", 0.1, 3)
        bars(M, m + 0.03, b - 0.05, 0.17, h - 0.05, d + 0.04, "stainless", 0.1, 5)
        M.tube([(leaf1 - 0.05, 0.95, d + 0.1), (leaf1 - 0.05, 1.35, d + 0.1)], 0.014, "steel", 6, True)
        # Letter boxes, two columns of five, and the intercom.
        M.box(-1.2, -0.62, 0.95, 1.83, z, z + 0.13, "stainless", "n")
        M.face(-1.195, -0.625, 0.955, 1.825, z + 0.131, "pic:letters")
        M.box(1.18, 1.3, 1.25, 1.55, z, z + 0.03, "steel", "n", 0.004)
        M.face(1.2, 1.28, 1.3, 1.44, z + 0.031, "pic:louvres")
    M.box(x0 + 0.02, x1 - 0.02, 2.62, 2.74, z, z + 0.95, "concrete", "n")
    if M.level < 2:
        M.box(x0 + 0.02, x1 - 0.02, 2.74, 2.8, z + 0.89, z + 0.95, "concrete", "b")
    M.box(x0, x1, 0, 0.12, z, z + 0.42, "concrete", "nb")


def shopfront(M, x0, x1, h):
    """A small shop: door and display window in aluminium, a curtain half across."""
    z = -0.12
    if M.level:
        M.face(x0, (x0 + x1) / 2, 0, h, z, "pic:door")
        M.face((x0 + x1) / 2, x1, 0, h, z, "pic:door")
        return
    split = x0 + 1.0
    half = (split + x1) / 2
    M.ring(x0, x1, 0.05, h, 0.05, z - 0.06, z, "aluminium")
    for x in (split, half):
        M.box(x - 0.025, x + 0.025, 0.1, h - 0.05, z - 0.06, z, "aluminium", "nbt")
    M.box(x0 + 0.05, x1 - 0.05, 2.05, 2.1, z - 0.06, z, "aluminium", "nlr")
    M.box(split + 0.025, x1 - 0.05, 0.05, 0.5, z - 0.05, z - 0.01, "white-matte", "nb")
    for a, b in ((x0, split), (split, half), (half, x1)):
        M.face(a, b, 0.1, h, z - 0.03, "pane")
    back = z - 0.9
    M.wall(x0, x1, 0, h, back, "concrete-dark", step=0.9)
    M.floor(x0, x1, back, z - 0.06, 0.05, "concrete")
    M.floor(x0, x1, back, z - 0.06, h, "plaster", down=True)
    for x, s in ((x0, 90), (x1, -90)):
        with M.at(turn(s, x)):
            M.wall(*((-z + 0.06, -back) if s > 0 else (back, z - 0.06)), 0, h, 0, "concrete-dark", step=9)
    M.drape(half, x1 - 0.05, 0.5, 2.05, z - 0.14, "white-matte", 0.12)
    M.box(split + 0.2, half - 0.2, 0.05, 0.85, z - 0.75, z - 0.35, "oak", "nb")


# Window of the room, bathroom window, window of the bedroom and what hangs on them.
SIDE = {
    (1, 0): ("window-180-a", ["cage-180"], "window-140-a", ["hood-140-green"], True),
    (2, 0): ("window-180-b", ["hood-180-steel", "condenser-wall"], "window-140-b", ["cage-140"], False),
    (3, 0): ("window-180-c", ["hood-180-green", "condenser-wall"], "window-140-c", ["hood-140-white"], False),
    (4, 0): ("window-180-a", ["hood-180-steel"], "window-140-b", ["hood-140-green"], True),
    (1, 1): ("window-180-c", ["hood-180-steel", "unit"], "window-140-b", ["cage-140"], False),
    (2, 1): ("window-180-a", ["hood-180-green", "condenser-wall"], "window-140-a", ["hood-140-white"], True),
    (3, 1): ("window-180-b", ["cage-180"], "window-140-c", ["hood-140-green"], False),
}


def side_wall(M, west):
    """East or west side: the wall, its openings and what has been hung on it.

    Written for the east side, where u is the distance from the street. On the west side the
    top storey belongs to the open flat, and the wall ends where the roof is lifted off."""
    far = -N
    fine = M.level == 0 and not west  # the camera hardly ever sees the west side
    cut = west and M.level < 2
    half = WEST_WINDOW["width"] / 2
    with M.at(MIRROR if west else np.eye(4)):
        doors = [(8.2, 9.1, 0, 2.1), (2.2, 3.6, 1.15, 2.45)]
        if M.level == 1:
            M.face(0, far, -0.15, FLOORS[1], 0, "tile-ivory")
        elif M.level == 0:
            M.wall(0, far, -0.15, FLOORS[1], 0, "tile-ivory", doors, 2 if fine else 4, (0.3,) if fine else ())
            M.quad((8.2, 2.1, 0), (8.2, 2.1, -0.07), (9.1, 2.1, -0.07), (9.1, 2.1, 0), "plaster")
        else:
            M.face(0, far, -0.15, PARAPET, 0, "tile-ivory")
        M.put("window-140-c", 2.9, 1.15)
        M.put("bars-140", 2.9, 1.15)
        # A back door of painted steel.
        M.face(8.2, 9.1, 0, 2.1, -0.065 if M.level == 0 else 0.02, "grey")
        if M.level == 0:
            M.ring(8.2, 9.1, 0, 2.1, 0.05, -0.06, 0.01, "steel", outer=True)
        for k in range(1, 5):
            y = FLOORS[k]
            real = k == 4 and west
            top = (CUT if cut else PARAPET) if k == 4 else y + H
            holes = [
                (-WEST_WINDOW["z"] - half, -WEST_WINDOW["z"] + half, y + WEST_WINDOW["sill"], y + WEST_WINDOW["sill"] + WEST_WINDOW["height"]),
                (-BATH["z"][1], -BATH["z"][0], y + BATH["sill"], y + BATH["head"]),
                (-BED["z"][1], -BED["z"][0], y + BED["sill"], y + BED["head"]),
            ]
            if M.level == 0:
                M.wall(0, far, y, top, 0, "tile-ivory", holes, 2 if fine else 4, (y + 0.35, y + 2.75) if fine else ())
            elif M.level == 1:
                M.face(0, far, y, top, 0, "tile-ivory")
            u, v = middle(holes[0][:2]), middle(holes[2][:2])
            if real:
                if M.level < 2:
                    for q, n, frame in zip(holes, (2, 1, 2), ("white", "aluminium", "aluminium")):
                        window(M, *q, frame=frame, sashes=n, real=True)
                else:
                    for q in holes:
                        M.face(*q, 0.02, "pic:window")
                M.put("hood-180-green", u, holes[0][3])
                M.put("hood-140-white", v, holes[2][3])
                continue
            room, on_room, bed, on_bed, cooled = SIDE[k, int(west)]
            M.put(room, u, holes[0][2])
            M.put("window-small", middle(holes[1][:2]), holes[1][2])
            M.put(bed, v, holes[2][2])
            for x, q, names in ((u, holes[0], on_room), (v, holes[2], on_bed)):
                for name in names:
                    if name == "unit":
                        window_unit(M, x - 0.6, q[3] - 0.42)
                    elif name.startswith("hood"):
                        M.put(name, x, q[3])
                    elif name.startswith("cage"):
                        M.put(name, x, q[2])
                    else:
                        M.put(name, x - 0.1, q[2] - 0.82)
            if cooled:
                M.put("condenser-wall", v - 0.1, holes[2][2] - 0.82)
        # Rain water, waste water with branches from the bathrooms, gas.
        end = CUT if west else ROOF
        downpipe(M, 0.35, 0, end, plain=west)
        downpipe(M, 8.05, 0, end, 0.055, plain=west)
        downpipe(M, 8.28, 2.4, end - 1.2, 0.038, 0.06, foot=False, plain=west)
        if M.level < 2:
            M.tube([(5.4, 0.7, 0.05), (5.4, end - 1.4, 0.05), (5.4, end - 1.35, -0.02)], 0.014, "steel", 4)
        if fine:
            for k in range(1, 5):
                y = FLOORS[k] + 0.35
                M.tube(t.rounded([(7.35, y, -0.02), (7.35, y, 0.07), (7.95, y - 0.1, 0.07), (8.05, y - 0.22, 0.07)], 0.05, 1), 0.028, "duct-grey", 5)
            # Telephone and television lines that came later, held by clips.
            for dx, dy in ((0, 0), (0.025, 0.06), (0.05, -0.05)):
                M.tube([(4.6 + dx, 2.9 + dy, 0.02), (4.6 + dx, end - 2.2 - dy * 6, 0.02)], 0.006, "cable-black", 3)
            M.box(4.5, 4.76, 2.6, 2.95, 0, 0.09, "grey", "n", 0.006)
        if not west:
            meters(M)


def meters(M):
    """Electricity meters of the ten flats, on the ground floor."""
    if M.level == 2:
        return M.box(3.98, 5.22, 1.0, 1.95, 0, 0.12, "grey", "n")
    M.box(3.95, 5.25, 0.95, 2.02, 0, 0.02, "concrete-dark", "n")
    for i in range(5):
        for j in range(2):
            x, y = 4.02 + i * 0.24, 1.02 + j * 0.5
            if M.level == 0:
                M.box(x, x + 0.2, y, y + 0.4, 0.02, 0.15, "grey", "nbf")
            M.face(x + 0.002, x + 0.198, y + 0.002, y + 0.398, 0.151, "pic:meter")
        if M.level == 0:
            M.tube([(4.12 + i * 0.24, 1.92, 0.08), (4.12 + i * 0.24, 2.58, 0.08)], 0.014, "duct-grey", 4)
    if M.level == 0:
        M.box(3.98, 5.22, 2.55, 2.63, 0, 0.12, "grey", "n")


def rear(M):
    """The north side, which the visitor hardly sees: windows, hoods, pipes."""
    bed, kitchen = OPEN["rearWindow"], OPEN["kitchenWindow"]
    if M.level == 2:
        M.face(W, E, -0.15, PARAPET, 0, "tile-ivory")
    for k in range(5):
        y = FLOORS[k]
        low = y - (0.15 if not k else 0)
        for side in (0, 1):
            real = k == 4 and side == 0
            # Seen from the north the west flat lies on the right.
            with M.at(SOUTH if side == 0 else MIRROR):
                top = (CUT if real else PARAPET) if k == 4 else y + (H if k else FLOORS[1])
                holes = [(-q["x"][1], -q["x"][0], y + q["sill"], y + q["head"]) for q in (bed, kitchen)]
                if M.level == 0:
                    M.wall(CORE, E, low, top, 0, "tile-ivory", holes, 4)
                elif M.level == 1:
                    M.face(CORE, E, low, top, 0, "tile-ivory")
                names = [("window-180-a", "window-180-b", "window-180-c")[(k + side) % 3], "window-140-c"]
                for q, name in zip(holes, names):
                    if real and M.level < 2:
                        window(M, *q, real=True)
                    elif real:
                        M.face(*q, 0.012, "pic:window")
                    else:
                        M.put(name, middle(q[:2]), q[2])
                M.put("hood-180-green" if (k + side) % 2 else "hood-180-steel", middle(holes[0][:2]), holes[0][3])
                if (k + side) % 2:
                    M.put("condenser-wall", middle(holes[0][:2]), holes[0][2] - 0.82)
        if M.level < 2:
            M.wall(-CORE, CORE, low, PARAPET if k == 4 else y + (H if k else FLOORS[1]), 0, "tile-ivory", [(-0.3, 0.3, y + 1.5, y + 2.1)] if M.level == 0 else [], 4)
        M.put("window-small", 0, y + 1.5)
    for x, top, r in ((5.4, CUT, 0.05), (-5.2, ROOF, 0.05), (1.9, CUT, 0.055), (-1.9, ROOF, 0.055)):
        downpipe(M, x, 0, top, r, plain=True)


# ── Roof ───────────────────────────────────────────────────────────────────────
def coping(M, x0, x1, z0, z1, y=PARAPET):
    M.box(x0, x1, y, y + 0.06, z0, z1, "concrete", "" if M.level == 0 else "b", 0.008)


def drain(M, x, z, y):
    if M.level == 0:
        M.lathe([(0.11, y), (0.11, y + 0.015), (0.075, y + 0.02), (0, y + 0.07)], (x, 0, z), "graphite", 8, soft=0.3)


def pipes_on_roof(M, lines, y, r=0.02):
    """Water pipes on little blocks; points are (x, z)."""
    for line in lines:
        M.tube(t.rounded([(x, y + 0.11, z) for x, z in line], 0.08, 2), r, "galvanised", 5 if M.level == 0 else 3)
        if M.level == 0:
            for a, b in zip(line, line[1:]):
                a, b = np.array(a), np.array(b)
                n = int(length_of(b - a) // 2)
                for k in range(n):
                    x, z = a + (b - a) * (k + 0.5) / n
                    M.box(x - 0.07, x + 0.07, y, y + 0.09, z - 0.05, z + 0.05, "concrete", "b")


def vent(M, x, z, y, turbine=False):
    if turbine:
        M.lathe([(0.11, y), (0.11, y + 0.4), (0.2, y + 0.46), (0.235, y + 0.6), (0.2, y + 0.74), (0.08, y + 0.82), (0, y + 0.83)], (x, 0, z), "stainless", 10 if M.level == 0 else 6, soft=0.6)
        if M.level == 0:
            for k in range(8):
                a = k * np.pi / 4
                p = [(x + q * np.cos(a + b), y + h, z + q * np.sin(a + b)) for q, h, b in ((0.205, 0.46, 0), (0.246, 0.6, 0.18), (0.205, 0.74, 0.36))]
                M.tube(p, 0.009, "steel", 3)
    else:
        M.tube(t.rounded([(x, y, z), (x, y + 0.75, z), (x + 0.18, y + 0.75, z), (x + 0.18, y + 0.62, z)], 0.09, 2), 0.05, "duct-grey", 7 if M.level == 0 else 4)


def roof_deck(M, x0, x1, z0, z1, hole=None):
    """Waterproof coating in lanes over the screed."""
    M.floor(x0, x1, z0, z1, ROOF, "concrete", 1.3 if M.level == 0 else 12, holes=[hole] if hole else ())
    if M.level == 0:
        for x in np.arange(np.ceil(x0 / 1.05) * 1.05, x1 - 0.1, 1.05):
            end = hole[2] if hole and hole[0] < x < hole[1] else z1
            M.floor(x - 0.02, x + 0.02, z0, end, ROOF + 0.008, "concrete@0.8", 20)


def canopy(M, x0, x1):
    """The roof of the uppermost balconies."""
    M.box(x0, x1, ROOF - 0.3, ROOF - 0.15, 0, DEEP, "concrete", "n")
    M.box(x0, x1, ROOF - 0.15, ROOF - 0.09, DEEP - 0.08, DEEP, "concrete", "b")


def roof(M):
    """Roof of the other flat with the stair tower, the tanks and what collects on such roofs."""
    w, c = 0.15, 0.03
    step = 1.6 if M.level == 0 else 12
    x0, x1, z0, z1 = -CORE, E - w, N + w, S - w
    west = W + w if M.level == 2 else x0
    roof_deck(M, west, x1, z0, z1, (-CORE, CORE, CORE_N, z1))
    # Parapets: inner faces and copings. Their outer faces belong to the facades.
    lines = (ROOF + 0.3,) if M.level == 0 else ()
    M.wall(west, x1, ROOF, PARAPET, z0, "plaster", step=step, lines=lines)
    M.wall(CORE, x1, ROOF, PARAPET, z1, "plaster", step=step, back=True, lines=lines)
    with M.at(turn(-90, x1)):
        M.wall(z0, z1, ROOF, PARAPET, 0, "plaster", step=step, lines=lines)
    coping(M, west - (w + c if M.level == 2 else 0), E + c, N - c, N + w + c)
    coping(M, CORE + FIN, E + c, S - w - c, S + c)
    coping(M, E - w - c, E + c, N + w + c, S - w - c)
    canopy(M, -BX1, -BX0)
    if M.level < 2:
        # What the cut leaves at x = −1.5: slab, beams, parapet, wall of the tower.
        with M.at(turn(-90, -CORE)):
            M.face(N, S, CUT, ROOF, 0, "section")
            M.face(N, N + w, ROOF, PARAPET, 0, "section")
    tower(M)
    # A tank for the lower flats, pipes, condenser, drying frames, rain shed at the back.
    M.put("tank", 8.1, ROOF, -2.2)
    M.put("condenser", 3.2, ROOF, -0.95, 180)
    shed(M, 2.6, 8.9, N + 0.3, -8.1, ROOF)
    vent(M, 6.1, -5.6, ROOF, True)
    if M.level == 2:
        return
    pipes_on_roof(M, [[(8.1, -2.9), (8.1, -4.2), (4.6, -4.2), (4.6, -11.4)], [(4.75, -4.35), (4.75, -11.6)]], ROOF)
    for x, z in ((E - 0.4, -0.4), (E - 0.4, -7.6), (1.9, -0.4)):
        drain(M, x, z, ROOF)
    vent(M, 2.3, -7.1, ROOF)
    for z in (-5.2, -7.2):
        for x in (6.9, 8.9):
            M.tube([(x, ROOF, z), (x, ROOF + 1.75, z)], 0.022, "galvanised", 5)
        M.tube([(6.8, ROOF + 1.72, z), (9.0, ROOF + 1.72, z)], 0.018, "stainless", 5)
    M.drape(7.1, 8.2, ROOF + 0.75, ROOF + 1.72, -5.2, "white-matte", 0.2, 0.04, True)
    for k, (x, z) in enumerate(((5.2, -0.72), (5.8, -0.66), (6.35, -0.75), (6.85, -0.68))):
        M.put(["pot-broad", "pot-tall"][k % 2], x, ROOF, z, k * 80)


def tower(M):
    """The stair comes out on the roof under a small tower that carries the tanks."""
    top = ROOF + 2.7
    step = 1.4 if M.level == 0 else 9
    door = (3.55, 4.45, ROOF + 0.12, ROOF + 2.12)
    for q, a, b, holes in ((turn(90, CORE), -0.15, -CORE_N, [door] if M.level < 2 else []), (turn(-90, -CORE), CORE_N, 0.15, []), (turn(180, 0, 0, CORE_N), -CORE, CORE, [])):
        with M.at(q):
            M.wall(a, b, ROOF, top, 0, "tile-ivory", holes, step, (ROOF + 0.3,) if M.level == 0 else ())
            if a != -0.15:
                continue
            u0, u1, v0, v1 = door
            if M.level < 2:
                M.quad((u0, v0, 0), (u0, v0, -0.12), (u0, v1, -0.12), (u0, v1, 0), "plaster")
                M.quad((u1, v0, -0.12), (u1, v0, 0), (u1, v1, 0), (u1, v1, -0.12), "plaster")
                M.quad((u0, v1, 0), (u0, v1, -0.12), (u1, v1, -0.12), (u1, v1, 0), "plaster")
                M.box(u0, u1, v0 - 0.12, v0, -0.12, 0.08, "concrete", "nb")
                M.ring(u0, u1, v0, v1, 0.05, -0.12, -0.06, "steel")
                M.tube([(u0 + 0.12, v0 + 0.95, -0.05), (u0 + 0.12, v0 + 1.1, -0.05)], 0.012, "steel", 5, True)
            M.face(u0, u1, v0, v1, -0.085 if M.level < 2 else 0.01, "grey")
            M.face(u0 + 0.2, u1 - 0.2, v0 + 0.2, v0 + 0.65, -0.084 if M.level < 2 else 0.012, "pic:louvres")
            hood(M, u0 - 0.15, u1 + 0.15, v1 + 0.28, 0.6, 0.14, "connector-green")
    for a, b in ((-CORE, -CORE + FIN), (CORE - FIN, CORE)):
        M.face(a, b, PARAPET + 0.08, top, 0.15, "tile-ivory")
    e = 0.14
    M.box(-CORE - e, CORE + e, top, top + 0.16, CORE_N - e, 0.15 + e, "concrete", "", 0.01)
    M.floor(-CORE - e + 0.1, CORE + e - 0.1, CORE_N - e + 0.1, 0.15 + e - 0.1, top + 0.162, "concrete-dark", step)
    deck = top + 0.16
    M.put("tank", -0.68, deck, -1.35)
    M.put("tank", 0.68, deck, -1.3, 90)
    if M.level == 2:
        return
    # Ladder to the tanks and their pipes.
    with M.at(turn(180, 0, 0, CORE_N)):
        for x in (-1.2, -0.82):
            M.tube([(x, ROOF + 0.3, 0.2), (x, top + 0.95, 0.2), (x, top + 1.0, 0.1), (x, top + 1.0, -0.3), (x, top + 0.2, -0.35)], 0.018, "galvanised", 5)
        for y in np.arange(ROOF + 0.5, top + 0.2, 0.3 if M.level == 0 else 0.6):
            M.tube([(-1.2, y, 0.2), (-0.82, y, 0.2)], 0.012, "galvanised", 4)
    sides = 5 if M.level == 0 else 3
    for x, z in ((-0.68, -3.6), (0.68, -2.6)):
        q = deck + 0.1
        M.tube(t.rounded([(x, deck + 0.4, -1.9), (x, q, -2.0), (x, q, z), (1.72, q, z), (1.72, ROOF + 0.11, z)], 0.1, 2), 0.022, "galvanised", sides)
    pipes_on_roof(M, [[(1.72, -2.6), (4.45, -2.6), (4.45, -11.2)], [(1.72, -3.6), (2.6, -3.6), (2.6, -7.8)]], ROOF)


def shed(M, x0, x1, z0, z1, y):
    """A roof of ribbed steel sheet on posts over the drying place, as on many of these houses."""
    hi, lo = y + 2.5, y + 2.2
    for x in np.linspace(x0 + 0.1, x1 - 0.1, 4 if M.level < 2 else 2):
        for z, top in ((z0 + 0.1, hi), (z1 - 0.1, lo)):
            M.box(x - 0.025, x + 0.025, y, top - 0.04, z - 0.025, z + 0.025, "galvanised", "bt")
        if M.level < 2:
            M.tube([(x, hi - 0.03, z0), (x, lo - 0.03, z1)], 0.026, "galvanised", 4)
    # As with cloth, the ribs are drawn by the normals as much as by the shape.
    n = 2 * round((x1 - x0) / (0.2, 0.4, 9)[M.level]) or 2
    v, nn = [], []
    for z, h in ((z0 - 0.15, hi + 0.015), (z1 + 0.2, lo - 0.01)):
        for i, x in enumerate(np.linspace(x0 - 0.15, x1 + 0.15, n + 1)):
            v.append((x, h + 0.012 * (i % 2), z))
            nn.append((0.5 if i % 2 else -0.5, 0.86, 0.08) if M.level < 2 else (0, 1, 0.08))
    m = n + 1
    M.add(v, [(i + 1, i, i + m, i + m + 1) for i in range(n)], "kerb", nn, True)


# ── The part of the roof that opens ────────────────────────────────────────────
# Everything that carries or touches the ceiling: x0, x1, z0, z1, and the sides that lie in the
# surface of something else and are left out.
WALL_LINES = [
    (W, W + 0.24, N, S, "lnf"),
    (W + 0.24, -CORE, S - 0.24, S, "lrf"),
    (W + 0.24, -CORE, N, N + 0.24, "lrn"),
    (W + 0.24, -CORE, -4.78, -4.54, "lr"),
    (-4.24, -4.0, -4.54, S - 0.24, "nf"),
    (-5.06, -4.82, N + 0.24, -4.78, "nf"),
]


def cut_roof(M):
    """Slab, beams and parapet over the west flat, with what stands on them."""
    w, c = 0.15, 0.03
    x1 = -CORE
    lines, above = (ROOF + 0.3,), (CUT + 0.35,)
    roof_deck(M, W + w, x1, N + w, S - w)
    M.wall(W + w, x1, ROOF, PARAPET, N + w, "plaster", step=1.6, lines=lines)
    M.wall(W + w, x1 - FIN, ROOF, PARAPET, S - w, "plaster", step=1.6, back=True, lines=lines)
    with M.at(turn(90, W + w)):
        M.wall(-S + w, -N - w, ROOF, PARAPET, 0, "plaster", step=1.6, lines=lines)
    M.wall(W, x1 - FIN, CUT, PARAPET, S, "tile-ivory", step=1.5, lines=above)
    M.wall(W, x1, CUT, PARAPET, N, "tile-ivory", step=1.5, back=True, lines=above)
    with M.at(turn(-90, W)):
        M.wall(N, S, CUT, PARAPET, 0, "tile-ivory", step=1.5, lines=above)
    coping(M, W - c, x1 - FIN, S - w - c, S + c)
    coping(M, W - c, x1, N - c, N + w + c)
    coping(M, W - c, W + w + c, N + w + c, S - w - c)
    canopy(M, BX0, BX1)
    # Ceiling between the beams; beams in plaster, cut where they carry the walls.
    M.floor(W, x1, N, S, CEILING, "ceiling", 2, down=True)
    for a, b, p, q, hidden in WALL_LINES:
        M.box(a, b, CUT, CEILING, p, q, "ceiling", "bt" + hidden)
        M.floor(a, b, p, q, CUT, "section", 20, down=True)
    # The section through slab, beams and parapet, towards the stair.
    with M.at(turn(90, x1)):
        M.face(-S, -N, CEILING, ROOF, 0, "section")
        M.face(-N - w, -N, ROOF, PARAPET, 0, "section")
        for _, b, p, q, _ in WALL_LINES:
            if b == x1:
                M.face(-q, -p, CUT, CEILING, 0, "section")
    # On the deck: drains, vents, pipes, a condenser, boxes with plants.
    for x, z in ((W + 0.4, -0.4), (W + 0.4, -7.6)):
        drain(M, x, z, ROOF)
    vent(M, -8.2, -7.2, ROOF)
    vent(M, -2.6, -8.0, ROOF, True)
    pipes_on_roof(M, [[(-2.1, -6.4), (-2.1, -10.9), (-6.4, -10.9)], [(-2.25, -6.4), (-2.25, -10.7), (-4.2, -10.7)]], ROOF)
    with M.at(turn(90, -5.2, ROOF, -9.2)):
        condenser(M, y=0.1)
    for k, x in enumerate((-8.4, -7.1, -5.8)):
        planter(M, x, ROOF, -0.75, 1.1, k)
    # A lamp over the middle of the room.
    M.lathe([(0, CEILING - 0.03), (0.05, CEILING - 0.03), (0.05, CEILING)], (-6.6, 0, -2.4), "white", 10)
    M.tube([(-6.6, CEILING - 0.03, -2.4), (-6.6, 15.1, -2.4)], 0.004, "graphite", 3)
    M.lathe([(0.2, 14.88), (0.2, 14.9), (0.17, 15.02), (0.04, 15.1), (0, 15.1)], (-6.6, 0, -2.4), "white-matte", 16, soft=0.5)


def planter(M, x, y, z, w, seed):
    M.box(x, x + w, y + 0.03, y + 0.33, z, z + 0.32, "grey", "b", 0.01)
    M.floor(x + 0.03, x + w - 0.03, z + 0.03, z + 0.29, y + 0.332, "soil-deep", 9)
    for k in range(3):
        with M.at(turn(50 * k, x + w * (k + 0.5) / 3, y + 0.3, z + 0.16)):
            q = np.random.default_rng(seed * 3 + k)
            for j in range(6):
                a = j * 1.05 + q.uniform(-0.3, 0.3)
                out = np.array([np.cos(a), 0, np.sin(a)])
                leaf(M, out * 0.02, out * q.uniform(0.1, 0.22) + [0, q.uniform(0.18, 0.36), 0], 0.055, "leaf" if j % 3 else "leaf-dark", 0.015)


# ── The south wall that opens ──────────────────────────────────────────────────
def cut_south(M):
    """South wall of the top flat with everything that hangs on it, and its balcony."""
    y = FLOOR
    x0, x1 = W + OUTER, -CORE - FIN
    holes = front_openings(y)
    M.wall(x0, x1, y, CUT, 0, "tile-ivory", holes, 1.2, (y + 0.3,))
    M.wall(x0, HX1, y, CUT, -OUTER, "plaster", holes, 1.0, back=True)
    for q, frame, sill in zip(holes, ("white", "white", "aluminium"), (False, True, True)):
        window(M, *q, frame=frame, sill=sill, real=True)
    M.floor(x0, x1, -OUTER, 0, CUT, "section", 20)
    M.floor(x0, x1, -OUTER, 0, y, "section", 20, down=True)
    for x, s in ((x0, -90), (x1, 90)):
        with M.at(turn(s, x)):
            M.face(*((0, OUTER) if s > 0 else (-OUTER, 0)), y, CUT, 0, "section")
    M.wall(HX1, x1, y, CUT, -OUTER, "section", step=9, back=True)
    with M.at(turn(0, BMID, y)):
        parapet(M, -BHALF, BHALF, 1.1, "tile-sand")
        M.floor(-BHALF, BHALF, DEEP - WALL, DEEP, 0, "section", 9, down=True)
        a, b, z, top = -BHALF + 0.06, BHALF - 0.06, DEEP - WALL / 2, 1.235
        M.tube([(a, top, 0.0), (a, top, z - 0.05), (a + 0.05, top, z), (b - 0.05, top, z), (b, top, z - 0.05), (b, top, 0.0)], 0.019, "stainless", 6)
        for x in np.linspace(a, b, 6):
            M.tube([(x, 1.145, z), (x, top, z)], 0.011, "stainless", 4)
    skirting(M, [((DOOR["x"][1] + 0.06, -OUTER), (RX1, 0)), ((RX0, -OUTER), (DOOR["x"][0] - 0.06, 0)), ((HX0, -OUTER), (HX1, 0))], 180)
    # Curtains pushed aside, on a rail.
    z = -OUTER - 0.09
    a, b = DOOR["x"]
    M.tube([(a - 0.3, y + DOOR["head"] + 0.14, z), (b + 0.3, y + DOOR["head"] + 0.14, z)], 0.011, "aluminium", 6, True)
    for p, q in ((a - 0.28, a + 0.14), (b - 0.14, b + 0.28)):
        M.drape(p, q, y + 0.03, y + DOOR["head"] + 0.13, z, "textile-warm", 0.06, 0.05, True)
    with M.at(turn(0, middle(HALL["x"]), y + HALL["head"])):
        hood(M, -0.82, 0.82, 0.2, finish="white-matte")
    with M.at(turn(0, middle(HALL["x"]) - 0.1, y + HALL["sill"] - 0.8)):
        condenser(M, z=0.07, brackets=True)
    for k, x in enumerate((-8.9, -5.4, -4.8)):
        pot(M, x, y, 0.62, 0.15, 0.26, ["duct", "white-matte", "duct"][k], 12, 0.36, seed=k + 20, coarse=True)


def cut_east(M):
    """Wall between room and hall. A stub stays where the fibre passes."""
    g = LAYOUT["fibreOpening"]["stub"]
    x0, x1 = RX1, HX0
    y0, low = FLOOR, FLOOR + g["height"]
    z0, z1, zs = RZ0, RZ1, RZ1 - g["length"]
    for q, sign in ((turn(90, x1), 1), (turn(-90, x0), -1)):
        with M.at(q):
            hole = [(-z1, -zs, y0, low)] if sign > 0 else [(zs, z1, y0, low)]
            M.wall(*((-z1, -z0) if sign > 0 else (z0, z1)), y0, CUT, 0, "plaster", hole, 0.8)
            M.box(*((-zs, -z0) if sign > 0 else (z0, zs)), y0, y0 + 0.08, 0, 0.012, "white-matte", "nb")
    M.floor(x0, x1, z0, z1, CUT, "section", 9)
    M.floor(x0, x1, z0, zs, y0, "section", 9, down=True)
    M.floor(x0, x1, zs, z1, low, "section", 9, down=True)
    M.face(x0, x1, y0, low, zs, "section")
    M.face(x0, x1, low, CUT, z1, "section")
    M.wall(x0, x1, y0, CUT, z0, "section", step=9, back=True)
    with M.at(turn(-90, x0)):
        framed(M, -3.1, 14.4, 0.6, 0.8)


def cut_ceiling(M):
    """Lowered ceiling of the hall: boards on battens, with two lamps."""
    y0, y1 = CUT - 0.13, CUT - 0.08
    g = 0.012
    x0, x1, z0, z1 = HX0 + g, HX1 - g, HZ0 + g, HZ1 - g
    M.floor(x0, x1, z0, z1, y0, "ceiling", 1.2, down=True)
    M.floor(x0, x1, z0, z1, y0 + 0.012, "textile-warm", 1.2)
    for x in (x0, x1 - 0.03):
        M.box(x, x + 0.03, y0 + 0.012, y1, z0, z1, "oak", "b")
    for z in np.linspace(z0, z1 - 0.03, 9):
        M.box(x0 + 0.03, x1 - 0.03, y0 + 0.012, y1, z, z + 0.03, "oak", "blr")
    M.face(x0, x1, y0, y0 + 0.012, z1, "section")
    with M.at(turn(90, x1)):
        M.face(-z1, -z0, y0, y0 + 0.012, 0, "section")
    for z in (-1.5, -3.7):
        M.lathe([(0, y0 - 0.012), (0.05, y0 - 0.012), (0.07, y0 - 0.004), (0.075, y0)], ((HX0 + HX1) / 2, 0, z), "white", 12)


# ── The flat ───────────────────────────────────────────────────────────────────
def boards(M, x0, x1, z0, z1, step=0.3):
    """A floor of boards laid from west to east; joints and grain are a picture."""
    M.floor(x0, x1, z0, z1, FLOOR, "floor", step)


def stone(M, x0, x1, z0, z1, size=0.5, finish="!tile-grey"):
    """Floor tiles with joints."""
    M.floor(x0, x1, z0, z1, FLOOR, finish, 0.8)
    y, g = FLOOR + 0.003, 0.004
    nx, nz = max(1, round((x1 - x0) / size)), max(1, round((z1 - z0) / size))
    for x in np.linspace(x0, x1, nx + 1)[1:-1]:
        M.floor(x - g, x + g, z0, z1, y, "concrete-dark", 9)
    for z in np.linspace(z0, z1, nz + 1)[1:-1]:
        M.floor(x0, x1, z - g, z + g, y, "concrete-dark", 9)


def skirting(M, runs, side, h=0.08, w=0.012):
    """Boards along a wall. `side` is the direction in which the wall looks, in degrees from south."""
    for (ax, az), (bx, bz) in runs:
        if side == 0:
            M.box(ax, bx, FLOOR, FLOOR + h, az, az + w, "white-matte", "nb")
        elif side == 180:
            M.box(ax, bx, FLOOR, FLOOR + h, az - w, az, "white-matte", "fb")
        elif side == 90:
            M.box(ax, ax + w, FLOOR, FLOOR + h, az, bz, "white-matte", "lb")
        else:
            M.box(ax - w, ax, FLOOR, FLOOR + h, az, bz, "white-matte", "rb")


def partition(M, x0, x1, z0, z1, doors=(), top=None, step=0.8, ends="", sill=0.0):
    """A plastered wall from x0 to x1, z0 to z1, with door openings along its longer side."""
    top = top or CUT
    along = x1 - x0 > z1 - z0
    y = FLOOR
    if along:
        holes = [(a, b, y + s, y + h) for a, b, s, h in doors]
        M.wall(x0, x1, y, top, z1, "plaster", holes, step)
        M.wall(x0, x1, y, top, z0, "plaster", holes, step, back=True)
        for a, b, s, h in holes:
            for x, look in ((a, 90), (b, -90)):
                with M.at(turn(look, x)):
                    M.wall(*((-z1, -z0) if look > 0 else (z0, z1)), s, h, 0, "plaster", step=9)
            M.floor(a, b, z0, z1, h, "plaster", 9, down=True)
    else:
        with M.at(turn(90, x1)):
            M.wall(-z1, -z0, y, top, 0, "plaster", [(-b, -a, y + s, y + h) for a, b, s, h in doors], step)
        with M.at(turn(-90, x0)):
            M.wall(z0, z1, y, top, 0, "plaster", [(a, b, y + s, y + h) for a, b, s, h in doors], step)
        for a, b, s, h in doors:
            M.wall(x0, x1, y + s, y + h, a, "plaster", step=9)
            M.wall(x0, x1, y + s, y + h, b, "plaster", step=9, back=True)
            M.floor(x0, x1, a, b, y + h, "plaster", 9, down=True)
    M.floor(x0, x1, z0, z1, top, "section", 9)
    if "s" in ends:
        M.wall(x0, x1, y, top, z1, "plaster", step=step)
    if "n" in ends:
        M.wall(x0, x1, y, top, z0, "plaster", step=step, back=True)
    if "w" in ends:
        with M.at(turn(-90, x0)):
            M.wall(z0, z1, y, top, 0, "plaster", step=step)
    if "e" in ends:
        with M.at(turn(90, x1)):
            M.wall(-z1, -z0, y, top, 0, "plaster", step=step)


def door_frame(M, a, b, head, z0, z1, finish="white-matte", sill=0.0):
    """Lining and architraves of a door in a wall that runs from west to east."""
    y = FLOOR
    w, p = 0.055, 0.012
    for z, s in ((z1, 1), (z0, -1)):
        d = (z, z + p) if s > 0 else (z - p, z)
        skip = "n" if s > 0 else "f"
        for x0, x1 in ((a - w, a + 0.012), (b - 0.012, b + w)):
            M.box(x0, x1, y, y + head + w, *d, finish, skip + "b")
        M.box(a + 0.012, b - 0.012, y + head - 0.012, y + head + w, *d, finish, skip + "lr")
    for x0, x1 in ((a, a + 0.012), (b - 0.012, b)):
        M.box(x0, x1, y + sill, y + head, z0, z1, finish, "nfbt")
    M.box(a + 0.012, b - 0.012, y + head - 0.012, y + head, z0, z1, finish, "nflrt")


def door_leaf(M, w, h, finish="oak"):
    """A door leaf hinged at the origin, with two sunk fields and lever handles."""
    d = 0.038
    M.box(0, w, 0.006, h, -d / 2, d / 2, finish, "b")
    if M.level:
        return
    for s in (1, -1):
        with M.at(np.eye(4) if s > 0 else turn(180, w)):
            for a, b in ((0.12, 0.9), (1.05, h - 0.14)):
                M.ring(0.11, w - 0.11, a, b, 0.012, d / 2 - 0.0005, d / 2 + 0.006, finish)
            x = w - 0.06 if s > 0 else 0.06
            M.tube(t.rounded([(x, 1.0, d / 2), (x, 1.0, d / 2 + 0.045), (x - s * 0.11, 1.0, d / 2 + 0.045)], 0.015, 2), 0.009, "steel", 5, True)


def framed(M, x, y, w, h, finish="oak"):
    """A print in a frame."""
    M.ring(x, x + w, y, y + h, 0.018, 0, 0.022, finish, outer=True)
    M.face(x, x + w, y, y + h, 0.008, "pic:print")


def apartment(M):
    """Floors, walls, doors and fixed things of the flat on the top floor."""
    y = FLOOR
    d = LAYOUT["doors"]
    north_in = N + OUTER
    # Floors. The slab of the balcony lies a step lower than the boards of the room.
    boards(M, RX0, RX1, RZ0, RZ1)
    boards(M, HX0, HX1, HZ0, HZ1, 0.4)
    boards(M, RX0, -4.88, -5.92, -4.72, 0.6)
    boards(M, RX0, -5.0, north_in, -8.42, 0.6)
    boards(M, -7.18, -5.0, -8.42, -6.04, 0.6)
    stone(M, -4.88, HX1, north_in, -5.345)
    stone(M, -4.88, -4.2, -5.345, -4.72)
    stone(M, RX0, -7.3, -8.3, -6.04, 0.3)
    stone(M, BX0 + 0.12, BX1 - 0.12, 0, DEEP - 0.12, 0.6)
    for (a, b), p, q in ((d["room"], -4.72, RZ0), (d["bath"], -6.04, -5.92), (d["bed"], -6.04, -5.92)):
        M.floor(a, b, p, q, y, "oak-dark", 9)  # thresholds
    # Strips of section where walls have been taken away.
    M.floor(W + OUTER, -CORE - FIN, -OUTER, 0, y, "section", 9)
    g = LAYOUT["fibreOpening"]["stub"]
    M.floor(RX1, HX0, RZ0, RZ1 - g["length"], y, "section", 9)
    for a, b, p, q in ((BX0, BX1, DEEP - 0.12, DEEP), (BX0, BX0 + 0.12, 0, DEEP - 0.12), (BX1 - 0.12, BX1, 0, DEEP - 0.12)):
        M.floor(a, b, p, q, y, "section", 9)
    # Inner faces of the outer walls, and their cut edge.
    ww = WEST_WINDOW
    o = LAYOUT["openings"]
    holes = [
        (ww["z"] - ww["width"] / 2, ww["z"] + ww["width"] / 2, y + ww["sill"], y + ww["sill"] + ww["height"]),
        (*o["bathWindow"]["z"], y + o["bathWindow"]["sill"], y + o["bathWindow"]["head"]),
        (*o["bedWindow"]["z"], y + o["bedWindow"]["sill"], y + o["bedWindow"]["head"]),
    ]
    with M.at(turn(90, RX0)):
        M.wall(-RZ1, -north_in, y, CUT, 0, "plaster", [(-b, -a, c, e) for a, b, c, e in holes], 0.5)
    M.wall(RX0, HX1, y, CUT, north_in, "plaster", [(*o[k]["x"], y + o[k]["sill"], y + o[k]["head"]) for k in ("rearWindow", "kitchenWindow")], 0.9)
    M.floor(W, RX0, N, S, CUT, "section", 9)
    M.floor(RX0, -CORE, N, north_in, CUT, "section", 9)
    # The corner that stays shows how the wall was cut.
    with M.at(turn(90, RX0)):
        M.wall(0, OUTER, y, CUT, 0, "section", step=9)
    # Inner walls.
    partition(M, RX0, RX1, -4.72, RZ0, [(*d["room"], 0, 2.1)], step=0.5)
    partition(M, RX0, -4.88, -6.04, -5.92, [(*d["bath"], 0, 2.05), (*d["bed"], 0, 2.05)])
    partition(M, -7.3, -7.18, -8.42, -6.04)
    partition(M, RX0, -7.3, -8.42, -8.3)
    M.wall(-7.3, -7.18, y, CUT, -8.42, "plaster", step=9, back=True)
    partition(M, -5.0, -4.88, north_in, -6.04)
    M.wall(-5.0, -4.88, y, CUT, -5.92, "plaster", step=9)
    with M.at(turn(90, -4.88)):
        M.wall(5.92, 6.04, y, CUT, 0, "plaster", step=9)
    hall = d["hall"]
    partition(M, HX0, HX1, -5.345, HZ0, [(*hall["x"], hall["sill"], hall["head"])], step=0.6)
    M.floor(RX1, HX0, -5.345, RZ0, CUT, "section", 9)
    with M.at(turn(-90, RX1)):
        M.wall(-5.345, -4.72, y, CUT, 0, "plaster", step=0.8)
    with M.at(turn(90, HX0)):
        M.wall(-RZ0, -HZ0, y, CUT, 0, "plaster", step=0.6)
    M.wall(RX1, HX0, y, CUT, RZ0, "section", step=9)
    M.wall(RX1, HX0, y, CUT, -5.345, "plaster", step=9, back=True)
    # Party wall towards the stair, with the door of the flat.
    e = d["entrance"]
    partition(M, HX1, -CORE, north_in, RZ1 + OUTER, [(*e, 0, 2.1)], step=0.8)
    M.floor(HX1, -CORE, *e, y, "concrete", 9)
    M.wall(HX1, -CORE - FIN, y, CUT, S, "section", step=9)
    with M.at(turn(90, -CORE - 0.06, y, 0)):
        with M.at(turn(0, -e[1], 0, 0)):
            door_leaf(M, e[1] - e[0], 2.1, "oak-dark")
    with M.at(turn(-90, HX1)):
        for a, b in ((e[0] - 0.055, e[0]), (e[1], e[1] + 0.055)):
            M.box(a, b, y, y + 2.155, 0, 0.012, "white-matte", "nb")
        M.box(e[0], e[1], y + 2.1, y + 2.155, 0, 0.012, "white-matte", "nlr")
    # Door linings and leaves.
    door_frame(M, *d["room"], 2.1, -4.72, RZ0)
    door_frame(M, *d["bath"], 2.05, -6.04, -5.92)
    door_frame(M, *d["bed"], 2.05, -6.04, -5.92)
    door_frame(M, *hall["x"], hall["head"], -5.345, HZ0, sill=hall["sill"])
    with M.at(turn(96, d["room"][0] + 0.03, y, -4.71)):
        door_leaf(M, d["room"][1] - d["room"][0] - 0.03, 2.08, "oak")
    with M.at(turn(0, d["bath"][0] + 0.012, y, -5.95)):
        door_leaf(M, d["bath"][1] - d["bath"][0] - 0.024, 2.03, "white-matte")
    with M.at(turn(62, d["bed"][0] + 0.02, y, -6.02)):
        door_leaf(M, d["bed"][1] - d["bed"][0] - 0.03, 2.03, "oak")
    # The sill of the hall door: 11 cm of stone, which the fibre passes in front of.
    M.box(hall["x"][0], hall["x"][1], y, y + hall["sill"], -5.345 - 0.01, HZ0 + 0.008, "concrete", "b", 0.004)
    # Skirting.
    r0, r1 = d["room"]
    skirting(M, [((RX0, RZ0), (r0 - 0.055, 0)), ((r1 + 0.055, RZ0), (RX1, 0))], 0)
    skirting(M, [((RX0, RZ0), (RX0, RZ1)), ((RX0, -5.92), (RX0, -4.72)), ((RX0, north_in), (RX0, -8.42))], 90)
    h0, h1 = hall["x"]
    skirting(M, [((HX0, HZ0), (h0 - 0.055, 0)), ((h1 + 0.055, HZ0), (HX1, 0))], 0)
    skirting(M, [((HX0, HZ0), (HX0, -4.6))], 90)
    skirting(M, [((HX1, HZ0), (HX1, e[0] - 0.055)), ((HX1, e[1] + 0.055), (HX1, HZ1)), ((HX1, north_in), (HX1, -7.08)), ((HX1, -6.72), (HX1, -5.345))], -90)
    skirting(M, [((RX0, north_in), (-5.0, 0)), ((-4.88, north_in), (HX1, 0))], 0)
    skirting(M, [((-5.0, north_in), (-5.0, -6.04))], -90)
    skirting(M, [((-4.88, north_in), (-4.88, -6.04))], 90)
    skirting(M, [((RX0, -4.72), (r0 - 0.055, -4.72)), ((r1 + 0.055, -4.72), (RX1, -4.72)), ((HX0, -5.345), (h0 - 0.055, 0)), ((h1 + 0.055, -5.345), (HX1, -5.345))], 180)
    # Sill board and curtains of the west window.
    a, b, s, h = holes[0]
    M.box(RX0 - 0.06, RX0 + 0.05, s - 0.022, s + 0.004, a - 0.05, b + 0.05, "oak", "", 0.004)
    with M.at(turn(90, RX0)):
        M.tube([(-b - 0.34, h + 0.12, 0.07), (-a + 0.34, h + 0.12, 0.07)], 0.011, "aluminium", 8, True)
        for u in (-b - 0.2, -a + 0.2):
            M.box(u - 0.01, u + 0.01, h + 0.1, h + 0.14, 0, 0.07, "aluminium", "n")
        for u0, u1 in ((-b - 0.32, -b - 0.02), (-a + 0.02, -a + 0.32)):
            M.drape(u0, u1, s - 0.42, h + 0.11, 0.07, "textile-warm", 0.05, 0.055, True)
    stub_and_shaft(M)
    # Indoor unit of the air conditioner above the desk.
    M.box(-7.75, -6.93, 15.17, 15.46, RZ0, RZ0 + 0.2, "white", "", 0.018)
    M.box(-7.71, -6.97, 15.185, 15.2, RZ0 + 0.12, RZ0 + 0.202, "grey", "")
    M.quad((-7.72, 15.215, RZ0 + 0.2012), (-6.96, 15.215, RZ0 + 0.2012), (-6.96, 15.219, RZ0 + 0.2012), (-7.72, 15.219, RZ0 + 0.2012), "grey")
    neighbours(M)


def rooms(M):
    """The flat from afar, where only its floors, walls and the colour of the section count."""
    y = FLOOR
    M.floor(RX0, HX1, N + OUTER, 0, y, "floor", 2.2)
    for a, b, p, q in ((W, RX0, N, S), (RX0, -CORE, N, N + OUTER), (RX0, HX1, -4.72, RZ0), (-5.0, -4.88, N + OUTER, -4.72), (HX1, -CORE, N + OUTER, S)):
        M.box(a, b, y, CUT, p, q, "plaster", "bt")
        M.floor(a, b, p, q, CUT, "section", 20)
    M.box(-9.2, -5.1, y, y + 0.7, -4.5, -3.9, "oak", "b")


def stub_and_shaft(M):
    """What stays of the wall between room and hall, and the riser in its shaft."""
    o = LAYOUT["fibreOpening"]
    g = o["stub"]
    y0, y1 = FLOOR, FLOOR + g["height"]
    zs = RZ1 - g["length"]
    for q, sign in ((turn(90, HX0), 1), (turn(-90, RX1), -1)):
        with M.at(q):
            M.wall(*((-RZ1, -zs) if sign > 0 else (zs, RZ1)), y0, y1, 0, "plaster", step=0.2)
            a, b = (-RZ1, -zs) if sign > 0 else (zs, RZ1)
            M.box(a, b, y0, y0 + 0.08, 0, 0.012, "white-matte", "nb")
            # A round sleeve with a collar.
            u = -o["z"] if sign > 0 else o["z"]
            M.lathe([(0.016, 0), (0.016, 0.003), (0.008, 0.005), (0.008, 0.001)], (u, o["y"], 0), "white", 9, "z", 0.3)
            M.lathe([(0.008, 0.0014), (0, 0.0015)], (u, o["y"], 0), "graphite", 9, "z")
    M.floor(RX1, HX0, zs, RZ1, y1, "section", 9)
    M.wall(RX1, HX0, y0, y1, RZ1, "section", step=9)
    M.wall(RX1, HX0, y0, y1, zs, "section", step=9, back=True)
    # Second sleeve: the fibre leaves the hall through the wall beside the party wall.
    r = LAYOUT["riser"]
    for z, s in ((HZ0, 1), (-5.345, -1)):
        with M.at(turn(0 if s > 0 else 180, 0, 0, z)):
            M.lathe([(0.016, 0), (0.016, 0.003), (0.008, 0.005), (0.008, 0.001)], (s * r["x"], o["y"], 0), "white", 9, "z", 0.3)
            M.lathe([(0.008, 0.0014), (0, 0.0015)], (s * r["x"], o["y"], 0), "graphite", 9, "z")
    # Shaft: a box of boards beside the stair; at its foot an open niche with the conduit.
    x0, x1, z0, z1 = *r["shaft"]["x"], *r["shaft"]["z"]
    niche = FLOOR + 0.42
    M.box(x0, x1, niche, CUT, z0, z1, "white-matte", "rt")
    M.floor(x0, x1, z0, z1, CUT, "section", 9)
    M.box(x0, x0 + 0.018, FLOOR, niche, z0, z1, "white-matte", "bt")
    M.box(x0 + 0.018, x1, FLOOR, niche, z0, z0 + 0.018, "white-matte", "btlr")
    M.ring(x0, x1, niche + 0.05, niche + 0.75, 0.014, z1, z1 + 0.006, "grey", outer=True)
    M.lathe([(0.019, FLOOR), (0.019, FLOOR + 0.05), (0.013, FLOOR + 0.05), (0.013, FLOOR + 0.01), (0, FLOOR + 0.01)], (r["x"], 0, r["z"]), "duct-grey", 10)
    M.lathe([(0.013, FLOOR + 0.012), (0, FLOOR + 0.0125)], (r["x"], 0, r["z"]), "graphite", 10)
    for dx in (-0.09, -0.15):
        M.tube([(r["x"] + dx, FLOOR, r["z"] + 0.02), (r["x"] + dx, niche, r["z"] + 0.02)], 0.016, "duct-grey", 8)


def neighbours(M):
    """Kitchen, bathroom and bedroom behind the room: only their large pieces."""
    y = FLOOR
    n = N + OUTER
    # Kitchen along the north wall, refrigerator, small table.
    x0, x1 = -4.86, -2.5
    M.box(x0, x1, y + 0.08, y + 0.84, n, n + 0.58, "white-matte", "nb")
    M.box(x0, x1, y, y + 0.08, n, n + 0.53, "graphite", "nb")
    M.box(x0, x1 + 0.01, y + 0.84, y + 0.87, n, n + 0.61, "stainless", "n", 0.004)
    for k in range(1, 4):
        x = x0 + (x1 - x0) * k / 4
        M.box(x - 0.002, x + 0.002, y + 0.1, y + 0.82, n + 0.58, n + 0.581, "graphite", "nbtlr")
    M.box(-3.75, -3.2, y + 0.872, y + 0.873, n + 0.12, n + 0.5, "graphite", "b")
    M.tube(t.rounded([(-3.47, y + 0.87, n + 0.09), (-3.47, y + 1.12, n + 0.09), (-3.47, y + 1.12, n + 0.27), (-3.47, y + 1.05, n + 0.27)], 0.06, 2), 0.011, "steel", 5)
    M.box(-4.7, -4.1, y + 0.872, y + 0.885, n + 0.1, n + 0.5, "black", "b")
    M.box(-4.86, -4.4, y + 1.45, y + 2.15, n, n + 0.33, "white-matte", "n")
    M.box(-2.42, -1.74, y + 0.02, y + 1.72, n + 0.02, n + 0.66, "white", "n", 0.015)
    M.box(-2.425, -1.735, y + 1.15, y + 1.158, n + 0.2, n + 0.661, "grey", "n")
    M.slab(-3.9, -2.9, -9.5, -8.8, y + 0.71, y + 0.735, 0.04, "oak")
    for x in (-3.84, -2.96):
        for z in (-9.44, -8.86):
            M.tube([(x, y, z), (x, y + 0.71, z)], 0.016, "oak", 6)
    # Bed with blanket and pillows, wardrobe.
    M.box(-8.6, -7.0, y + 0.1, y + 0.32, n + 0.04, n + 2.04, "oak", "nb", 0.01)
    M.box(-8.6, -7.0, y, y + 0.85, n + 0.0, n + 0.04, "oak", "nb")
    M.box(-8.57, -7.03, y + 0.32, y + 0.52, n + 0.05, n + 0.85, "white-matte", "nbf", 0.04)
    M.box(-8.6, -7.0, y + 0.3, y + 0.55, n + 0.65, n + 2.05, "textile-warm", "b", 0.035)
    for x in (-8.45, -7.72):
        M.box(x, x + 0.62, y + 0.5, y + 0.63, n + 0.12, n + 0.52, "white", "b", 0.05)
    M.box(-6.94, -6.5, y, y + 0.45, n + 0.05, n + 0.45, "oak", "nb", 0.004)
    M.box(-5.6, -5.02, y, y + 2.2, -10.9, -9.1, "white-matte", "rb")
    for z in (-10.3, -9.7):
        M.box(-5.6015, -5.6, y + 0.06, y + 2.16, z - 0.002, z + 0.002, "graphite", "rbt")
    # Bathroom: basin and tub.
    M.box(-9.28, -7.35, y, y + 0.55, -8.28, -7.58, "white", "nb", 0.03)
    M.box(-9.2, -7.43, y + 0.551, y + 0.552, -8.2, -7.66, "grey", "b")
    M.box(-7.85, -7.32, y + 0.62, y + 0.82, -7.2, -6.75, "white", "r", 0.03)


# ── Furniture ──────────────────────────────────────────────────────────────────
def leg(M, p, q, r0, r1, finish="oak", sides=6):
    M.tube([p, q], r0, finish, sides, True, r1)


def desk(M):
    d = LAYOUT["furniture"]["desk"]
    (cx, y, cz), (w, h, b) = d["at"], d["size"]
    x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz - b / 2, cz + b / 2
    top = y + h
    M.slab(x0, x1, z0, z1, top - 0.026, top, 0.008, "oak", 0.003, 2)
    s, i = 0.046, 0.03
    # Square legs that taper on the inside, joined to the rails; tenons show in the top.
    for sx, x in ((1, x0 + i), (-1, x1 - i)):
        for sz, z in ((1, z0 + i), (-1, z1 - i)):
            a = [(x, z), (x + sx * s, z), (x + sx * s, z + sz * s), (x, z + sz * s)]
            k = 0.03
            c = [(x, z), (x + sx * k, z), (x + sx * k, z + sz * k), (x, z + sz * k)]
            v = [(*q[:1], y, q[1]) for q in c] + [(q[0], top - 0.12, q[1]) for q in a] + [(q[0], top - 0.026, q[1]) for q in a]
            faces = [(j + m, (j + 1) % 4 + m, (j + 1) % 4 + 4 + m, j + 4 + m) for m in (0, 4) for j in range(4)]
            faces = faces if sx * sz < 0 else [q[::-1] for q in faces]
            M.add(v, faces, "oak")
            M.box(*sorted((x + sx * 0.012, x + sx * 0.034)), top - 0.001, top + 0.0003, *sorted((z + sz * 0.018, z + sz * 0.028)), "oak-dark", "bnflr")
    r = 0.085
    for z in (z0 + i + 0.012, z1 - i - 0.034):
        M.box(x0 + i + s, x1 - i - s, top - 0.026 - r, top - 0.026, z, z + 0.022, "oak", "t")
    for x in (x0 + i + 0.012, x1 - i - 0.034):
        M.box(x, x + 0.022, top - 0.026 - r, top - 0.026, z0 + i + s, z1 - i - s, "oak", "t")
    # One drawer in the front rail.
    zf = z1 - i - 0.012
    M.box(cx - 0.31, cx + 0.31, top - 0.028 - r + 0.008, top - 0.034, zf - 0.002, zf + 0.004, "oak-dark", "n")
    M.box(cx - 0.307, cx + 0.307, top - 0.028 - r + 0.011, top - 0.037, zf, zf + 0.012, "oak", "n", 0.002)
    M.lathe([(0.006, 0), (0.006, 0.012), (0.013, 0.02), (0.012, 0.026), (0, 0.028)], (cx, top - 0.07, zf + 0.012), "graphite", 12, "z")


def table(M):
    d = LAYOUT["furniture"]["table"]
    (cx, y, cz), (w, h, b) = d["at"], d["size"]
    top = y + h
    M.slab(cx - w / 2, cx + w / 2, cz - b / 2, cz + b / 2, top - 0.024, top, 0.06, "oak", 0.004, 6)
    for sx in (-1, 1):
        for sz in (-1, 1):
            a = np.array([cx + sx * (w / 2 - 0.1), top - 0.024, cz + sz * (b / 2 - 0.09)])
            leg(M, (a[0] + sx * 0.04, y + 0.006, a[2] + sz * 0.03), tuple(a), 0.0125, 0.02, sides=8)
    for sz in (-1, 1):
        z = cz + sz * (b / 2 - 0.09)
        M.box(cx - w / 2 + 0.11, cx + w / 2 - 0.11, top - 0.084, top - 0.024, z - 0.01, z + 0.01, "oak", "tlr")
    for sx in (-1, 1):
        x = cx + sx * (w / 2 - 0.1)
        M.box(x - 0.01, x + 0.01, top - 0.084, top - 0.024, cz - b / 2 + 0.1, cz + b / 2 - 0.1, "oak", "tnf")


def chair(M, x, z, deg, cushion="textile"):
    """A plain wooden chair; somebody who sits on it looks north before it is turned."""
    with M.at(turn(deg, x, FLOOR, z)):
        for s in (-1, 1):
            leg(M, (s * 0.2, 0, -0.195), (s * 0.18, 0.44, -0.165), 0.012, 0.017)
            # Back leg and post in one bent piece.
            M.tube([(s * 0.195, 0, 0.225), (s * 0.18, 0.43, 0.17), (s * 0.18, 0.5, 0.17), (s * 0.188, 0.66, 0.195), (s * 0.195, 0.8, 0.232)], 0.015, "oak", 6, True, 0.012)
            M.tube([(s * 0.18, 0.4, -0.165), (s * 0.18, 0.4, 0.17)], 0.0115, "oak", 4)
        M.tube([(-0.18, 0.4, -0.165), (0.18, 0.4, -0.165)], 0.0115, "oak", 4)
        M.tube([(-0.18, 0.4, 0.17), (0.18, 0.4, 0.17)], 0.0115, "oak", 4)
        M.slab(-0.22, 0.22, -0.215, 0.2, 0.42, 0.438, 0.05, "oak", 0.003, 3)
        M.slab(-0.205, 0.205, -0.2, 0.185, 0.438, 0.468, 0.05, cushion, 0.014, 3)
        # The back: a thin board bent around the shoulders.
        n, v = 7, []
        for k in range(n + 1):
            u = k / n * 2 - 1
            xx, zz = u * 0.215, 0.262 - 0.058 * u * u
            lift = 0.012 * (1 - u * u)
            for dz in (0, 0.014):
                for yy in (0.655 - lift, 0.8 + lift):
                    v.append((xx, yy, zz + dz + (yy - 0.72) * 0.22))
        faces = []
        for k in range(n):
            a, b = 4 * k, 4 * k + 4
            faces += [(a + 1, b + 1, b, a), (a + 2, b + 2, b + 3, a + 3), (a + 3, b + 3, b + 1, a + 1), (a, b, b + 2, a + 2)]
        faces += [(0, 2, 3, 1), (4 * n + 1, 4 * n + 3, 4 * n + 2, 4 * n)]
        M.add(v, faces, "oak")


def sideboard(M):
    """Seen from behind once the south wall is gone, so its back is finished as well."""
    d = LAYOUT["furniture"]["sideboard"]
    (cx, y, cz), (w, h, b) = d["at"], d["size"]
    x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz - b / 2, cz + b / 2 - d["gap"]
    top = y + h
    foot = y + 0.13
    M.slab(x0, x1, z0, z1, top - 0.022, top, 0.006, "oak", 0.003, 2)
    for x in (x0, x1 - 0.02):
        M.box(x, x + 0.02, foot, top - 0.022, z0 + 0.004, z1 - 0.002, "oak", "t")
    M.box(x0 + 0.02, x1 - 0.02, foot, foot + 0.02, z0 + 0.004, z1 - 0.002, "oak", "lr")
    # Back panel in a rebate, with a slot for cables.
    M.wall(x0 + 0.02, x1 - 0.02, foot + 0.02, top - 0.022, z1 - 0.012, "oak", [(cx - 0.2, cx + 0.2, top - 0.1, top - 0.06)], 0.2)
    M.box(cx - 0.28, cx + 0.28, top - 0.15, top - 0.024, z1 - 0.03, z1 - 0.025, "graphite", "lrbtn")
    # Front: two sliding doors and a column of drawers, towards the room.
    with M.at(turn(180, 0, 0, z0 + 0.004)):
        a, c = -x1 + 0.02, -x0 - 0.02
        e = a + (c - a) * 0.36
        M.wall(a, c, foot + 0.02, top - 0.022, -0.012, "oak-dark", step=9)
        hh = (top - 0.022 - foot - 0.02) / 3
        for k in range(3):
            q = foot + 0.02 + k * hh
            M.box(a + 0.002, e - 0.002, q + 0.002, q + hh - 0.002, -0.012, 0.0, "oak", "n", 0.0015)
            M.box(a + 0.16, e - 0.16, q + hh - 0.03, q + hh - 0.018, 0.0, 0.008, "graphite", "n")
        m = (e + c) / 2
        M.box(m - 0.02, c - 0.002, foot + 0.022, top - 0.024, -0.012, -0.008, "white-matte", "n")
        M.box(e + 0.002, m + 0.02, foot + 0.022, top - 0.024, -0.008, 0.0, "white-matte", "n", 0.0015)
        for x in (e + 0.05, c - 0.05):
            M.lathe([(0.016, -0.002), (0.016, 0.0015), (0.013, 0.001), (0, 0.0005)], (x, (foot + top) / 2, 0.0), "graphite", 12, "z")
    for x, sx in ((x0 + 0.09, -1), (x1 - 0.09, 1)):
        for z in (z0 + 0.06, z1 - 0.05):
            leg(M, (x + sx * 0.02, y, z), (x, foot, z), 0.01, 0.016)


BOOKS = ["!tile-clay", "textile", "white-matte", "grey", "oak-dark", "leaf-dark", "graphite", "kerb", "textile-warm", "marking-red", "concrete-dark", "!tile-sand", "white"]


def books(M, x0, x1, y, z, deep, tall, lean=True):
    """Books side by side from x0 to x1; backs towards +z. Heights, widths and tones vary."""
    x, last = x0, 0
    while x < x1 - 0.02:
        w = rng.choice([0.014, 0.019, 0.024, 0.03, 0.04])
        h = tall * rng.uniform(0.66, 1)
        d = deep * rng.uniform(0.72, 0.98)
        if x + w > x1:
            break
        finish = BOOKS[rng.integers(len(BOOKS))]
        # Sides that the neighbours hide are left out.
        end = x + w > x1 - 0.06
        M.box(x, x + w - 0.0012, y, y + h, z, z + d, finish, "bn" + ("" if h > last + 0.01 else "l") + ("" if end else "r"))
        if w > 0.028:
            M.face(x + 0.002, x + w - 0.0032, y + h * 0.7, y + h * 0.82, z + d + 0.002, "white-matte" if finish != "white-matte" else "graphite")
        x, last = x + w, h
    if lean and x1 - x > 0.06:
        h, w = tall * 0.85, 0.018
        a = np.radians(14)
        with M.at(np.array([[np.cos(a), np.sin(a), 0, x + 0.004], [-np.sin(a), np.cos(a), 0, y + 0.0045], [0, 0, 1, z], [0, 0, 0, 1.0]]) @ np.diag([-1.0, 1, 1, 1])):
            M.box(-w, 0, 0, h, 0, deep * 0.8, "!tile-sand", "n")


def bookshelf(M):
    d = LAYOUT["furniture"]["bookshelf"]
    (cx, y, cz), (w, h, b) = d["at"], d["size"]
    with M.at(turn(90, cx - b / 2, y, cz)):
        a, c, s = -w / 2, w / 2, 0.02
        M.box(a, a + s, 0, h, 0.012, b, "oak", "b", 0.0015)
        M.box(c - s, c, 0, h, 0.012, b, "oak", "b", 0.0015)
        M.box(a, c, 0, h, 0.004, 0.012, "white-matte", "b")
        levels = [0.06, 0.42, 0.76, 1.1, 1.44, h - s]
        for q in levels:
            M.box(a + s, c - s, q, q + s, 0.012, b - 0.004, "oak", "lr")
        M.box(a + s, c - s, 0, 0.06, b - 0.04, b - 0.03, "oak", "lrbt")
        z = 0.02
        books(M, a + s + 0.01, c - s - 0.22, 0.06 + s, z, 0.25, 0.31)
        M.box(c - 0.27, c - s - 0.02, 0.06 + s, 0.06 + s + 0.22, z, z + 0.25, "textile-warm", "nb", 0.006)
        books(M, a + s + 0.005, a + 0.46, 0.42 + s, z, 0.22, 0.28)
        books(M, a + 0.56, c - s - 0.02, 0.42 + s, z, 0.2, 0.25, False)
        books(M, a + s + 0.18, c - s - 0.01, 0.76 + s, z, 0.2, 0.27)
        M.lathe([(0.045, 0.78), (0.062, 0.83), (0.058, 0.9), (0.03, 0.95), (0.034, 0.97), (0.026, 0.965), (0, 0.95)], (a + 0.1, 0, z + 0.12), "white", 12)
        books(M, a + s + 0.005, a + 0.36, 1.1 + s, z, 0.2, 0.26)
        # A short pile lying down.
        for k, (ww, dd, finish) in enumerate(((0.24, 0.18, "textile"), (0.22, 0.17, "white-matte"), (0.2, 0.15, "oak-dark"))):
            M.box(c - 0.32, c - 0.32 + ww, 1.12 + k * 0.026, 1.145 + k * 0.026, z + 0.02, z + 0.02 + dd, finish, "b")
        books(M, a + 0.42, c - s - 0.01, 1.44 + s, z, 0.19, 0.24)
        pot(M, a + 0.18, 1.46, z + 0.13, 0.06, 0.09, "white-matte", 12, 0.17, 0.35, coarse=True)
        # On top: two boxes.
        M.box(a + 0.05, a + 0.4, h, h + 0.16, 0.03, 0.27, "white-matte", "b", 0.004)
        M.box(a + 0.44, a + 0.8, h, h + 0.13, 0.03, 0.27, "textile", "b", 0.004)


def armchair(M, x, z, deg):
    """A low chair with a wooden frame and two cushions, turned towards the window."""
    with M.at(turn(deg, x, FLOOR, z)):
        for s in (-1, 1):
            leg(M, (s * 0.325, 0, -0.33), (s * 0.315, 0.52, -0.29), 0.013, 0.018)
            leg(M, (s * 0.325, 0, 0.33), (s * 0.315, 0.5, 0.22), 0.013, 0.018)
            M.slab(s * 0.315 - 0.032, s * 0.315 + 0.032, -0.34, 0.3, 0.52, 0.542, 0.02, "oak", 0.004, 3)
            M.box(s * 0.315 - 0.011, s * 0.315 + 0.011, 0.25, 0.3, -0.29, 0.24, "oak")
        for zz, yy in ((-0.28, 0.275), (0.2, 0.235)):
            M.box(-0.305, 0.305, yy - 0.025, yy + 0.025, zz - 0.011, zz + 0.011, "oak", "lr")
        with M.at(tilt(5, 0, 0.3, -0.04)):
            M.box(-0.285, 0.285, 0, 0.12, -0.31, 0.27, "textile-warm", "", 0.032)
        with M.at(tilt(-72 + 90 - 0, 0, 0.4, 0.22) @ np.diag([1.0, 1, 1, 1])):
            M.box(-0.285, 0.285, 0, 0.5, -0.03, 0.09, "textile-warm", "", 0.032)
            for s in (-1, 1):
                M.box(s * 0.24 - 0.011, s * 0.24 + 0.011, -0.1, 0.46, 0.095, 0.115, "oak")
            M.box(-0.285, 0.285, 0.4, 0.45, 0.09, 0.108, "oak")


def floor_lamp(M, x, z):
    y = FLOOR
    M.lathe([(0.135, y), (0.135, y + 0.012), (0.12, y + 0.018), (0.016, y + 0.022), (0, y + 0.022)], (x, 0, z), "graphite", 18)
    M.tube([(x, y + 0.02, z), (x, y + 1.38, z)], 0.0085, "graphite", 8)
    M.lathe([(0.19, y + 1.28), (0.15, y + 1.54), (0.147, y + 1.54), (0.187, y + 1.28), (0.19, y + 1.28)], (x, 0, z), "white-matte", 20)
    M.lathe([(0.0, y + 1.375), (0.022, y + 1.38), (0.03, y + 1.43), (0.018, y + 1.47), (0, y + 1.475)], (x, 0, z), "white", 12)


def rug(M):
    """Woven rug with a border and short fringes."""
    r = LAYOUT["furniture"]["rug"]
    (cx, y, cz), (w, h, b) = r["at"], r["size"]
    with M.at(turn(r["turn"], cx, y, cz)):
        x0, x1, z0, z1 = -w / 2, w / 2, -b / 2, b / 2
        M.box(x0, x1, 0.0005, h, z0, z1, "textile-warm", "bt")
        q = 0.09
        inner = (x0 + q, x1 - q, z0 + q, z1 - q)
        M.floor(x0, x1, z0, z1, h, "textile-warm", 0.45, holes=[inner])
        M.floor(*inner, h, "kerb", 0.3)
        for k in (1, 2):
            e = inner[0] + 0.05 * k
            M.floor(e, e + 0.012, inner[2], inner[3], h + 0.002, "textile-warm", 1)
            e = inner[1] - 0.05 * k
            M.floor(e - 0.012, e, inner[2], inner[3], h + 0.002, "textile-warm", 1)
        for z in np.arange(z0 + 0.012, z1, 0.045):
            for x, s in ((x0, -1), (x1, 1)):
                a, b = sorted((x, x + s * 0.035))
                M.floor(a, b, z - 0.005, z + 0.005, 0.004, "white-matte", 1)


def cup(M, x, y, z, finish="white", deg=30):
    M.lathe([(0.03, 0), (0.039, 0.01), (0.041, 0.085), (0.038, 0.085), (0.036, 0.015), (0, 0.012)], (x, y, z), finish, 14)
    M.lathe([(0.0375, 0.07), (0, 0.0702)], (x, y, z), "oak-dark", 14)
    a = np.linspace(-1.35, 1.35, 6)
    with M.at(turn(deg, x, y, z)):
        M.tube([(0.037 + 0.027 * np.cos(q), 0.046 + 0.026 * np.sin(q), 0) for q in a], 0.0045, finish, 4)


def notebook(M, x, y, z, deg, w=0.148, b=0.21, finish="!tile-clay", pen=True):
    with M.at(turn(deg, x, y, z)):
        M.box(-w / 2, w / 2, 0, 0.0016, -b / 2, b / 2, finish, "b")
        M.box(-w / 2 + 0.003, w / 2 - 0.003, 0.0016, 0.0112, -b / 2 + 0.003, b / 2 - 0.003, "white", "bt")
        M.box(-w / 2, w / 2, 0.0112, 0.0128, -b / 2, b / 2, finish, "")
        M.box(-w / 2 - 0.0004, -w / 2 + 0.003, 0.0, 0.0128, -b / 2, b / 2, finish, "b")
        if pen:
            M.tube([(0.02, 0.0168, 0.08), (0.045, 0.0168, -0.055)], 0.004, "graphite", 6, True)


def coat(M, x, y, z):
    """A jacket on a hook: a narrow, soft shape that widens towards the hem."""
    rows = [(0, 0.05, 0.03), (-0.05, 0.15, 0.055), (-0.14, 0.19, 0.07), (-0.4, 0.2, 0.075), (-0.66, 0.225, 0.07), (-0.7, 0.225, 0.06)]
    n = 12
    v, nn = [], []
    for dy, w, d in rows:
        for k in range(n + 1):
            a = np.pi * k / n
            fold = 1 + 0.07 * np.cos(a * 7)
            v.append((x - w * np.cos(a), y + dy, z + d * np.sin(a) * fold))
            nn.append((-np.cos(a) / w, 0.1 / w, np.sin(a) / d))
    nn = np.array(nn)
    nn /= np.linalg.norm(nn, axis=1)[:, None]
    faces = [((j + 1) * (n + 1) + k, (j + 1) * (n + 1) + k + 1, j * (n + 1) + k + 1, j * (n + 1) + k) for j in range(len(rows) - 1) for k in range(n)]
    M.add(v, faces, "graphite" if x > -3.6 else "textile", nn)


def furniture(M):
    F = LAYOUT["furniture"]
    y = FLOOR
    desk(M)
    table(M)
    sideboard(M)
    bookshelf(M)
    for c in F["chairs"]:
        chair(M, c["at"][0], c["at"][2], c["turn"])
    armchair(M, F["armchair"]["at"][0], F["armchair"]["at"][2], F["armchair"]["turn"])
    floor_lamp(M, F["lamp"]["at"][0], F["lamp"]["at"][2])
    rug(M)
    p = F["plant"]["at"]
    plant(M, p[0], p[2])
    # On the table, on the desk, on the sideboard.
    ty = y + F["table"]["size"][1]
    cup(M, -6.96, ty, -2.1, "white", 200)
    notebook(M, -7.17, ty, -2.1, 14)
    dy = y + F["desk"]["size"][1]
    notebook(M, -7.72, dy, -4.03, -8, finish="graphite", pen=False)
    M.lathe([(0.032, 0), (0.034, 0.095), (0.031, 0.095), (0.029, 0.01), (0, 0.01)], (-7.76, dy, -4.42), "grey", 12)
    for k, (dx, dz, finish) in enumerate(((0.016, 0.004, "oak"), (-0.012, 0.012, "graphite"), (0.002, -0.016, "!tile-clay"))):
        M.tube([(-7.76 + dx * 0.3, dy + 0.012, -4.42 + dz * 0.3), (-7.76 + dx * 1.7, dy + 0.165 - k * 0.01, -4.42 + dz * 1.7)], 0.0036, finish, 6, True)
    sy = y + F["sideboard"]["size"][1]
    M.lathe([(0.035, 0), (0.06, 0.04), (0.062, 0.09), (0.028, 0.16), (0.022, 0.19), (0.027, 0.2), (0.022, 0.199), (0.018, 0.18), (0, 0.17)], (-5.86, sy, -0.5), "white", 16)
    for k in range(5):
        a = k * 1.3
        M.tube([(-5.86, sy + 0.15, -0.5), (-5.86 + 0.02 * np.cos(a), sy + 0.28, -0.5 + 0.02 * np.sin(a)), (-5.86 + 0.07 * np.cos(a), sy + 0.4 + 0.02 * k, -0.5 + 0.07 * np.sin(a))], 0.0014, "leaf-dark", 3)
        for q in (0.55, 0.8, 1.0):
            c = np.array([-5.86 + 0.07 * np.cos(a) * q, sy + 0.15 + (0.25 + 0.02 * k) * q, -0.5 + 0.07 * np.sin(a) * q])
            e = np.array([np.cos(a + q * 9), 0.5, np.sin(a + q * 9)]) * 0.032
            leaf(M, c, c + e, 0.011, "leaf", 0.002)
    # North wall of the room: a shelf with a few things, a print, a clock.
    shelf = F["shelf"]
    with M.at(turn(0, shelf["at"][0], shelf["at"][1], RZ0)):
        w, _, b = shelf["size"]
        M.box(-w / 2, w / 2, 0, 0.022, 0, b, "oak", "n", 0.0015)
        for x in (-w / 2 + 0.12, w / 2 - 0.12):
            M.box(x - 0.008, x + 0.008, -0.1, 0, 0, 0.006, "graphite", "n")
            M.box(x - 0.008, x + 0.008, -0.006, 0, 0, b * 0.85, "graphite", "nt")
        books(M, -w / 2 + 0.03, -w / 2 + 0.3, 0.022, 0.01, 0.15, 0.22)
        pot(M, w / 2 - 0.14, 0.022, 0.09, 0.055, 0.09, "white-matte", 10, 0.15, 0.3, coarse=True)
        M.box(0.0, 0.16, 0.022, 0.23, 0.03, 0.045, "oak", "", 0.002)
        M.wall(0.012, 0.148, 0.034, 0.218, 0.0455, "textile", step=9)
        framed(M, -0.27, 0.42, 0.54, 0.4)
    # Hall: hooks with two jackets, shoe cabinet, mat.
    h = F["hooks"]
    with M.at(turn(0, h["at"][0], h["at"][1], HZ0)):
        w = h["size"][0]
        M.box(-w / 2, w / 2, -0.04, 0.04, 0, 0.018, "oak", "n", 0.002)
        for k in range(5):
            x = -w / 2 + w * (k + 0.5) / 5
            M.tube(t.rounded([(x, -0.005, 0.018), (x, -0.012, 0.06), (x, 0.028, 0.066)], 0.015, 3), 0.005, "graphite", 6, True)
        coat(M, -w / 2 + w * 0.3, -0.01, 0.012)
        coat(M, -w / 2 + w * 0.9, -0.01, 0.012)
    c = F["shoes"]
    (cx, _, cz), (w, hh, b) = c["at"], c["size"]
    M.box(cx - w / 2, cx + w / 2, y + 0.06, y + hh, cz - b / 2, cz + b / 2, "white-matte", "b", 0.004)
    M.box(cx - w / 2 + 0.03, cx + w / 2, y, y + 0.06, cz - b / 2 + 0.03, cz + b / 2 - 0.03, "graphite", "bt")
    for k in range(1, 3):
        z = cz - b / 2 + b * k / 3
        M.box(cx - w / 2 - 0.0008, cx - w / 2, y + 0.07, y + hh - 0.01, z - 0.002, z + 0.002, "graphite", "rbt")
    M.lathe([(0.1, 0), (0.13, 0.035), (0.135, 0.05), (0.125, 0.05), (0.09, 0.012), (0, 0.01)], (cx, y + hh, cz + 0.2), "oak", 14)
    m = F["mat"]
    (cx, _, cz), (w, hh, b) = m["at"], m["size"]
    M.box(cx - w / 2, cx + w / 2, y, y + hh, cz - b / 2, cz + b / 2, "graphite", "b")


def plant(M, x, z):
    """A rubber plant in a glazed pot beside the balcony door."""
    y = FLOOR
    M.lathe([(0.0, 0.0), (0.2, 0.0), (0.2, 0.018), (0, 0.018)], (x, y, z), "oak-dark", 16)
    M.lathe([(0.115, 0.018), (0.165, 0.27), (0.172, 0.32), (0.155, 0.32), (0.15, 0.285), (0, 0.285)], (x, y, z), "white-matte", 18)
    M.lathe([(0.15, 0.288), (0, 0.29)], (x, y, z), "soil-deep", 16)
    r = np.random.default_rng(11)
    for s in range(3):
        a0 = s * 2.1 + 0.4
        foot = np.array([x + 0.04 * np.cos(a0), y + 0.28, z + 0.04 * np.sin(a0)])
        head = foot + [0.12 * np.cos(a0), 0.85 + 0.17 * s, 0.12 * np.sin(a0)]
        M.tube([foot, (foot + head) / 2 + [0.02, 0, 0.015], head], 0.011, "bark", 6, False, 0.006)
        for k in range(9):
            q = 0.25 + 0.75 * k / 8
            c = foot + (head - foot) * q
            a = a0 + k * 2.4
            out = np.array([np.cos(a), 0, np.sin(a)])
            length = r.uniform(0.17, 0.25)
            rise = 0.75 * q + r.uniform(-0.3, 0.1)
            d = out * np.cos(rise) + np.array([0, np.sin(rise), 0])
            side = np.cross(d, [0, 1, 0])
            side /= np.linalg.norm(side)
            up = np.cross(side, d)
            v, nn = [], []
            for along, width, sag in ((0.0, 0.015, 0), (0.35, 0.3, 0.005), (0.65, 0.34, -0.005), (0.9, 0.16, -0.035), (1.02, 0.01, -0.055)):
                p = c + d * length * along + np.array([0, sag, 0])
                v += [p - side * length * width + up * 0.012, p, p + side * length * width + up * 0.012]
                nn += [up + side * 0.35, up, up - side * 0.35]
            faces = [(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3) for i in range(4) for j in range(2)]
            M.add(v, faces, "leaf-dark" if k % 4 else "leaf", np.array([q / np.linalg.norm(q) for q in nn]), True)


# ── Assembly ───────────────────────────────────────────────────────────────────
def shell(M):
    street_side(M)
    with M.at(EAST):
        side_wall(M, False)
    with M.at(WEST):
        side_wall(M, True)
    with M.at(NORTH):
        rear(M)
    roof(M)
    if M.level < 2:
        # The south end of the west wall stays when the front is taken away.
        M.face(W, W + OUTER, FLOOR, CUT, 0, "tile-ivory")


def everything():
    """All parts: name, level, what draws it, and what it stands on if it belongs to the kit."""
    out = [("shell", k, shell, None) for k in range(3)]
    out += [("apartment", 0, apartment, None), ("apartment", 2, rooms, None)]
    out += [("furniture", 0, furniture, None)]
    out += [(name, 0, draw, None) for name, draw in (("cut-roof", cut_roof), ("cut-south", cut_south), ("cut-east", cut_east), ("cut-ceiling", cut_ceiling))]
    out += [(name, k, draw, on) for name, (draw, on) in KIT.items() for k in ((0,) if name in ONE else (0, 2))]
    return out


def measure(M, around, distance, samples):
    """Light that reaches the points of a model, 0 to 1, between the things `around` it."""
    for o in bpy.context.scene.objects:
        o.hide_render = o not in around
    ob, keys = M.probe()
    t.shade([ob], distance, 1.0, samples)
    layer = ob.data.color_attributes["shade"]
    c = np.empty(len(layer.data) * 4, np.float32)
    layer.data.foreach_get("color", c)
    c = c.reshape(-1, 4)[:, 0]
    # Points that belong together share their light, which keeps surfaces whole.
    _, index = np.unique(np.array(keys), axis=0, return_inverse=True)
    index = index.ravel()
    mean = np.bincount(index, c) / np.bincount(index)
    bpy.data.objects.remove(ob)
    return mean[index]


def main():
    draft = "--draft" in sys.argv
    f.reset()
    models = {}
    for name, level, draw, on in everything():
        M = Model(name, level)
        draw(M)
        models[name, level] = (M, on)
    LAYOUT["places"] = {k: PLACES[k] for k in KIT if PLACES[k]}
    path = t.LAYOUT / "home.json"
    path.write_text(json.dumps(LAYOUT, indent="\t") + "\n")
    subprocess.run([f.ROOT / "node_modules/.bin/prettier", "--write", path], check=True, stdout=subprocess.DEVNULL)

    used = {n.lstrip("!").partition("@")[0] for M, _ in models.values() for n in M.finish}
    atlas = Atlas([k for k in t.FINISHES if k in used])
    materials = {"tiles": tile_material(), "boards": board_material(), "glass": glass_material()}
    # What casts shade: every part without its panes, the kit at all its places.
    solid, standing = {}, []
    for (name, level), (M, on) in models.items():
        if level:
            continue
        solid[name] = ob = M.build("-solid", glass=False)
        for x, y, z, deg in LAYOUT["places"].get(name, ()):
            copy = bpy.data.objects.new(f"{name}-copy", ob.data)
            bpy.context.scene.collection.objects.link(copy)
            copy.location = (x, -z, y)
            copy.rotation_euler = (0, 0, np.radians(deg))
            standing.append(copy)
    around = {k: surroundings(k).build() for k in ("floor", "wall", "storey") if surroundings(k).v}
    opening = [solid[k] for k in ("cut-roof", "cut-south", "cut-east", "cut-ceiling")]
    stays = [solid["shell"], solid["apartment"], solid["furniture"], *standing]

    out, samples = [], 6 if draft else 64
    for (name, level), (M, on) in models.items():
        # A simpler level casts its own shade; inside the finer one its points would be buried.
        own = M.build("-own", glass=False) if level else solid[name]
        if on:
            scene, distance, strength = [own, *([around[on]] if on in around else [])], 1.0, 0.6
        elif name == "shell":
            scene, distance, strength = [own, *(o for o in stays if o is not solid[name])] + opening, 1.0, 0.5
        elif name.startswith("cut-"):
            scene, distance, strength = stays + opening, 0.9, 0.55
        else:
            scene, distance, strength = [own, *(o for o in stays if o is not solid[name])], 0.6, 0.55
        light = 1 - strength * (1 - measure(M, scene, distance, samples))
        # Coarse steps: between the points they are blended, and they pack better.
        light = np.round(light * 20) / 20
        out.append(M.dress(M.build(("", "-mid", "-low")[level]), atlas, materials, light))
    t.export("home", out)

    def count(level):
        total = 0
        for name, on in {(n, o) for (n, _), (_, o) in models.items()}:
            k = max((q for q in range(level + 1) if (name, q) in models))
            total += sum(len(q) - 2 for q in models[name, k][0].f) * (len(LAYOUT["places"].get(name, ())) if on else 1)
        return total

    places = sum(map(len, LAYOUT["places"].values()))
    print(f"Triangles with everything on show: {count(0)} full, {count(1)} middle, {count(2)} low; {places} places")


if __name__ == "__main__":
    main()
