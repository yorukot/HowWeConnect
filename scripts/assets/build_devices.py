"""Models the devices of the flat: computer, monitor, keyboard, mouse, laptop, phone, router,
optical terminal, their plugs, cables and sockets.

Generic products at true size; sources and simplifications are in
research/residential-connectivity/modelling-devices.md. Every device is described in its own
frame in millimetres (x to the right, y to the back, z up, the front towards −y) and lands at
its place from src/lib/travel/layout/home.json. Cables follow layout/cables.json.

Meshes are written directly, with analytic corner normals: a small number of triangles then
carries soft edges, and openings are real openings.

Writes .work/assets/devices.glb; `node scripts/assets/optimize.mjs devices` compresses it.
Run:  .venv/bin/python scripts/assets/build_devices.py [--fast]
"""

import sys

import bpy
import numpy as np
import shapely

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import forge as f  # noqa: E402
import travel as t  # noqa: E402

FAST = "--fast" in sys.argv
HOME = t.layout["home"]
LABEL_FONT = f.FONTS / "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"


# ── Frames ─────────────────────────────────────────────────────────────────────
def T(x=0.0, y=0.0, z=0.0):
    m = np.eye(4)
    m[:3, 3] = x, y, z
    return m


def turn(degrees, axis="z"):
    a = np.radians(degrees)
    c, s = np.cos(a), np.sin(a)
    i, j = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axis]
    m = np.eye(4)
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m


def face(side, x=0.0, y=0.0, z=0.0):
    """A frame on one side of a device, as seen by somebody who looks at it: u right, v up, n out."""
    u, v, n = {
        "top": ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
        "front": ((1, 0, 0), (0, 0, 1), (0, -1, 0)),
        "rear": ((-1, 0, 0), (0, 0, 1), (0, 1, 0)),
        "right": ((0, 1, 0), (0, 0, 1), (1, 0, 0)),
        "left": ((0, -1, 0), (0, 0, 1), (-1, 0, 0)),
        "under": ((1, 0, 0), (0, -1, 0), (0, 0, -1)),
    }[side]
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = u, v, n, (x, y, z)
    return m


def device(name):
    d = HOME["devices"][name]
    return T(*t.place(*d["at"])) @ turn(d["turn"]) @ np.diag([0.001, 0.001, 0.001, 1])


def world(*at):
    """A frame in millimetres at a point given in layout coordinates."""
    return T(*t.place(*at)) @ np.diag([0.001, 0.001, 0.001, 1])


def layout_point(m, *p):
    """Where a point of a frame lies in layout coordinates."""
    x, y, z = (m @ np.array([*p, 1.0]))[:3]
    return np.array([x, z, -y])


# ── Outlines ───────────────────────────────────────────────────────────────────
def R(x0, y0, x1, y1, r=0.0, q=2):
    """Rectangle with rounded corners, counter-clockwise, `q` segments per corner."""
    r = min(r, (x1 - x0) / 2, (y1 - y0) / 2)
    if r <= 0:
        return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)
    out = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in range(q + 1):
            a = np.radians(a0 + 90 * k / q)
            p = (cx + r * np.cos(a), cy + r * np.sin(a))
            if not out or np.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 1e-6:
                out.append(p)
    if np.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) < 1e-6:
        out.pop()
    return np.array(out)


def disc(x, y, r, n=16, phase=0.0):
    a = np.radians(phase) + 2 * np.pi * np.arange(n) / n
    return np.column_stack([x + r * np.cos(a), y + r * np.sin(a)])


def move(ring, u, v, rot=0.0):
    a = np.radians(rot)
    c, s = np.cos(a), np.sin(a)
    return np.asarray(ring) @ np.array([[c, s], [-s, c]]) + (u, v)


def inset(ring, d):
    """Moves every side inwards by d; corners stay corners, so rings match vertex by vertex."""
    if abs(d) < 1e-12:
        return ring
    e = np.roll(ring, -1, 0) - ring
    e /= np.linalg.norm(e, axis=1)[:, None]
    n = np.column_stack([-e[:, 1], e[:, 0]])
    m = np.roll(n, 1, 0)
    return ring + d * (n + m) / (1 + np.sum(n * m, axis=1))[:, None]


def hexagons(region, pitch, across):
    """Centres of a honeycomb of openings that lie fully inside a region."""
    inner = shapely.Polygon(region).buffer(-across / 2)
    x0, y0, x1, y1 = inner.bounds
    out = []
    rows = int((y1 - y0) / (pitch * 0.866)) + 1
    start = (y0 + y1) / 2 - (rows - 1) * pitch * 0.433
    for j in range(rows):
        y = start + j * pitch * 0.866
        half = int((x1 - x0) / pitch) + 1
        for i in range(-half, half + 1):
            x = (x0 + x1) / 2 + (i + (j % 2) / 2) * pitch
            if inner.covers(shapely.Point(x, y)):
                out.append(disc(x, y, across / np.sqrt(3), 6, 30))
    return out


def triangulate(outer, holes=()):
    """Triangles of a polygon with holes, without new points."""
    pts = np.vstack([np.asarray(r, float) for r in (outer, *holes)])
    index = {(round(x, 5), round(y, 5)): i for i, (x, y) in enumerate(pts)}
    made = shapely.constrained_delaunay_triangles(shapely.Polygon(outer, holes)).geoms
    tris = np.array([[index[(round(x, 5), round(y, 5))] for x, y in g.exterior.coords[:3]] for g in made])
    a, b, c = (pts[tris[:, i]] for i in range(3))
    flip = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) < 0
    tris[flip] = tris[flip][:, ::-1]
    return pts, tris


def soft(z0, z1, r, seg=3, r0=0.0):
    """Profile of a wall from z0 to z1 whose upper edge (and lower, with r0) is rounded."""
    out = []
    if r0:
        out += [(r0 * (1 - np.sin(a)), z0 + r0 * (1 - np.cos(a))) for a in np.linspace(0, np.pi / 2, seg + 1)]
    else:
        out.append((0, z0))
    out += [(r * (1 - np.cos(a)), z1 - r + r * np.sin(a)) for a in np.linspace(0, np.pi / 2, seg + 1)]
    return out


# ── Meshes ─────────────────────────────────────────────────────────────────────
class Part:
    """One mesh of the package: pieces in any frame, each with a finish from the palette."""

    def __init__(self, name, low=False):
        self.name, self.low = name, low
        self.v, self.f, self.n, self.k, self.g = [], [], [], [], []
        self.uv = None
        self.rings, self.pieces = [], []  # vertices that share one shade: rings of tubes, small pieces
        self.small = 0.016
        self.sides = 1

    def add(self, m, verts, faces, key, angle=50, flat=()):
        """Corner normals average the faces of a vertex that meet at less than `angle`, weighted by area.
        `flat` is the range of faces of one flat side, whose shade becomes an even gradient."""
        v = np.asarray(verts, float) @ m[:3, :3].T + m[:3, 3]
        keys = key if isinstance(key, list) else [key] * len(faces)
        quad = np.array([(*q, q[2]) if len(q) == 3 else tuple(q) for q in faces])
        a, b, c, d = (v[quad[:, i]] for i in range(4))
        n = np.cross(c - a, d - b)
        size = np.linalg.norm(n, axis=1)
        good = size > 1e-16
        n[good] /= size[good][:, None]
        around = [[] for _ in range(len(v))]
        for i, q in enumerate(faces):
            if good[i]:
                for j in q:
                    around[j].append(i)
        limit = np.cos(np.radians(angle))
        normal = {}
        for j, fs in enumerate(around):
            if fs:
                nf = n[fs]
                mix = ((nf @ nf.T > limit) * size[fs]) @ nf
                mix /= np.maximum(np.linalg.norm(mix, axis=1), 1e-30)[:, None]
                for i, w in zip(fs, mix):
                    normal[(i, j)] = w
        base = sum(len(x) for x in self.v)
        self.v.append(v)
        if np.linalg.norm(np.ptp(v, axis=0)) < self.small:
            self.pieces.append(np.arange(base, base + len(v)))
        for i, q in enumerate(faces):
            if good[i]:
                self.f.append([base + j for j in q])
                self.n.extend(normal[(i, j)] for j in q)
                self.k.append(keys[i])
                self.g.append(self.sides if flat and flat[0] <= i < flat[1] else 0)
        self.sides += 1

    def skin(self, m, rings, key, cap0=False, cap1=True, angle=50, closed=True, skip=None):
        """Walls between rings with the same number of points, counter-clockwise from outside."""
        n = len(rings[0])
        verts = np.vstack(rings)
        faces, keys = [], []
        for i in range(len(rings) - 1):
            k = key[i] if isinstance(key, (list, tuple)) else key
            for j in range(n if closed else n - 1):
                if skip and skip(i, j):
                    continue
                faces.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
                keys.append(k)
        last = key[-1] if isinstance(key, (list, tuple)) else key
        first = key[0] if isinstance(key, (list, tuple)) else key
        for on, at, flip, k in ((cap0, 0, True, first), (cap1, len(rings) - 1, False, last)):
            if on:
                ids = [at * n + j for j in range(n)]
                # A strip from both sides gives better triangles than a fan.
                lo, hi = 0, n - 1
                while hi - lo > 1:
                    quad = [ids[lo], ids[lo + 1], ids[hi]] if hi - lo == 2 else [ids[lo], ids[lo + 1], ids[hi - 1], ids[hi]]
                    faces.append(tuple(quad[::-1] if flip else quad))
                    keys.append(k)
                    lo, hi = lo + 1, hi - 1
        self.add(m, verts, faces, keys, angle)

    def loft(self, m, ring, profile, key, holes=(), cap0=False, cap1=True, skip=None, angle=50, top=None):
        """
        Raises an outline along a profile of (inset, height) and closes it with a flat face.
        holes  (outline, depth, finish of the wall, finish of the floor or None for open)
        skip   (segment of the profile, x and y of the outward normal) → leave this wall out
        """
        ring = np.asarray(ring, float)
        n = len(ring)
        flat = [inset(ring, d) for d, _ in profile]
        verts = [np.column_stack([p, np.full(n, z)]) for p, (_, z) in zip(flat, profile)]
        e = np.roll(ring, -1, 0) - ring
        e /= np.linalg.norm(e, axis=1)[:, None]
        faces, keys = [], []
        for i in range(len(profile) - 1):
            for j in range(n):
                if skip and skip(i, e[j, 1], -e[j, 0]):
                    continue
                k = (j + 1) % n
                faces.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
                keys.append(key if isinstance(key, str) else key[i])
        z = profile[-1][1]
        count = n * len(profile)
        flat_side = ()
        if cap1:
            rings = [h[0] for h in holes]
            pts, tris = triangulate(flat[-1], rings)
            shift = (len(profile) - 1) * n
            extra = np.column_stack([pts[n:], np.full(len(pts) - n, z)])
            verts.append(extra)
            flat_side = (len(faces), len(faces) + len(tris)) if len(tris) > 1 else ()
            faces += [tuple(shift + i if i < n else count + i - n for i in tri) for tri in tris]
            keys += [top or (key if isinstance(key, str) else key[0])] * len(tris)
            count += len(extra)
            at = n
            for outline, depth, wall, floor in holes:
                c = len(outline)
                if depth:
                    verts.append(np.column_stack([outline, np.full(c, z - depth)]))
                    up = [shift + i if i < n else n * len(profile) + i - n for i in range(at, at + c)]
                    for j in range(c):
                        k = (j + 1) % c
                        faces.append((up[j], up[k], count + k, count + j))
                        keys.append(wall)
                    if floor:
                        _, ft = triangulate(outline)
                        faces += [tuple(count + i for i in tri) for tri in ft]
                        keys += [floor] * len(ft)
                    count += c
                at += c
        if cap0:
            _, tris = triangulate(flat[0])
            faces += [tuple(tri[::-1]) for tri in tris]
            keys += [top or (key if isinstance(key, str) else key[0])] * len(tris)
        self.add(m, np.vstack(verts), faces, keys, angle, flat_side)

    def plate(self, m, ring, z, key, holes=(), angle=50):
        self.loft(m, ring, [(0, z)], key, holes, angle=angle)

    def pocket(self, m, ring, z, depth, wall, floor):
        """Only the inside of an opening."""
        n = len(ring)
        verts = np.vstack([np.column_stack([ring, np.full(n, h)]) for h in (z, z - depth)])
        faces = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)]
        keys = [wall] * n
        if floor:
            _, tris = triangulate(ring)
            faces += [tuple(n + i for i in tri) for tri in tris]
            keys += [floor] * len(tris)
        self.add(m, verts, faces, keys)

    def box(self, m, x0, y0, z0, x1, y1, z1, key, c=0.0, under=False):
        profile = [(0, z0), (0, z1 - c), (c, z1)] if c else [(0, z0), (0, z1)]
        self.loft(m, R(x0, y0, x1, y1, c, 1), profile, key, cap0=under)

    def lathe(self, m, profile, key, n=16, cap0=False, cap1=True, angle=40):
        self.skin(m, [np.column_stack([disc(0, 0, max(r, 1e-3), n), np.full(n, z)]) for r, z in profile], key, cap0, cap1, angle)

    def tube(self, m, points, radius, key, sides=8, cap0=True, cap1=True, flat=1.0):
        p = np.asarray(points, float)
        d = np.gradient(p, axis=0) if len(p) > 2 else np.repeat([p[1] - p[0]], 2, 0)
        seg = np.diff(p, axis=0)
        seg /= np.linalg.norm(seg, axis=1)[:, None]
        d = np.vstack([seg[:1], (seg[:-1] + seg[1:]), seg[-1:]])
        d /= np.linalg.norm(d, axis=1)[:, None]
        up = np.array([0, 0, 1.0]) if abs(d[0][2]) < 0.9 else np.array([1.0, 0, 0])
        n = np.cross(up, d[0])
        radius = np.broadcast_to(radius, len(p))
        rings = []
        for q, dq, r in zip(p, d, radius):
            n = n - dq * (n @ dq)
            n /= np.linalg.norm(n)
            b = np.cross(dq, n)
            a = 2 * np.pi * (np.arange(sides) + 0.5) / sides
            rings.append(q + r * (np.cos(a)[:, None] * n + flat * np.sin(a)[:, None] * b))
        base = sum(len(x) for x in self.v)
        self.skin(m, rings, key, cap0, cap1, 70)
        self.rings += [np.arange(base + i * sides, base + (i + 1) * sides) for i in range(len(rings))]

    def text(self, m, words, size, key, z=0.25, align="CENTER"):
        """Port names as a maker prints them, a little proud of the surface."""
        if self.low:
            return
        curve = bpy.data.curves.new("text", "FONT")
        curve.body, curve.size, curve.align_x, curve.align_y = words, size, align, "CENTER"
        curve.font = bpy.data.fonts.get("Inter Regular") or bpy.data.fonts.load(str(LABEL_FONT))
        curve.resolution_u = 1
        curve.offset = size * 0.012
        ob = bpy.data.objects.new("text", curve)
        bpy.context.scene.collection.objects.link(ob)
        me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        me.calc_loop_triangles()
        v = np.array([(q.co.x, q.co.y, z) for q in me.vertices])
        tris = np.array([tuple(q.vertices) for q in me.loop_triangles])
        a, b, c = (v[tris[:, i]] for i in range(3))
        flip = np.cross(b - a, c - a)[:, 2] < 0
        tris[flip] = tris[flip][:, ::-1]
        self.add(m, v, [tuple(q) for q in tris], key)
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(curve)

    def triangles(self):
        return sum(len(q) - 2 for q in self.f)

    def build(self, colours=None, material=None):
        name = self.name + ("-low" if self.low else "")
        me = bpy.data.meshes.new(name)
        v = np.vstack(self.v)
        me.from_pydata([tuple(q) for q in v], [], self.f)
        layer = me.uv_layers.new(name="UVMap")
        if self.uv is not None:
            loops = np.empty(len(me.loops), int)
            me.loops.foreach_get("vertex_index", loops)
            layer.data.foreach_set("uv", self.uv(v)[loops].ravel())
        elif material is None:
            uv = [colours.uv(k) for k in self.k]
            layer.data.foreach_set("uv", [x for k, q in zip(uv, self.f) for _ in q for x in k])
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.normals_split_custom_set([tuple(q) for q in self.n])
        me.materials.append(material or colours.material)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


class Panel:
    """A flat side of an enclosure that collects its openings before it is drawn."""

    def __init__(self, part, m, ring, key, depth=1.0):
        self.p, self.m, self.ring, self.key, self.depth, self.holes = part, m, ring, key, depth, []

    def at(self, u, v, rot=0.0):
        return self.m @ T(u, v, 0) @ turn(rot)

    def cut(self, ring, u=0.0, v=0.0, rot=0.0, depth=None, wall=None, floor=None):
        self.holes.append((move(ring, u, v, rot), self.depth if depth is None else depth, wall or self.key, floor))

    def draw(self):
        # Walls of small openings are shaded as if they were round, which halves their points.
        self.p.plate(self.m, self.ring, 0, self.key, self.holes, 65)


# ── Connectors ─────────────────────────────────────────────────────────────────
# Frame of every connector: n = 0 is the face of the enclosure, n points out of it.
# For the modular connectors b is zero at the latch side of the plug and grows towards the
# contacts. Sizes: 47 CFR 68 (as of 1990s), Figures 68.500(c) and (d), and a Cat 6 plug drawing.
OPENING = np.array([(-2.03, -4.3), (2.03, -4.3), (2.03, -2.9), (3.15, -2.9), (3.15, -1.6), (3.15, 0), (5.96, 0), (5.96, 6.83), (-5.96, 6.83), (-5.96, 0), (-3.15, 0), (-3.15, -1.6), (-3.15, -2.9), (-2.03, -2.9)])
SEATED = 8.7  # how deep the plug stands in the jack when the latch has caught
AXIS = 4.0  # height of the cable's axis above the latch side
INSIDE = 5.7  # where the line of the signal begins, behind the face: at the contacts
PAIRS = ["textile-warm", "duct", "leaf", "glass", "cable-grey", "connector-green", "tile-clay", "oak-dark"]


def jack(panel, u, v, rot, lamps=None, width=16.0, housing="stainless", plugged=False, lit=(True, True)):
    p, m = panel.p, panel.at(u, v, rot)
    body = R(-width / 2, -5.6, width / 2, 8.6, 0.5, 1)
    if p.low:
        p.plate(m, R(-width / 2, -5.6, width / 2, 8.6), 0.3, housing)
        p.plate(m, R(-5.96, -3, 5.96, 6.83), 0.5, "black")
    else:
        panel.cut(inset(body, 0.4), u, v, rot, depth=0)
        p.loft(m, body, [(0, -0.4), (0, 0.15), (0.25, 0.4)], housing, [(OPENING, 1.2, housing, None)])
        inner = inset(OPENING, -0.01)
        p.pocket(m, inner, -0.8, 12, "black", "black")
        # The tongue that carries the contacts, and the eight contacts themselves.
        for i in range(8):
            a = (i - 3.5) * 1.02
            if plugged:
                path = [(-0.9, 6.82), (-4.6, 6.75), (-8, 6.6)]
            else:
                path = [(-0.9, 6.75), (-2.2, 6.55), (-9.4, 2.9)]
            w = 0.2
            verts = [(a + s * w, b + o, n) for n, b in path for s, o in ((-1, 0), (1, 0))]
            faces = [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(len(path) - 1)]
            p.add(m, verts, faces, "gold", 80)
        for s in (-1, 1) if width == 16 else ():
            # Shield springs, left and right of the opening.
            p.box(m @ T(s * 5.9, 3.4, -1.2), -0.25, -1.1, -4, 0.25, 1.1, -0.2, "stainless", 0.15)
    if lamps is not None:
        for s, on in zip((-1, 1), lit):
            lamps.box(m, s * 5.9 - 1.35, -4.9, 0.3, s * 5.9 + 1.35, -3.2, 0.62, "lamp-green" if on else "fiber-yellow")


def plug(p, clear, m, boot="cable-grey", fine=False):
    """RJ45 plug, seated in a jack. Opaque pieces go to `p`, the polycarbonate body to `clear`.
    `fine` is for the one that the camera meets from a hand's breadth."""
    g = m @ T(0, 0, -SEATED)  # n counts from the front of the plug
    # In `side`, u runs against n, v = b and the normal is +a, so profiles are drawn as (n, b).
    side = g @ np.array([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1.0]])
    low = p.low

    def slab(q, outline, half, key, c=0.0, at=0.0):
        ring = np.array([(-s, b) for s, b in outline], float)
        if shapely.LinearRing(ring).is_ccw is False:
            ring = ring[::-1]
        prof = [(c, -half), (0, -half + c), (0, half - c), (c, half)] if c else [(0, -half), (0, half)]
        q.loft(side @ T(0, 0, at), ring, prof, key, cap0=True, angle=40)
        for k in range(2 if q is clear and c else 0):
            # Edges of clear plastic gather light: they are drawn more than once.
            o = 0.03 * (k + 1)
            edge = [(c - o, -half - o), (-o, -half + c - o), (-o, half - c + o), (c - o, half + o)]
            q.loft(side @ T(0, 0, at), ring, edge, key, cap1=False, angle=40, skip=lambda i, nx, ny: i == 1)

    def oval(n, w, h, r, b=AXIS):
        ring = R(-w, -h, w, h, r, 4 if fine else 2)
        return np.column_stack([ring[:, 0], ring[:, 1] + b, np.full(len(ring), n)])

    if low:
        p.box(g @ T(0, 4, 0), -5.8, -3.9, 8, 5.8, 3.9, 20.5, "cable-grey")
        p.box(g @ T(0, 4, 0), -6.3, -3.9, 20.5, 6.3, 3.9, 27, boot)
        p.lathe(g @ T(0, AXIS, 0), [(4.6, 27), (3.4, 40)], boot, 5, cap1=False)
        return

    slab(clear, [(0, 0.1), (21.46, 0.1), (21.46, 7.9), (14.2, 7.9), (13.5, 6.7), (0.35, 6.7), (0, 6.3)], 5.84, "white", 0.45 if fine else 0)
    if not fine:
        # Latch, as far as it stands out of the jack.
        slab(clear, [(7.6, -2.8), (9.0, -3.05), (15.8, -4.95), (15.8, -4.0), (9.0, -2.05), (7.6, -1.7)], 1.62, "white")
    if fine:
        for i in range(7):
            # Combs between the contacts.
            a = (i - 3) * 1.02
            clear.box(g, a - 0.2, 6.6, 0.8, a + 0.2, 7.15, 6.2, "white")
        # Latch: wide at the root, shoulders that catch behind the edge of the jack, narrow lever.
        slab(clear, [(-0.9, -1.1), (2.0, -1.25), (6.9, -2.75), (6.9, -1.35), (2.2, -0.15), (1.2, 0.3), (-0.9, 0.9)], 3.05, "white", 0.2)
        slab(clear, [(6.6, -2.6), (9.0, -3.05), (15.8, -4.95), (15.8, -4.0), (9.0, -2.05), (6.6, -1.5)], 1.62, "white", 0.25)

    blade = np.array([(1.3, 6.0), (4.9, 6.0), (4.9, 7.0), (4.6, 7.25), (1.7, 7.25), (1.3, 6.9)])
    for i, key in enumerate(PAIRS):
        a = (i - 3.5) * 1.02
        if fine:
            p.loft(side @ T(0, 0, a), (blade * [-1, 1])[::-1], [(0, -0.17), (0, 0.17)], "gold", cap0=True)
            p.box(g, a - 0.17, 3.2, 2.0, a + 0.17, 6.0, 2.5, "gold")
            p.box(g, a - 0.17, 3.2, 3.7, a + 0.17, 6.0, 4.2, "gold")
        spread = (i - 3.5) * 0.62
        lift = 3.4 + (0.55 if i % 2 else -0.55)
        start = [(a, 3.4, 1.4), (a, 3.4, 8.6)] if fine else [(a, 3.4, 7.5)]
        p.tube(g, [*start, (a * 0.96, 3.4 + (lift - 3.4) * 0.5, 11), (spread, lift + 0.35, 15.5)], 0.47, key, 6 if fine else 4, cap1=False)
    # End of the jacket, pressed flat by the strain relief, then the boot with its ribs.
    p.skin(g, [oval(13.6, 4.0, 2.2, 2.1, 4.2), oval(13.9, 4.2, 2.4, 2.3, 4.2), oval(17.5, 4.2, 2.4, 2.3, 4.2), oval(21.6, 3.2, 2.7, 2.6)], boot, cap0=True, cap1=False)
    rings = [oval(20.5, 6.1, 3.8, 0.8), oval(20.75, 6.4, 4.1, 1.1), oval(25.6, 6.4, 4.1, 1.4), oval(27.2, 5.6, 3.9, 2.0)]
    n, count, step = 27.2, *((5, 2.3) if fine else (3, 3.8))
    for k in range(count):
        # Ribs: full height, then a groove, each a little smaller than the one before.
        w, h = 5.2 - 0.148 * step * k, 3.95 - 0.0435 * step * k
        for dn, less in ((0.15, 0.75), (0.95, 0.75), (1.1, 0.0), (step - 0.1, 0.0)):
            rings.append(oval(n + dn, w - less, h - less, min(h, w) - less - 0.2 * (count - k) / count))
        n += step
    rings += [oval(n + 0.2, 3.4, 3.4, 3.35), oval(n + 0.9, 3.1, 3.1, 3.05)]
    p.skin(g, rings, boot, cap0=True, cap1=True, angle=42 if fine else 95)
    for s in (-1, 1):
        # Guards on both sides of the lever, so that it does not catch when the cable is pulled.
        slab(p, [(19.6, 0.4), (26.2, 0.4), (26.0, -0.6), (21.4, -4.9), (19.6, -4.9)], 0.6, boot, 0.2, s * 2.75)


def usb_a(panel, u, v, rot):
    shell = R(-6.9, -3.05, 6.9, 3.05, 0.4, 1)
    m, p = panel.at(u, v, rot), panel.p
    if p.low:
        return p.plate(m, R(-6.9, -3.05, 6.9, 3.05), 0.4, "black")
    panel.cut(shell, u, v, rot, depth=0)
    p.loft(m, shell, [(0, -0.3), (0, 0.3)], "stainless", [(inset(shell, 0.4), 8, "graphite", "black")])
    p.box(m, -5.6, -0.1, -7.5, 5.6, 1.75, -0.6, "grey")


def usb_c(panel, u, v, rot):
    ring = R(-4.6, -1.7, 4.6, 1.7, 1.7, 3)
    m, p = panel.at(u, v, rot), panel.p
    if p.low:
        return p.plate(m, R(-4.6, -1.7, 4.6, 1.7), 0.4, "black")
    panel.cut(ring, u, v, rot, depth=0)
    p.loft(m, ring, [(0, -0.2), (0, 0.15)], "stainless", [(inset(ring, 0.35), 4, "graphite", "black")])
    p.box(m, -3.3, -0.35, -4, 3.3, 0.35, -0.7, "graphite")


def display_port(panel, u, v, rot, kind):
    if kind == "hdmi":
        ring = np.array([(-5.4, -2.75), (5.4, -2.75), (7.5, -0.9), (7.5, 2.75), (-7.5, 2.75), (-7.5, -0.9)])
    else:
        ring = np.array([(-6.3, -2.6), (8.3, -2.6), (8.3, 2.6), (-8.3, 2.6), (-8.3, -0.6)])
    m, p = panel.at(u, v, rot), panel.p
    if p.low:
        return p.plate(m, ring, 0.4, "black")
    panel.cut(ring, u, v, rot, depth=0)
    p.loft(m, ring, [(0, -0.3), (0, 0.3)], "stainless", [(inset(ring, 0.4), 6, "black", "black")])
    p.box(m, -5.2, -0.4, -6, 5.2, 0.7, -0.8, "graphite")


def round_jack(panel, u, v, collar, r=3.6, hole=1.8, pin=False):
    m, p = panel.at(u, v), panel.p
    n = 10
    if p.low:
        return p.plate(m, disc(0, 0, r, 6), 0.4, collar)
    panel.cut(disc(0, 0, r, n), u, v, depth=0)
    p.loft(m, disc(0, 0, r, n), [(0, -0.3), (0, 0.35), (0.25, 0.6)], collar, [(disc(0, 0, hole, n), 7, "black", "black")])
    if pin:
        p.lathe(m, [(0.55, -7), (0.55, -0.4)], "stainless", 8)


def screw(p, m, r=3.0, thumb=False):
    if p.low:
        return
    if thumb:
        ring = np.array([(q * (1 if i % 2 else 0.93)) for i, q in enumerate(disc(0, 0, r, 12))])
        p.loft(m, ring, [(0, 0), (0, 3.6), (0.5, 4.2)], "steel", [(R(-r * 0.6, -0.45, r * 0.6, 0.45), 0.9, "graphite", "graphite")], angle=20)
    else:
        cross = np.array([(x, y) for x, y in ((-0.35, -1.3), (0.35, -1.3), (0.35, -0.35), (1.3, -0.35), (1.3, 0.35), (0.35, 0.35), (0.35, 1.3), (-0.35, 1.3), (-0.35, 0.35), (-1.3, 0.35), (-1.3, -0.35), (-0.35, -0.35))]) * r / 3 * 1.3
        p.loft(m, disc(0, 0, r, 12), [(0, 0), (0.05, 0.5), (0.5, 1.05)], "steel", [(cross, 0, "graphite", None)])
        p.plate(m, inset(cross, -0.05), 0.5, "graphite")


def relief(p, m, n0, n1, r0, r1, key, ribs=2):
    """Strain relief: a sleeve with grooves that narrows to the cable."""
    if p.low:
        return
    prof, step = [(r0, n0)], (n1 - n0) / ribs
    for k in range(ribs):
        a, b = r0 + (r1 - r0) * k / ribs, n0 + k * step
        prof += [(a, b + 0.55 * step), (a * 0.82, b + 0.62 * step), (a * 0.82, b + 0.92 * step), (a - (r0 - r1) / ribs, b + step)]
    p.lathe(m, [*prof, (r1, n1)], key, 8, angle=95)


# ── Devices ────────────────────────────────────────────────────────────────────
PC = {"w": 100.0, "d": 308.0, "h": 275.0, "rear": 151.5}
PC_JACK = (-36.5, 154.0, -90.0)  # u, v, turn on the rear: latch towards the side panel
PC_POWER = (26.0, 76.0)
PC_HDMI = (-35.5, 228.0, -90.0)


def computer(p, lamps):
    M = device("computer")
    low = p.low
    hx, back, front, h = PC["w"] / 2, PC["d"] / 2, -PC["d"] / 2 + 12, PC["h"]
    q = 1 if low else 3
    shell, side, dark = "grey", "cable-grey", "graphite"
    for x in (-35, 35):
        for y in (-122, 124):
            p.lathe(M @ T(x, y, 0), [(7.5, 0), (8, 0.6), (7, 6.5)], "black", 6 if low else 14, cap1=False)
    # Folded sheet: up over the top, down the far side, under the bottom, with two short lips.
    out = R(-hx, 6, hx, h, 3, q)
    path = np.vstack([[(hx - 1.4, h - 6), (hx, h - 6)], out[out[:, 1] > 200], out[(out[:, 1] < 100) & (out[:, 0] < 0)], out[(out[:, 1] < 100) & (out[:, 0] > 0)], [(hx, 12), (hx - 1.4, 12)]])
    rings = [np.column_stack([path[:, 0], np.full(len(path), y), path[:, 1]]) for y in (back, 60, -40, front)]
    p.skin(M, rings, shell, cap1=False, closed=False, angle=40)
    inner = inset(out, 1.4)
    p.plate(M @ face("rear", 0, back, 0), out, 0, shell, [(inner, back - PC["rear"], shell, None)])

    # Side panel, south: a separate sheet with a vent field.
    S = M @ face("right", hx, 0, 0)
    vents = []
    for row in range(3):
        for col in range(14):
            y = 29 + col * 7.1 + (3.5 if row % 2 else 0)
            vents.append((R(y - 1.6, 127 + row * 26, y + 1.6, 149 + row * 26, 1.2, 1), 1.0, side, None))
    if low:
        vents = [(R(26, 126, 126, 204, 2, 1), 0.6, "graphite", "graphite")]
    p.loft(S, R(front + 0.9, 12.8, back, h - 6.8, 1.2, 1), [(0, -1.4), (0, -0.35), (0.35, 0)], side, vents)
    p.plate(S @ T(0, 0, -1.4), R(front, 11.9, back - 0.2, h - 5.9), 0, "black")

    # Front bezel.
    B = M @ face("front", 0, 0, 0)
    ring = R(-hx, 6, hx, h, 4, q)
    p.loft(B, inset(ring, 1.2), [(0, -front - 0.4), (0, -front + 1.2)], "black", cap1=False)
    holes = []
    if not low:
        holes = [(R(-36, 40 + i * 9, 36, 43.4 + i * 9), 3, dark, "black") for i in range(12)]
    p.loft(B, ring, [(x, z - front) for x, z in soft(0.8, 12, 2.5, 1 if low else 3)], dark, holes)
    if not low:
        F = B @ T(0, 0, 12 - front)
        for x, y, a, b in ((-22, 222, 13, 5.5), (0, 222, 13, 5.5), (20, 222, 9, 3.4)):
            p.loft(F, R(x - a / 2 - 0.5, y - b / 2 - 0.5, x + a / 2 + 0.5, y + b / 2 + 0.5, 1, 2), [(0, 0), (0, 0.2)], "stainless")
            p.plate(F, R(x - a / 2, y - b / 2, x + a / 2, y + b / 2, 0.6, 2), 0.45, "black")
        p.loft(F, disc(0, 249, 7, 14), [(0, 0), (0, 0.6), (0.4, 1)], "aluminium")

    # Rear: steel chassis with the supply below and the connectors of the main board beside a vent.
    N = M @ face("rear", 0, PC["rear"], 0)
    chassis = Panel(p, N, inset(out, 1.39), "steel")
    io = R(-45.5, 107, -1.05, 265.75, 1.5, 1 if low else 2)
    chassis.cut(io, depth=1.2)
    region = R(7, 141, 45, 262, 4)
    if low:
        chassis.cut(region, depth=0.6, wall="graphite", floor="graphite")
    else:
        for c in hexagons(region, 5.6, 4.7):
            chassis.cut(c, depth=0)
        p.plate(N, R(0.5, 136, 48.4, 268), -3.5, "black")
        # A blank cover for a card, with its slots, and a slot for a lock.
        p.loft(N, R(7, 106, 45, 135, 1, 1), [(0, 0), (0, 0.5), (0.3, 0.8)], "stainless", [(R(11, 111 + i * 5.2, 38, 113.4 + i * 5.2, 1.2, 2), 0.7, "black", "black") for i in range(4)])
        chassis.cut(R(12, 266.4, 19, 269.4, 1.4, 2), depth=3, floor="black")
    for u, v in ((-41, 269.2), (-41, 102.6)):
        screw(p, N @ T(u, v, 0), 2.8)
    for u, v in ((3.0, 268), (42, 268), (3.0, 103)):
        screw(p, N @ T(u, v, 0), 2.6)
    chassis.draw()

    # Power supply, a plate of its own.
    supply = Panel(p, N @ T(0, 0, 0.9), R(-46, 10, 46, 99, 1.5, 1), "graphite", 0.9)
    if not low:
        for c in hexagons(disc(-17, 55, 25, 40), 5.6, 4.7):
            supply.cut(c, depth=0)
        p.plate(N, R(-45, 28, 9.5, 82), 0.1, "black")
        for u, v in ((-41, 14.5), (41, 14.5), (41, 94.5), (-41, 94.5)):
            screw(p, N @ T(u, v, 0.9), 2.8)
        supply.cut(R(16, 38, 36, 51, 1), depth=2, wall="black", floor="black")
        rocker = N @ T(26, 44.5, 0.9)
        p.skin(rocker, [np.array([(-8, -5.5, -1.5), (8, -5.5, -1.5), (8, 5.5, -1.5), (-8, 5.5, -1.5)]), np.array([(-8, -5.5, 0.4), (8, -5.5, 0.4), (8, 5.5, 2.6), (-8, 5.5, 2.6)])], "black")
        p.plate(rocker, R(-0.4, 1.6, 0.4, 4.0), 2.6, "white")
        # Rating plate, left blank.
        p.loft(N @ T(0, 0, 0.9), R(-30, 13, 12, 24, 0.6, 1), [(0, 0), (0, 0.2)], "white-matte")
    inlet = np.array([(-12.2, -8), (12.2, -8), (12.2, 3), (7.4, 8), (-7.4, 8), (-12.2, 3)])
    supply.cut(inlet, *PC_POWER, depth=9, wall="black", floor="black")
    if not low:
        p.loft(N @ T(*PC_POWER, 0.9), R(-14, -10, 14, 10, 1.2, 1), [(0, 0), (0, 0.7), (0.4, 1.1)], "black", [(inlet, 1.2, "black", None)])
    supply.draw()

    # Shield with the connectors of the board, which stands upright: everything is turned by 90°.
    shield = Panel(p, N @ T(0, 0, -0.5), io, "stainless", 0.6)
    u, v, rot = PC_JACK
    jack(shield, u, v, rot, lamps, plugged=True)
    display_port(shield, -35.5, 251, -90, "dp")
    display_port(shield, *PC_HDMI, "hdmi")
    for z in (204, 181):
        usb_a(shield, -38, z, -90)
        usb_a(shield, -28, z, -90)
    usb_c(shield, -38, 132, -90)
    for x, collar in ((-37.5, "lamp-green"), (-24, "tile-clay"), (-10.5, "graphite")):
        round_jack(shield, x, 117, collar)
    if not low:
        ribs = (141.5, 168.5, 192.5, 216.5, 239.5)
        for z in ribs:
            # Pressed lines that stiffen the sheet.
            p.loft(shield.m, R(-14.5, z - 0.5, -3.5, z + 0.5, 0.5, 2), [(0, 0), (0.3, 0.35)], "stainless")
        for c in hexagons(R(-18.5, 142, -3.5, 261, 2), 5.4, 3.8):
            if min(abs(c[:, 1].mean() - z) for z in ribs) > 2.8:
                shield.cut(c, depth=0)
        p.plate(N, R(-20.5, 139, -2, 264), -1.4, "black")
    shield.draw()


def pc_jack():
    return device("computer") @ face("rear", 0, PC["rear"], 0) @ T(PC_JACK[0], PC_JACK[1], -0.5) @ turn(PC_JACK[2])


ROUTER = {"w": 230.0, "d": 135.0, "h": 40.0}
LAN = {1: 2.0, 2: -12.0, 3: -26.0, 4: -40.0}
WAN, ROUTER_DC, ROUTER_V = 32.0, -66.0, 19.0


def slots(x0, x1, y0, y1, pitch, width, lean=0.0):
    n = int((x1 - x0) / pitch)
    s = (x1 - x0 - n * pitch) / 2
    out = []
    for i in range(n + 1):
        ring = R(-width / 2, y0, width / 2, y1, width * 0.38, 1)
        ring[:, 0] += x0 + s + i * pitch + (ring[:, 1] - (y0 + y1) / 2) * lean
        out.append(ring)
    return out


def router(p, lamps):
    M = device("router")
    low = p.low
    w, d = ROUTER["w"] / 2, ROUTER["d"] / 2
    q = 2 if low else 5
    ring = R(-w, -d, w, d, 14, q)
    body, lid = "graphite", "white-matte"
    for x in (-88, 88):
        for y in (-48, 48):
            p.lathe(M @ T(x, y, 0), [(7, 0), (7, 3.4)], "black", 6 if low else 14)
    # Lower half. Its flat sides are panels of their own because they carry openings.
    flat = (lambda i, nx, ny: i == 2 and (ny > 0.999 or abs(nx) > 0.999)) if not low else (lambda i, nx, ny: i == 2 and ny > 0.999)
    p.loft(M, ring, [(6, 3), (1.6, 4.2), (0, 7), (0, 28.6)], body, cap0=True, cap1=False, skip=flat)
    p.loft(M, inset(ring, 1.6), [(0, 28), (0, 30)], "black", cap1=False)
    p.plate(M, ring, 28.6, body, [(inset(ring, 1.6), 0.8, body, None)])
    # Upper half: rounded lid with air slots, a step and the row of lamps.
    holes = []
    if low:
        holes = [(R(-92, 14, 92, 46, 2, 1), 0.6, "graphite", "graphite")]
    else:
        holes = [(s, 2.0, lid, None) for s in slots(-92, 92, 12, 48, 7.0, 3.0, 0.35)]
        holes.append((R(-96, -33.4, 96, -32.6), 0.7, "graphite", "graphite"))
    p.loft(M, ring, soft(29.4, ROUTER["h"], 4.5, 2 if low else 3), lid, holes)
    if not low:
        p.plate(M, R(-106, 5, 106, 55), 33, "black")
    # The rim of the lid seen from below closes the gap.
    under = np.diag([1, -1, -1, 1.0])
    p.plate(M @ T(0, 0, 29.4) @ under, (ring * [1, -1])[::-1], 0, lid, [((inset(ring, 1.6) * [1, -1])[::-1], 0, lid, None)])
    for i in range(7):
        lamps.loft(M @ T((i - 3) * 9.5, -46, ROUTER["h"] - 0.3), R(-2.6, -0.9, 2.6, 0.9, 0.9, 2), [(0, 0), (0.1, 0.5)], "lamp-green" if i < 5 else "grey")

    for side in ("left", "right"):
        if low:
            break
        s = Panel(p, M @ face(side, w if side == "right" else -w, 0, 0), R(-d + 14, 7, d - 14, 28.6), body)
        for r in slots(-44, 44, 11, 24.5, 7.3, 2.8, 0.35):
            s.cut(r, depth=0)
        p.plate(s.m, R(-53, 7.4, 53, 28.2), -2.5, "black")
        s.draw()

    N = M @ face("rear", 0, d, 0)
    rear = Panel(p, N, R(-w + 14, 7, w - 14, 28.6), body)
    for k, u in LAN.items():
        jack(rear, u, ROUTER_V, 180, lamps if k < 3 else None, 13.9, "fiber-yellow", plugged=k == 1)
    jack(rear, WAN, ROUTER_V, 180, lamps, 15.5, "cable-grey", plugged=True)
    round_jack(rear, ROUTER_DC, 16, "black", 5.2, 3.0, pin=True)
    usb_a(rear, 60, 16, 0)
    if not low:
        # Power button, button for pairing, pin hole, and the names of the ports.
        B = N @ T(-82, 16, 0)
        rear.cut(disc(-82, 16, 4.6, 20), depth=1.2, floor="black")
        p.loft(B, disc(0, 0, 4.1, 20), [(0, -1), (0, 1.4), (0.5, 1.9)], "cable-grey")
        rear.cut(disc(74, 12.4, 0.9, 8), depth=2, floor="black")
        rear.cut(disc(74, 19.5, 2.6, 16), depth=1.2, floor="black")
        p.loft(N @ T(74, 19.5, 0), disc(0, 0, 2.3, 16), [(0, -1), (0, 0.5), (0.3, 0.8)], "cable-grey")
        for words, u, v in (("WAN", WAN, 8.5 - 0.2), ("USB", 60, 8.3), ("DC", ROUTER_DC, 8.3), ("RESET", 74, 8.3), *[(str(k), u, 8.3) for k, u in LAN.items()], ("LAN", -54, 16)):
            p.text(N @ T(u, v, 0), words, 2.5 if words != "RESET" else 1.7, "white-matte")
    rear.draw()

    # Four short antennas on hinges, two at the ends of the rear and two on the sides.
    n = 6 if low else 10
    for H in (N @ T(-95, 17, 0), N @ T(95, 17, 0), M @ face("left", -w, -18, 17), M @ face("right", w, -18, 17)):
        p.lathe(H, [(6.4, 0), (6.4, 1.2), (5.6, 1.6), (5.6, 5.2)], body, n)
        A = H @ T(0, 0, 11.2)
        p.loft(A @ turn(90, "y") @ T(0, 0, -5.4), disc(0, 0, 6.2, n), [(0.5, 0), (0, 0.5), (0, 10.3), (0.5, 10.8)], body, cap0=True)
        if not low:
            for side in (-1, 1):
                p.lathe(A @ turn(90 * side, "y") @ T(0, 0, 5.4), [(2.3, 0), (2.0, 0.5)], "steel", 10)
        U = A @ turn(-90, "x")  # its third axis points up
        levels = [(3, 5.2, 5.4, 2.4), (8, 6.4, 5.2, 2.4), (14, 7.4, 4.6, 2.2), (14.2, 7.0, 4.2, 2.0), (15.2, 7.0, 4.2, 2.0), (15.4, 7.5, 4.6, 2.2), (111, 6.8, 3.9, 2.2), (117.5, 6.1, 3.3, 2.0), (120.2, 3.8, 1.4, 0.8)]
        if low:
            levels = [levels[i] for i in (0, 2, 6, 8)]
        rings = []
        for z, a, b, r in levels:
            flat_ring = R(-a, -b, a, b, min(r * 1.6, b * 0.98), 1 if low else 2)
            rings.append(np.column_stack([flat_ring, np.full(len(flat_ring), z)]))
        p.skin(U, rings, body, angle=62)


def router_jack(u):
    return device("router") @ face("rear", 0, ROUTER["d"] / 2, 0) @ T(u, ROUTER_V, 0) @ turn(180)


ONT = {"w": 196.0, "d": 130.0, "h": 35.0}
ONT_LAN = {1: -82.0, 2: -68.0, 3: -54.0, 4: -40.0}
ONT_DC, PON, ONT_V, PON_V = 16.0, 74.0, 19.5, 15.5


def telephone(panel, u, v):
    """Socket for a telephone plug, six positions, latch up."""
    m, p = panel.at(u, v, 180), panel.p
    body = R(-6.2, -4.8, 6.2, 8.6, 0.5, 1)
    hole = np.array([(-2.0, -3.6), (2.0, -3.6), (2.0, -2.2), (3.1, -2.2), (3.1, 0), (4.85, 0), (4.85, 6.8), (-4.85, 6.8), (-4.85, 0), (-3.1, 0), (-3.1, -2.2), (-2.0, -2.2)])
    if p.low:
        return p.plate(m, R(-4.85, -2.2, 4.85, 6.8), 0.3, "black")
    panel.cut(inset(body, 0.4), u, v, 180, depth=0)
    p.loft(m, body, [(0, -0.4), (0, 0.4)], "cable-grey", [(hole, 9, "black", "black")])
    for i in range(4):
        a = (i - 1.5) * 1.02
        verts = [(a + s * 0.2, b, n) for n, b in ((-0.9, 6.7), (-2.2, 6.5), (-8, 3.4)) for s in (-1, 1)]
        p.add(m, verts, [(0, 2, 3, 1), (2, 4, 5, 3)], "gold", 80)


def ont(p, lamps):
    M = device("ont")
    low = p.low
    w, d, h = ONT["w"] / 2, ONT["d"] / 2, ONT["h"]
    ring = R(-w, -d, w, d, 7, 2 if low else 4)
    body = "white"
    for x in (-78, 78):
        for y in (-48, 48):
            p.lathe(M @ T(x, y, 0), [(5, 0), (5, 3)], "black", 6 if low else 12)
    p.loft(M, ring, [(4, 2.6), (1.0, 3.4), (0, 5.4), (0, 26.6)], body, cap0=True, cap1=False, skip=lambda i, nx, ny: i == 2 and (ny > 0.999 or (abs(nx) > 0.999 and not low)))
    p.plate(M, ring, 26.6, body, [(inset(ring, 1.2), 0.7, body, None)])
    p.loft(M, inset(ring, 1.2), [(0, 25.9), (0, 28)], "graphite", cap1=False)
    p.plate(M @ T(0, 0, 27.2) @ np.diag([1, -1, -1, 1.0]), (ring * [1, -1])[::-1], 0, body, [((inset(ring, 1.2) * [1, -1])[::-1], 0, body, None)])
    if low:
        holes = [(R(x, -8, x + 46, 44), 0.5, "grey", "grey") for x in (-87, 41)]
    else:
        # Louvres along both ends of the lid, and the recessed field of the lamps.
        holes = [(R(x, -8 + k * 7.2, x + 46, -4.8 + k * 7.2, 1.2, 1), 2, body, None) for x in (-87, 41) for k in range(8)]
        holes.append((R(-41, -56, 41, -47, 2, 3), 0.5, "cable-grey", "cable-grey"))
    p.loft(M, ring, soft(27.2, h, 2.6, 2 if low else 3), body, holes)
    if not low:
        for x in (-90, 38):
            p.plate(M, R(x - 3, -14, x + 55, 53), h - 5, "black")
    for i in range(7):
        # Power, line, alarm, and one for each LAN port.
        lamps.loft(M @ T(-33 + i * 11, -51.5, h - 0.5), disc(0, 0, 1.3, 8), [(0, 0), (0.2, 0.75)], "lamp-green" if i in (0, 1, 3) else "grey")

    for side in ("left", "right"):
        if low:
            break
        s = Panel(p, M @ face(side, w if side == "right" else -w, 0, 0), R(-d + 7, 5.4, d - 7, 26.6), body)
        for k in range(3):
            for j in range(2):
                s.cut(R(-46 + 50 * j, 10 + k * 4.8, -4 + 50 * j, 12.2 + k * 4.8, 0.8, 1), depth=1.2)
        p.plate(s.m, R(-52, 6, 52, 26), -3, "black")
        s.draw()

    N = M @ face("rear", 0, d, 0)
    rear = Panel(p, N, R(-w + 7, 5.4, w - 7, 26.6), body)
    for k, u in ONT_LAN.items():
        jack(rear, u, ONT_V, 180, lamps if k == 1 else None, 13.9, "fiber-yellow", plugged=k == 1)
    for u in (-21, -7.5):
        telephone(rear, u, ONT_V)
    round_jack(rear, ONT_DC, 15.5, "black", 5.0, 3.0, pin=True)
    adapter = R(-6.8, -5.2, 6.8, 5.2, 0.8, 1)
    rear.cut(inset(adapter, 0.4), PON, PON_V, depth=0)
    p.loft(N @ T(PON, PON_V, 0), adapter, [(0, -0.4), (0, 1.0), (0.3, 1.3)], "connector-green", [(R(-4.8, -4.05, 4.8, 4.05, 0.3, 1), 8, "connector-green", "black")])
    if not low:
        rear.cut(R(31, 11.5, 40, 19.5, 1.5, 3), depth=1.5, floor="graphite")
        p.loft(N @ T(35.5, 15.5, 0), R(-4, -3.5, 4, 3.5, 1.2, 3), [(0, -1.2), (0, 0.8), (0.4, 1.2)], "cable-grey")
        rear.cut(disc(51, 15.5, 0.9, 8), depth=2, floor="black")
        for words, u in (("DC", ONT_DC), ("RESET", 51), ("PON", PON), ("TEL", -14.3), *[(f"LAN {k}" if k == 1 else str(k), u) for k, u in ONT_LAN.items()]):
            p.text(N @ T(u, 7.9, 0), words, 2.2 if len(words) < 5 else 1.8, "graphite")
    rear.draw()


def pon():
    return device("ont") @ face("rear", 0, ONT["d"] / 2, 0) @ T(PON, PON_V, 0)


def ont_jack(u):
    return device("ont") @ face("rear", 0, ONT["d"] / 2, 0) @ T(u, ONT_V, 0) @ turn(180)


SC_INSIDE = 4.0


def sc_plug(p, m):
    """SC/APC plug: green sleeve that is pushed in, white shoulder, ribbed boot."""
    low = p.low
    g = "connector-green"
    ring = R(-4.45, -3.65, 4.45, 3.65, 0.7, 1 if low else 2)
    if low:
        p.loft(m, ring, [(0, -2), (0, 17)], g)
        p.lathe(m, [(3, 17), (1.8, 40)], g, 6)
        return
    p.loft(m, ring, [(0.5, -6), (0, -5.4), (0, 4.2), (0.35, 4.5), (0.35, 5.4), (0, 5.7), (0, 16.4), (0.6, 17)], g)
    p.loft(m, R(-1.25, 3.4, 1.25, 4.5, 0.3, 1), [(0, -3), (0, 7), (0.3, 7.4)], g)
    for k in range(5):
        # Grip: ribs on top and on both flanks.
        n = 7.4 + k * 1.8
        p.loft(m @ T(0, 0, n), R(-4.8, -2.9, 4.8, 2.9), [(0, -0.4), (0, 0.4)], g, cap0=True)
        p.loft(m @ T(0, 0, n), R(-3.4, 0, 3.4, 4.0), [(0, -0.4), (0, 0.4)], g, cap0=True)
    p.loft(m, R(-3.7, -3.0, 3.7, 3.0, 0.8, 2), [(0, 16.8), (0, 19.0), (0.4, 19.4)], "white")
    prof = [(3.0, 19.2)]
    for k in range(5):
        r, n = 2.95 - k * 0.2, 19.4 + k * 3.4
        prof += [(r, n), (r, n + 1.9), (r - 0.5, n + 2.1), (r - 0.5, n + 3.2)]
    prof += [(2.05, 37.2), (1.85, 41)]
    p.lathe(m, prof, g, 10, angle=95)


def keycaps(p, m, rows, pitch, gap, height, key):
    """rows: (y of the lower edge, height of the row in units, [widths; negative = gap])."""
    for y, unit, widths in rows:
        x = 0.0
        for w in widths:
            if w > 0:
                x0, x1 = x * pitch + gap / 2, (x + w) * pitch - gap / 2
                y0, y1 = y * pitch + gap / 2, (y + unit) * pitch - gap / 2
                # The walls share normals at the corners, which rounds them without more points.
                rings = [np.column_stack([R(x0 + d, y0 + d, x1 - d, y1 - d), np.full(4, h)]) for d, h in ((0, 0), (0.6, height))]
                p.skin(m, rings, key, cap1=False, angle=100)
                p.plate(m, rings[1][:, :2], height, key)
            x += abs(w)


MONITOR = {"w": 611.9, "h": 362.5, "low": 122.0, "front": -24.0}


def monitor(p, screen):
    M = device("monitor")
    low = p.low
    w, h, z0, y0 = MONITOR["w"] / 2, MONITOR["h"], MONITOR["low"], MONITOR["front"]
    # Foot and column.
    p.loft(M @ T(0, 20, 0), R(-125, -105, 125, 85, 12, 2 if low else 5), [(1.5, 0), (0, 1.2), (0, 5.8), (1.4, 7.2)], "aluminium", cap0=False)
    col = R(-32, 38, 32, 54, 6, 1 if low else 4)
    p.loft(M, col, [(0, 7), (0, z0 + 238), (1.5, z0 + 240)], "aluminium")
    J = M @ face("front", 0, 40, z0 + 190)
    p.loft(J, R(-48, -48, 48, 48, 6, 1 if low else 3), [(0, 0), (0, 14), (2, 16)], "graphite")
    # Head: thin panel, deeper in the middle of the back.
    H = M @ face("front", 0, y0, z0)
    ring = R(-w, 0, w, h, 4, 1 if low else 3)
    B = M @ face("rear", 0, y0, z0)
    chin = 14.0
    view = R(-298.95, chin + 6, 298.95, chin + 6 + 336.3, 0.5, 1)
    p.loft(H, ring, [(1.2, -11.5), (0, -10.5), (0, -0.6), (0.6, 0)], "graphite", [(R(-w + 2, chin, w - 2, h - 2, 3, 1 if low else 3), 0.5, "black", None)])
    glass = R(-w + 2, chin, w - 2, h - 2, 3, 1 if low else 3)
    p.plate(H @ T(0, 0, -0.5), glass, 0, "screen", [(view, 0, "screen", None)])
    back = [R(-w + d, d, w - d, h - d, 4, 1 if low else 3) for d in (1.2, 13)]
    p.skin(B, [np.column_stack([r, np.full(len(r), z)]) for r, z in zip(back, (11.5, 13))], "graphite", cap1=False)
    p.plate(B @ T(0, 0, 13), back[1], 0, "graphite")
    p.loft(B @ T(0, 0, 13), R(-190, 40, 190, 300, 22, 2 if low else 5), [(0, 0), (4, 14), (9, 22), (14, 24)], "graphite")
    if not low:
        p.loft(H, R(w - 60, 5.5, w - 56, 6.5, 0.4, 1), [(0, 0), (0, 0.3)], "lamp-green")
    tiles(screen, H @ T(0, 0, -0.5), view, desktop_picture())


def tiles(p, m, frame, pictures):
    """A picture of flat fields without overlaps: later fields cover earlier ones."""
    x0, y0 = frame.min(0)
    x1, y1 = frame.max(0)
    rest, out = shapely.Polygon(), []
    for key, (a, b, c, d), r in reversed(pictures):
        shape = shapely.Polygon(R(x0 + a * (x1 - x0), y1 - d * (y1 - y0), x0 + c * (x1 - x0), y1 - b * (y1 - y0), r, 3)) if key != "*" else None
        out.append((key, shape.intersection(shapely.Polygon(frame)).difference(rest)))
        rest = rest.union(shape.buffer(1e-4, join_style="mitre"))
    out.append(("tile-grey", shapely.Polygon(frame).difference(rest)))
    for key, geom in out:
        for g in getattr(geom, "geoms", [geom]):
            if g.geom_type == "Polygon" and g.area > 0.01:
                g = shapely.geometry.polygon.orient(g)
                p.plate(m, np.array(g.exterior.coords)[:-1], 0, key, [(np.array(i.coords)[:-1][::-1], 0, key, None) for i in g.interiors])


def bars(key, x0, y0, widths, step, thick, gap=0.0):
    return [(key, (x0, y0 + i * step, x0 + w, y0 + i * step + thick), 0) for i, w in enumerate(widths) if w]


def desktop_picture():
    """Two windows and a bar, drawn as plain fields. Coordinates from 0 to 1, from the top left."""
    out = [("white-matte", (0.06, 0.09, 0.60, 0.84), 4), ("cable-grey", (0.06, 0.09, 0.60, 0.135), 0)]
    out += [("textile", (0.06, 0.135, 0.17, 0.84), 0)]
    out += bars("grey", 0.075, 0.18, (0.07, 0.05, 0.08, 0.06, 0.045, 0.07), 0.05, 0.014)
    out += bars("graphite", 0.20, 0.19, (0.20,), 0.05, 0.026)
    out += bars("cable-grey", 0.20, 0.26, (0.36, 0.34, 0.37, 0.30, 0.36, 0.22, 0, 0.35, 0.37, 0.33, 0.36, 0.14), 0.03, 0.011)
    out += [("textile-warm", (0.20, 0.65, 0.375, 0.80), 2), ("leaf", (0.39, 0.65, 0.57, 0.80), 2)]
    out += [("graphite", (0.50, 0.28, 0.93, 0.78), 4), ("black", (0.50, 0.28, 0.93, 0.325), 0)]
    out += bars("grey", 0.525, 0.37, (0.10, 0.22, 0.17, 0.26, 0.12, 0, 0.19, 0.28, 0.23, 0.09, 0.15), 0.033, 0.010)
    out += bars("oak", 0.64, 0.37, (0.12, 0, 0, 0, 0.10, 0, 0, 0, 0, 0.13), 0.033, 0.010)
    out += [("cable-grey", (0.0, 0.945, 1.0, 1.0), 0)]
    out += [(k, (0.40 + i * 0.034, 0.956, 0.422 + i * 0.034, 0.990), 1.2) for i, k in enumerate(("graphite", "white", "leaf-dark", "oak", "white", "textile"))]
    return out


def laptop_picture():
    out = [("white", (0.0, 0.0, 1.0, 1.0), 0), ("cable-grey", (0.0, 0.0, 1.0, 0.055), 0), ("textile", (0.0, 0.055, 1.0, 0.36), 0)]
    out += bars("white", 0.08, 0.14, (0.34, 0.26), 0.075, 0.042)
    out += bars("white", 0.08, 0.29, (0.10,), 0.05, 0.034)
    for i, k in enumerate(("textile-warm", "leaf", "tile-clay")):
        x = 0.08 + i * 0.29
        out += [(k, (x, 0.43, x + 0.26, 0.67), 1.5), *bars("cable-grey", x, 0.71, (0.22, 0.25, 0.17), 0.035, 0.013)]
    out += bars("cable-grey", 0.08, 0.87, (0.55, 0.49), 0.035, 0.013)
    return out


def keyboard(p):
    M = device("keyboard") @ turn(3.2, "x") @ T(0, 0, 4.7)
    low = p.low
    ring = R(-225, -70, 225, 85, 7, 2 if low else 5)
    p.loft(M, ring, [(1.2, 0), (0, 1), (0, 5.2), (0.8, 6)], "aluminium", cap0=True)
    if not low:
        p.loft(M, R(-205, 66, 205, 80, 6, 3), [(0, -8.2), (0, 0)], "graphite", cap0=True)
        for x in (-190, 190):
            p.box(M, x - 10, -64, -0.9, x + 10, -58, 0, "black", under=True)
        # Parting line before the upper strip, and three lamps in it.
        p.loft(M, R(-221, 63.6, 221, 64.2), [(0, 6), (0, 6.12)], "graphite")
        for k in range(3):
            p.loft(M @ T(160 + k * 14, 74, 6), R(-2, -0.7, 2, 0.7, 0.7, 2), [(0, 0), (0, 0.2)], "grey")
    K = M @ T(-214.3, -60.5, 6)
    g1, g2 = -0.25, -0.25
    rows = [
        (0, 1, [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25, g1, 1, 1, 1, g2, 2, 1]),
        (1, 1, [2.25, *[1] * 10, 2.75, g1, -1, 1, -1, g2, 1, 1, 1]),
        (2, 1, [1.75, *[1] * 11, 2.25, g1, -3, g2, 1, 1, 1]),
        (3, 1, [1.5, *[1] * 12, 1.5, g1, 1, 1, 1, g2, 1, 1, 1]),
        (4, 1, [*[1] * 13, 2, g1, 1, 1, 1, g2, 1, 1, 1, 1]),
        (5.12, 0.72, [1, -1, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, g1, 1, 1, 1, g2, 1, 1, 1, 1]),
    ]
    tall = [(0, 2, [-21.5, 1]), (2, 2, [-21.5, 1])]
    if low:
        for y, u, _ in rows:
            p.box(K, 0, y * 19.05 + 1.2, 0, 285.5, (y + u) * 19.05 - 1.2, 2.2, "white")
            p.box(K, 352.6, y * 19.05 + 1.2, 0, 428.4, (y + u) * 19.05 - 1.2, 2.2, "white")
        p.box(K, 290.6, 58.5, 0, 347.6, 95, 2.2, "white")
        return
    keycaps(p, K, rows + tall, 19.05, 2.4, 2.4, "white")


def mouse(p):
    M = device("mouse")
    low = p.low
    L, W, H = 54.5, 31.0, 37.0
    n = 12 if low else 30
    a = 2 * np.pi * np.arange(n) / n
    ux = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.82
    uy = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.86

    def ring(s):
        """Contour at height s from 0 to 1: the hump lies behind the middle."""
        k = (1 - s**2.3) ** 0.5
        waist = 1 - 0.07 * np.exp(-((uy * k) ** 2) * 6) * (1 - s)
        return np.column_stack([ux * k * W * waist, uy * k * L + 9 * s**1.5, np.full(n, 2.0 + s * (H - 2))])

    steps = (0, 0.35, 0.75, 0.97) if low else (0, 0.08, 0.2, 0.35, 0.5, 0.64, 0.76, 0.86, 0.93, 0.975, 0.995)
    p.skin(M, [ring(s) for s in steps], "white", angle=60)
    p.skin(M, [ring(0.0) * [0.96, 0.97, 0] + [0, 0, z] for z in (0.2, 2.2)], "graphite", cap0=True, cap1=False)
    if low:
        return

    def top(x, y):
        lo, hi = 0.0, 1.0
        for _ in range(40):
            s = (lo + hi) / 2
            k = (1 - s**2.3) ** 0.5
            inside = (abs(x) / (k * W)) ** (2 / 0.82) + (abs(y - 9 * s**1.5) / (k * L)) ** (2 / 0.86) < 1 if k > 1e-6 else False
            lo, hi = (s, hi) if inside else (lo, s)
        return 2.0 + lo * (H - 2)

    def line(pts, half, key, lift=0.12):
        pts = np.array(pts, float)
        d = np.gradient(pts, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        s = np.column_stack([-d[:, 1], d[:, 0]])
        v = [(x, y, top(x, y) + lift) for q in (pts - s * half, pts + s * half) for x, y in q]
        c = len(pts)
        p.add(M, v, [(i, i + 1, c + i + 1, c + i) for i in range(c - 1)], key, 60)

    # Parting line between the buttons, across the back and around the wheel.
    line([(0, y) for y in np.linspace(-53.5, -2, 16)], 0.35, "graphite")
    line([(x, -2 + 4.5 * (x / 28) ** 2) for x in np.linspace(28.5, -28.5, 18)], 0.3, "graphite")
    slot = R(-4.2, -39, 4.2, -15, 4.2, 4)
    v = [(x, y, top(x, y) + 0.16) for x, y in slot]
    _, tri = triangulate(slot)
    p.add(M, v, [tuple(q) for q in tri], "graphite", 60)
    z = top(0, -27)
    p.loft(M @ T(0, -27, z - 7.4) @ turn(90, "y") @ T(0, 0, -3), np.array([q * (1 if i % 2 else 0.965) for i, q in enumerate(disc(0, 0, 11, 24))]), [(0.8, 0), (0, 0.7), (0, 5.3), (0.8, 6)], "grey", cap0=True, angle=20)


LAPTOP = {"w": 314.0, "d": 222.0, "open": 110.0}


def laptop(p, screen):
    M = device("laptop")
    low = p.low
    w, d = LAPTOP["w"] / 2, LAPTOP["d"] / 2
    q = 2 if low else 5
    ring = R(-w, -d, w, d, 9, q)
    metal = "aluminium"
    for x in (-125, 125):
        for y in (-92, 92):
            p.box(M, x - 14, y - 3, 0, x + 14, y + 3, 1.4, "black", under=True)
    keys = R(-139, -13, 139, 92, 2.5, 1 if low else 3)
    pad = R(-57.5, -92, 57.5, -28, 3, 1 if low else 3)
    groove = [] if low else [(pad, 0.35, "graphite", None)]
    cheek = (lambda i, nx, ny: i == 2 and abs(nx) > 0.999) if not low else None
    p.loft(M, ring, [(5, 1.2), (1.2, 2.4), (0, 4), (0, 11), (0.5, 11.5)], metal, [(keys, 1.3, metal, "graphite"), *groove], cap0=True, skip=cheek)
    if not low:
        p.loft(M, inset(pad, 0.35), [(0, 11), (0.12, 11.42)], metal)
        for side in ("left", "right"):
            s = Panel(p, M @ face(side, w if side == "right" else -w, 0, 0), R(-d + 9, 4, d - 9, 11), metal)
            at = -1 if side == "left" else 1  # towards the hinge
            if side == "right":
                usb_a(s, at * 62, 7.4, 180)
                usb_c(s, at * 88, 7.4, 0)
                s.cut(disc(at * 40, 7.4, 1.9, 12), depth=5, wall="black", floor="black")
            else:
                usb_c(s, at * 88, 7.4, 0)
                usb_c(s, at * 70, 7.4, 0)
                display_port(s, at * 46, 7.4, 180, "hdmi")
            s.draw()
        rows = [
            (0, 1, [1, 1, 1, 1.25, 5, 1.25, 1]),
            (1, 1, [2.25, *[1] * 10, 2.25]),
            (2, 1, [1.75, *[1] * 11, 1.75]),
            (3, 1, [1.5, *[1] * 12, 1]),
            (4, 1, [*[1] * 13, 1.5]),
            (5, 0.6, [*[1] * 13, 1.5]),
            (0, 0.48, [-11.5, 1, 1, 1]),
            (0.5, 0.48, [-12.5, 1]),
        ]
        keycaps(p, M @ T(-136.8, -11, 10.6), rows, 18.87, 2.4, 0.75, "black")
    else:
        p.plate(M, pad, 11.65, "grey")
        for k in range(6):
            p.box(M, -136, -10.5 + k * 18.2, 10.2, 136, 5.5 + k * 18.2 - (6 if k == 5 else 0), 11.4, "black")
    # Hinge: a dark barrel between two shoulders.
    hy, hz = d - 7.5, 12.6
    X = M @ T(0, hy, hz) @ turn(90, "y")
    p.loft(X @ T(0, 0, -128), disc(0, 0, 4.2, 8 if low else 16), [(0, 0), (0, 256)], "graphite", cap0=True)
    a = LAPTOP["open"]
    L = M @ T(0, hy, hz) @ turn(90 - a, "x") @ face("front")
    # In this frame u runs to the right, v up the lid, n towards the person.
    lid = R(-w, 2.5, w, 217.5, 8, q)
    view = R(-150.8, 16.5, 150.8, 16.5 + 188.5, 2, 1 if low else 3)
    edge = inset(lid, 1.6)
    p.loft(L, lid, [(1.4, -4.6), (0, -3.6), (0, -0.2), (0.4, 0.2)], metal, [(edge, 0.35, "black", None)], cap0=True)
    p.plate(L @ T(0, 0, -0.15), edge, 0, "black", [(view, 0, "black", None), *([] if low else [(disc(0, 210.6, 1.6, 12), 0.4, "screen", "screen")])])
    tiles(screen, L @ T(0, 0, -0.15), view, laptop_picture())


PHONE = {"w": 71.6, "h": 147.6, "t": 7.8}


def phone(p, screen):
    # Lies on its camera housing, so the upper end stands a little higher.
    M = device("phone") @ T(0, -PHONE["h"] / 2, 0) @ turn(0.85, "x") @ T(0, PHONE["h"] / 2, 0)
    low = p.low
    w, h = PHONE["w"] / 2, PHONE["h"] / 2
    q = 8
    ring = R(-w, -h, w, h, 11, q)
    end = (lambda i, nx, ny: i == 2 and ny < -0.999) if not low else None
    p.loft(M, ring, [(1.5, 0), (0.45, 0.35), (0, 1.3), (0, 6.5), (0.45, 7.4), (0.9, 7.62)], "graphite", cap0=True, cap1=False, skip=end)
    glass, view = inset(ring, 0.9), inset(ring, 2.5)
    p.loft(M, glass, [(0, 7.62), (0.35, 7.8)], "screen", [(view, 0, "screen", None)])
    screen.plate(M, view, 7.8, "screen")
    if not low:
        s = Panel(p, M @ face("front", 0, -h, 0), R(-w + 11, 1.3, w - 11, 6.5), "graphite")
        usb_c(s, 0, 3.9, 0)
        for k in range(5):
            for side in (-1, 1):
                s.cut(disc(side * (10 + k * 2.6), 3.9, 0.8, 6), depth=0)
        for side in (-1, 1):
            p.plate(s.m, R(min(side * 9, side * 21.5), 2.9, max(side * 9, side * 21.5), 4.9), -0.2, "black")
        s.draw()
        for side, y, length in (("left", 34, 10), ("left", 16, 10), ("left", 49, 5), ("right", 24, 16)):
            F = M @ face(side, w if side == "right" else -w, y, 3.9)
            p.loft(F, R(-length / 2, -1.2, length / 2, 1.2, 1.2, 3), [(0, 0), (0, 0.35), (0.2, 0.5)], "graphite")
        p.plate(M, disc(0, h - 12, 1.5, 14), 8.0, "black")
        for y in (-h + 18, h - 18):
            # Antenna breaks in the metal frame.
            for side in ("left", "right"):
                p.plate(M @ face(side, w if side == "right" else -w, y, 3.9), R(-0.5, -2.6, 0.5, 2.6), 0.12, "grey")
        p.loft(M @ face("under", -14, h - 20, 0), R(-16, -16, 16, 16, 8, 4), [(0, 0), (0, 1.3), (0.4, 1.7)], "graphite")
    origin = np.linalg.inv(M)

    def uv(v):
        """0 to 1 over the display: u to the right, v from its lower to its upper edge."""
        q = v @ origin[:3, :3].T + origin[:3, 3]
        return np.column_stack([(q[:, 0] + w - 2.5) / (2 * w - 5), (q[:, 1] + h - 2.5) / (2 * h - 5)])

    screen.uv = uv


# ── Cables, sockets, clips ─────────────────────────────────────────────────────
def thin(line, tolerance=0.00006, longest=0.35):
    """Leaves out points of a curve that do not show, and adds some on long straights for the shade."""
    keep = [0]

    def split(a, b):
        if b - a < 2:
            return
        d = line[b] - line[a]
        q = line[a + 1 : b] - line[a]
        s = np.clip(q @ d / (d @ d), 0, 1)
        e = np.linalg.norm(q - s[:, None] * d, axis=1)
        k = int(e.argmax())
        if e[k] > tolerance:
            split(a, a + 1 + k)
            keep.append(a + 1 + k)
            split(a + 1 + k, b)

    split(0, len(line) - 1)
    keep.append(len(line) - 1)
    out = []
    for a, b in zip(line[keep][:-1], line[keep][1:]):
        n = max(1, int(np.ceil(np.linalg.norm(b - a) / longest)))
        out += [a + (b - a) * k / n for k in range(n)]
    return np.array([*out, line[-1]])


def piece(line, s0, s1):
    """The part of a line between two distances from its start (from its end if negative)."""
    at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    s0, s1 = (s + at[-1] if s < 0 else s for s in (s0, s1))
    ends = [np.array([np.interp(s, at, line[:, i]) for i in range(3)]) for s in (s0, s1)]
    return np.vstack([ends[0], line[(at > s0 + 1e-6) & (at < s1 - 1e-6)], ends[1]])


def wire(p, line, diameter, key, sides=10, cap0=False, cap1=False, flat=1.0, tolerance=0.0005):
    """A cable along a line in layout coordinates."""
    low = p.low
    line = thin(line, 0.005 if low else tolerance, 1.2 if low else 0.5)
    p.tube(np.eye(4), np.array([t.place(*q) for q in line]), diameter / 2, key, 3 if low else sides, cap0, cap1, flat)


def layout_cable(key):
    """The line of the signal; its corners are drawn with more steps, on the same parabolas."""
    c = t.layout["cables"][key]
    return t.rounded(c["points"], c["bend"], 24)


def smallest_radius(line):
    a, b, c = line[:-2], line[1:-1], line[2:]
    ab, bc, ca = (np.linalg.norm(x, axis=1) for x in (b - a, c - b, a - c))
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    r = np.where(area > 1e-12, ab * bc * ca / np.maximum(4 * area, 1e-15), 9e9)
    k = int(r.argmin())
    return r[k], b[k]


def outlet(p, m, taken=(True, True)):
    """Flush plate with two type B outlets side by side, as in Taiwan: 120 × 70 mm."""
    low = p.low
    p.loft(m, R(-60, -35, 60, 35, 4, 1 if low else 2), [(0, 0), (0, 4.5), (1.6, 7)], "white")
    for u, used in zip((-25, 25), taken):
        S = m @ T(u, 0, 7)
        holes = [] if low or used else [(R(-7.3, -0.6, -5.4, 7.8), 0.9, "black", "black"), (R(5.4, 0.2, 7.3, 7.0), 0.9, "black", "black"), (R(-2.6, -10.9, 2.6, -5.7, 2.5, 3), 0.9, "black", "black")]
        p.loft(S, R(-17, -17, 17, 17, 5, 1 if low else 2), [(0, -0.2), (0, 0.8), (0.4, 1.2)], "white-matte", holes)


def wall_plug(p, m, key="cable-black"):
    low = p.low
    ring = R(-12, -13, 12, 12, 5, 1)
    p.loft(m, ring, [(0, 0), (0, 6), (1.6, 8), (1.6, 11), (0, 13), (1.0, 19), (4.5, 24)], key) if not low else p.loft(m, ring, [(0, 0), (3, 24)], key)
    relief(p, m, 23, 42, 5.2, 3.8, key)


def adapter(p, m, key="cable-black"):
    """Wall adapter whose lead leaves downwards."""
    p.loft(m, R(-21, -38, 21, 26, 5, 1 if p.low else 3), soft(0, 32, 4, 1 if p.low else 3), key)
    relief(p, m @ T(0, -38, 14) @ turn(90, "x"), -1, 13, 3.6, 2.2, key)


def leads(p):
    """Power and display leads, sockets and clips."""
    low = p.low
    black = "cable-black"
    f0 = HOME["flat"]["floor"]
    sides = 6

    def lead(points, bend, diameter, near=0.0):
        """`near` metres from its start belong to the close-up of the computer."""
        line = t.rounded([tuple(q) for q in points], bend, 24)
        if near and not low:
            wire(p, piece(line, 0, near), diameter, black, 8, tolerance=0.00025)
            line = piece(line, near, -1e-5)
        wire(p, line, diameter, black, sides, tolerance=0.001)

    N = device("computer") @ face("rear", 0, PC["rear"], 0)
    # Mains lead of the computer, to the socket in the north wall.
    C13 = N @ T(*PC_POWER, 2.0)
    ring = np.array([(-13.2, -9.2), (13.2, -9.2), (13.2, 4), (8.2, 9.2), (-8.2, 9.2), (-13.2, 4)])
    p.loft(C13, ring, [(0, -0.4), (0, 14), (1.0, 15), (1.0, 25), (4, 30)] if not low else [(0, 0), (3, 30)], black)
    relief(p, C13, 29, 50, 5.4, 3.9, black)
    sx, sy, sz = SOCKET_N
    wall = world(sx, sy, sz) @ face("front")
    outlet(p, wall)
    outlet(p, world(sx + 0.135, sy, sz) @ face("front"), (False, False))
    plugs = [wall @ T(u, 1, 8.2) for u in (-25, 25)]
    for q in plugs:
        wall_plug(p, q)
    a, b = layout_point(C13, 0, 0, 40), layout_point(plugs[0], 0, 0, 36)
    lead([a, a + (0.062, 0, 0), a + (0.07, -0.17, -0.02), (-6.27, 13.33, -4.40), (-6.20, 13.17, -4.47), (-6.07, 13.19, -4.49), b + (0, -0.015, 0.05), b], 0.05, 0.0072, 0.32)
    # Display lead: from the computer around its back, along the desk, up to the monitor.
    D = N @ T(PC_HDMI[0], PC_HDMI[1], -0.5) @ turn(PC_HDMI[2])
    display_plug(p, D)
    V = device("monitor") @ face("rear", 0, 12, 0)
    down = V @ T(-95, MONITOR["low"] + 48, 22) @ turn(90, "x")
    display_plug(p, down)
    a, b = layout_point(D, 0, 0, 34), layout_point(down, 0, 0, 34)
    desk = HOME["furniture"]["desk"]["at"][1] + HOME["furniture"]["desk"]["size"][1]
    on = desk + 0.0034
    lead([a, a + (0.052, 0, 0), a + (0.06, -0.015, -0.07), (-6.37, desk + 0.12, -4.40), (-6.43, on + 0.012, -4.455), (-6.53, on, -4.48), (-6.75, on, -4.47), (-6.98, on, -4.50), (b[0] + 0.03, on, -4.47), (b[0], on + 0.03, b[2] - 0.03), b - (0, 0.05, 0), b], 0.07, 0.0062, 0.45)
    # Mains lead of the monitor: along the desk, down behind it.
    down = V @ T(60, MONITOR["low"] + 48, 22) @ turn(90, "x")
    p.loft(down, ring if not low else R(-12, -8, 12, 8), [(0, -2), (0, 22), (3, 27)], black)
    relief(p, down, 26, 44, 5.0, 3.9, black)
    a, b = layout_point(down, 0, 0, 36), layout_point(plugs[1], 0, 0, 36)
    on = desk + 0.0038
    lead([a, a - (0, 0.05, 0), (a[0] + 0.01, on + 0.01, -4.44), (a[0] + 0.08, on, -4.52), (-6.95, on, -4.525), (-6.72, on, -4.52), (-6.60, on, -4.545), (-6.56, on - 0.002, -4.578), (-6.53, desk - 0.12, -4.578), (-6.46, 13.36, -4.57), (-6.30, 13.14, -4.545), (-6.08, 13.10, -4.50), (b[0] - 0.02, 13.16, -4.48), b + (0, -0.02, 0.05), b], 0.06, 0.0072)

    # Low-voltage leads of router and terminal: over the edge of the sideboard, along the floor
    # and up to the socket that stands in the low piece of wall which the cutaway leaves.
    ex, ey, ez = SOCKET_E
    east = world(ex, ey, ez) @ face("left")
    outlet(p, east)
    board = HOME["furniture"]["sideboard"]
    edge = board["at"][1] + board["size"][1] + 0.016
    on = f0 + 0.002
    for m, u, v, depth, slot_, z, ahead in (
        (device("router"), ROUTER_DC, 16, ROUTER["d"] / 2, 25, (-0.255, -0.263, -0.25, -0.272, -0.262, -0.31), ((-5.1, 2), (-4.75, 3), (-4.45, 4), (-4.31, 5))),
        (device("ont"), ONT_DC, 15.5, ONT["d"] / 2, -25, (-0.275, -0.283, 0, -0.29, -0.302, -0.36), ((-4.68, 3), (-4.45, 4), (-4.33, 5))),
    ):
        J = m @ face("rear", 0, depth, 0) @ T(u, v, 0)
        p.lathe(J, [(4.4, 0.4), (4.4, 12), (3.4, 14)], black, 5 if low else 12)
        relief(p, J, 13, 25, 3.2, 2.0, black)
        A = east @ T(slot_, 6, 8.2)
        adapter(p, A)
        a, b = layout_point(J, 0, 0, 20), layout_point(A, 0, -50, 14)
        x = a[0]
        lead(
            [a, (x, edge, -0.246), (x, f0 + 0.3, -0.24), (x + 0.005, f0 + 0.09, -0.243), (x + 0.05, on, z[0]), (x + 0.17, on, z[1])]
            + [(q, on, z[k]) for q, k in ahead]
            + [(b[0] - 0.045, on, b[2]), (b[0] - 0.005, f0 + 0.04, b[2]), b],
            0.05,
            0.0036,
        )

    # Clips that hold the network cable to the skirting.
    if not low:
        for at, side in CLIPS:
            clip(p, world(at[0], f0 + 0.0033, at[1]) @ turn({"north": 0, "east": -90, "south": 180}[side]))


def clip(p, m):
    """Cable clip: a nylon saddle over the cable and a nail into the skirting. x along the wall, y to the wall."""
    arc = np.radians(np.linspace(-70, 160, 5))
    ring = np.array([(4.4 * np.cos(a), 4.4 * np.sin(a)) for a in arc] + [(3.1 * np.cos(a), 3.1 * np.sin(a)) for a in arc[::-1]])
    p.loft(m @ face("right") @ T(0, 0, -2.8), ring, [(0, 0), (0, 5.6)], "white", cap0=True, angle=60)
    p.box(m @ T(0, 0.8, 3.4), -2.8, -2.4, 0, 2.8, 2.4, 5.0, "white")
    p.lathe(m @ T(0, -1.6, 6.2) @ face("front"), [(1.7, 0), (1.7, 0.6)], "steel", 6)


def display_plug(p, m):
    if not p.low:
        p.loft(m, R(-6.9, -2.2, 6.9, 2.2, 0.8, 1), [(0, -3), (0, 2.5)], "stainless")
    p.loft(m, R(-10.2, -5.6, 10.2, 5.6, 3.2, 1 if p.low else 2), [(0.6, 1.6), (0, 2.2), (0, 15), (0.8, 16), (0.8, 21), (2.6, 24)] if not p.low else [(0, 1), (2, 24)], "cable-black")
    relief(p, m, 23.5, 38, 4.3, 3.3, "cable-black", 3)


# Places of sockets and clips in layout coordinates.
SOCKET_N = (-6.02, HOME["flat"]["floor"] + 0.30, HOME["room"]["z"][0])
SOCKET_E = (HOME["room"]["x"][1], HOME["flat"]["floor"] + 0.15, -0.42)
WALL_N, WALL_E = -4.5845, -4.2155  # axis of the network cable along the skirting
CLIPS = [((-5.55, WALL_N), "north"), ((-4.75, WALL_N), "north"), ((WALL_E, -3.9), "east"), ((WALL_E, -2.95), "east"), ((WALL_E, -2.0), "east"), ((WALL_E, -1.05), "east")]


# The first part of the network cable belongs to the close-up and is a mesh of its own:
# a mesh that crosses the whole room is stored too coarsely for it.
TAIL = 0.24


def cables(parts):
    eth, patch, fiber = (layout_cable(k) for k in ("ethernet", "patch", "fiber-flat"))
    d = t.layout["cables"]
    grey = "cable-grey"
    clear, clear2 = parts["plugs-clear"], parts["ethernet-plug-clear"]
    # The cable is drawn from where its jacket enters the plug.
    enter = (14.5 - SEATED + INSIDE) / 1000
    plug(parts["ethernet-plug"], clear2, pc_jack(), grey, True)
    plug(parts["router"], clear, router_jack(LAN[1]), grey)
    plug(parts["patch"], clear, router_jack(WAN), "white-matte")
    plug(parts["patch"], clear, ont_jack(ONT_LAN[1]), "white-matte")
    sc_plug(parts["ont"], pon())
    wire(parts["ethernet-plug"], piece(eth, enter, TAIL), d["ethernet"]["diameter"], grey, 14, tolerance=0.00004)
    wire(parts["ethernet"], piece(eth, TAIL, -enter), d["ethernet"]["diameter"], grey, 8, tolerance=0.0004)
    wire(parts["patch"], piece(patch, enter, -enter), d["patch"]["diameter"], "white-matte", 8, tolerance=0.00012)
    wire(parts["fiber-flat"], piece(fiber, 0.02, -0.0001), d["fiber-flat"]["diameter"], "fiber-white", 6, cap1=True, flat=0.8, tolerance=0.0004)


def check_ends():
    """Every cable has to begin and end at the contacts of its jack."""
    want = {
        ("ethernet", 0): layout_point(pc_jack(), 0, AXIS, -INSIDE),
        ("ethernet", -1): layout_point(router_jack(LAN[1]), 0, AXIS, -INSIDE),
        ("patch", 0): layout_point(router_jack(WAN), 0, AXIS, -INSIDE),
        ("patch", -1): layout_point(ont_jack(ONT_LAN[1]), 0, AXIS, -INSIDE),
        ("fiber-flat", 0): layout_point(pon(), 0, 0, -SC_INSIDE),
    }
    bad = []
    for (key, end), p in want.items():
        got = np.array(t.layout["cables"][key]["points"][end])
        print(f"{key} {'start' if end == 0 else 'end'}: {np.round(p, 4).tolist()}")
        if np.linalg.norm(got - p) > 2e-4:
            bad.append(f"{key}[{end}] is {got.tolist()}, the jack is at {np.round(p, 4).tolist()}")
    for key in ("ethernet", "patch", "fiber-flat"):
        line = layout_cable(key)
        r, at = smallest_radius(line)
        print(f"{key}: {np.linalg.norm(np.diff(line, axis=0), axis=1).sum():.3f} m, smallest radius {r * 1000:.0f} mm at {np.round(at, 3).tolist()}")
    assert not bad, "; ".join(bad)


# ── Surroundings for the shade, not exported ───────────────────────────────────
def stand_ins():
    out = []

    def box(x0, y0, z0, x1, y1, z1):
        (a, b, c), (d, e, g) = t.place(x0, y0, z0), t.place(x1, y1, z1)
        bpy.ops.mesh.primitive_cube_add(size=1, location=((a + d) / 2, (b + e) / 2, (c + g) / 2))
        o = bpy.context.object
        o.scale = abs(d - a), abs(e - b), abs(g - c)
        o.name = "stand-in"
        out.append(o)

    fl = HOME["flat"]["floor"]
    (x0, x1), (z0, z1) = HOME["room"]["x"], HOME["room"]["z"]
    box(x0 - 0.2, fl - 0.2, z0 - 3, x1 + 4, fl, z1 + 0.2)
    box(x0 - 0.2, fl, z0 - 0.1, x1, fl + 2.8, z0)
    box(x1, fl, z0 - 0.1, x1 + 0.1, fl + 2.8, z1)
    for key, thick in (("desk", 0.03), ("table", 0.03), ("sideboard", None)):
        k = HOME["furniture"][key]
        (x, y, z), (w, h, d) = k["at"], k["size"]
        box(x - w / 2, y + (h - thick if thick else 0.13), z - d / 2, x + w / 2, y + h, z + d / 2 - k.get("gap", 0))
    return out


def even_out(ob, part, steps=16):
    """
    Makes the baked shade calm and cheap to store. A flat side gets an even gradient, fitted to
    what was baked at its corners: without it, every triangle between two openings would show.
    Elsewhere corners that share a vertex and a normal get one value.
    """
    me = ob.data
    n = len(me.loops)
    layer = me.color_attributes["shade"]
    c = np.empty(n * 4, np.float32)
    layer.data.foreach_get("color_srgb", c)
    c = c.reshape(-1, 4)
    vi = np.empty(n, int)
    me.loops.foreach_get("vertex_index", vi)
    nor = np.empty(n * 3)
    me.corner_normals.foreach_get("vector", nor)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    key = np.column_stack([np.round(co[vi], 6), np.round(nor.reshape(-1, 3), 2)])
    _, group = np.unique(key, axis=0, return_inverse=True)
    group = group.ravel()
    mean = np.bincount(group, c[:, 0]) / np.bincount(group)
    value = (np.round(mean * steps) / steps)[group]
    sizes = np.array([len(q) for q in part.f])
    side = np.repeat(part.g, sizes)
    area = np.empty(len(me.polygons))
    me.polygons.foreach_get("area", area)
    weight = np.sqrt(np.repeat(area / sizes, sizes))
    for k in np.unique(side):
        if k:
            on = side == k
            q = co[vi[on]]
            q = (q - q.mean(0)) / max(np.ptp(q, axis=0).max(), 1e-9)
            a = np.column_stack([q, np.ones(len(q))])
            if np.ptp(co[vi[on]], axis=0).max() < 0.03 or np.ptp(c[on, 0]) < 0.05:
                value[on] = np.round(np.average(c[on, 0], weights=weight[on]) * steps) / steps
                continue
            fit, *_ = np.linalg.lstsq(a * weight[on][:, None], c[on, 0] * weight[on], rcond=1e-6)
            value[on] = np.round(np.clip(a @ fit, 0.15, 1) * 64) / 64
    for k, r in [(1, r) for r in part.pieces] + [(0.55, r) for r in part.rings]:
        # A round cable lies half in its own shade, which the light of the viewer shows already.
        on = np.isin(vi, r)
        value[on] = np.round((1 - k * (1 - c[on, 0].mean())) * steps) / steps
    c[:, :3] = value[:, None]
    c[:, 3] = 1
    layer.data.foreach_set("color_srgb", c.ravel())


def plain(ob):
    """No shade."""
    layer = ob.data.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
    layer.data.foreach_set("color_srgb", [1.0] * (4 * len(layer.data)))
    ob.data.color_attributes.active_color = layer
    ob.data.color_attributes.render_color_index = ob.data.color_attributes.find("shade")


class Strip(f.Palette):
    """The palette in two pixels per finish. Wider than 64 pixels it would be compressed with loss."""

    def __init__(self, name, finishes):
        self.names = list(finishes)
        assert len(self.names) <= 32
        base, orm = (np.zeros((2, 2 * len(self.names), 3), np.uint8) for _ in range(2))
        for i, key in enumerate(self.names):
            colour, rough, metal = t.FINISHES[key]
            base[:, 2 * i : 2 * i + 2] = colour
            orm[:, 2 * i : 2 * i + 2] = (255, round(rough * 255), round(metal * 255))
        self.material = f.material(name, base=f.image(f"{name}-base", base), orm=f.image(f"{name}-orm", orm))


# ── Assembly ───────────────────────────────────────────────────────────────────
NAMES = ["computer", "monitor", "keyboard", "mouse", "laptop", "phone", "router", "ont", "ethernet", "ethernet-plug", "patch", "fiber-flat", "leads", "lamps", "monitor-screen", "laptop-screen", "phone-screen", "plugs-clear", "ethernet-plug-clear"]
UNSHADED = ("lamps", "monitor-screen", "laptop-screen", "phone-screen", "plugs-clear", "ethernet-plug-clear")


# Simple enough for both levels: where a `-low` is missing, the viewer keeps the full version.
ONCE = ("monitor-screen", "laptop-screen", "phone-screen", "lamps", "plugs-clear", "ethernet-plug-clear", "mouse", "phone", "monitor", "ethernet", "fiber-flat", "keyboard")


def assemble(low):
    parts = {n: Part(n, low) for n in NAMES}
    parts["ethernet-plug"].small = 0  # seen from too near for that
    lamps = parts["lamps"]
    computer(parts["computer"], lamps)
    monitor(parts["monitor"], parts["monitor-screen"])
    keyboard(parts["keyboard"])
    mouse(parts["mouse"])
    laptop(parts["laptop"], parts["laptop-screen"])
    phone(parts["phone"], parts["phone-screen"])
    router(parts["router"], lamps)
    ont(parts["ont"], lamps)
    leads(parts["leads"])
    cables(parts)
    return parts


def main():
    f.reset()
    check_ends()
    levels = {False: assemble(False), True: assemble(True)}
    for n in ONCE:
        del levels[True][n]
    used = sorted({k for parts in levels.values() for n, p in parts.items() if not n.endswith("-clear") for k in p.k})
    colours = Strip("devices", used)
    glass = f.material("display", tuple((np.array(t.FINISHES["screen"][0]) / 255) ** 2.2), t.FINISHES["screen"][1])
    clear = f.material("clear", (0.8, 0.84, 0.85), 0.1)
    next(n for n in clear.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Alpha"].default_value = 0.26
    clear.surface_render_method = "BLENDED"
    special = {"phone-screen": glass, "plugs-clear": clear, "ethernet-plug-clear": clear}
    room = stand_ins()
    built = {low: {n: p.build(colours, special.get(n)) for n, p in parts.items()} for low, parts in levels.items()}
    for low, obs in built.items():
        # One level at a time, without the clear bodies, which would darken what they contain.
        for other in built.values():
            for n, ob in other.items():
                ob.hide_render = other is not obs or n.endswith("-clear")
        shaded = [ob for n, ob in obs.items() if n not in UNSHADED]
        t.shade(shaded, distance=0.22, strength=0.82, samples=32 if FAST else 256)
        for n, ob in obs.items():
            if n in UNSHADED:
                plain(ob)
            else:
                even_out(ob, levels[low][n])
    for ob in room:
        bpy.data.objects.remove(ob)
    for low, parts in levels.items():
        print("low" if low else "full", sum(p.triangles() for p in parts.values()), {n: p.triangles() for n, p in parts.items()})
    for obs in built.values():
        for ob in obs.values():
            ob.hide_render = False
    t.export("devices", [ob for obs in built.values() for ob in obs.values()])


if __name__ == "__main__":
    main()
