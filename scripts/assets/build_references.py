"""Models the objects that give the drive stack its scale.

All are drawn to true size in metres, in the quiet tones of an architectural model so the
stack stays the subject. Dimensions: research/physical-comparisons/README.md.
Run:  .venv/bin/python scripts/assets/build_references.py
"""

import sys

import bpy
import numpy as np
import shapely
from mathutils import Matrix, Vector
from skimage.measure import marching_cubes

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import forge as f  # noqa: E402

SWATCHES = {
    "white": ((232, 231, 226), 0.6, 0.0),
    "light": ((206, 208, 206), 0.6, 0.0),
    "mid": ((150, 156, 158), 0.6, 0.0),
    "dark": ((70, 76, 80), 0.6, 0.0),
    "glass": ((112, 136, 138), 0.28, 0.1),
    "steel": ((190, 192, 192), 0.35, 0.8),
    "array": ((58, 74, 112), 0.4, 0.2),
    "gold": ((196, 160, 92), 0.42, 0.5),
    "coat": ((96, 108, 118), 0.85, 0.0),
    "trousers": ((56, 61, 67), 0.9, 0.0),
    "skin": ((190, 168, 150), 0.7, 0.0),
    "hair": ((58, 52, 48), 0.8, 0.0),
    "shoe": ((38, 39, 42), 0.6, 0.0),
    "accent": ((36, 84, 230), 0.5, 0.0),
}


# ── Person ─────────────────────────────────────────────────────────────────────
def person(palette):
    """A standing adult, 1.75 m, shaped as a smooth union of tapered limbs."""
    h = 0.0105
    xs, ys, zs = np.arange(-0.36, 0.36, h), np.arange(-0.26, 0.26, h), np.arange(-0.03, 1.80, h)
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")
    P = np.stack([X, Y, Z], -1)

    def cone(a, b, ra, rb, squash=(1, 1)):
        a, b = np.array(a, float), np.array(b, float)
        s = np.array([squash[0], squash[1], 1.0])
        ab = (b - a) / s
        pa = (P - a) / s
        t = np.clip((pa @ ab) / (ab @ ab), 0, 1)
        d = np.linalg.norm(pa - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
        return d * min(s)

    def ball(c, r):
        c, r = np.array(c, float), np.array(r, float)
        q = np.linalg.norm((P - c) / r, axis=-1)
        return (q - 1) * r.min()

    def blend(ds, k):
        out = ds[0]
        for d in ds[1:]:
            t = np.clip(0.5 + 0.5 * (d - out) / k, 0, 1)
            out = d * (1 - t) + out * t - k * t * (1 - t)
        return out

    # Weight rests on the figure's left leg; the right knee is slightly relaxed.
    legs = []
    for s, knee_y, foot_x, foot_y, out in ((-1, 0.000, -0.095, 0.015, 0.0), (1, -0.035, 0.135, -0.03, 0.02)):
        hip = (s * 0.088, 0.0, 0.90)
        knee = (s * 0.098 + out * 0.6, knee_y, 0.49)
        ankle = (foot_x, foot_y + 0.02, 0.085)
        legs += [cone(hip, knee, 0.090, 0.062, (1, 1.05)), cone(knee, ankle, 0.062, 0.047, (1, 1.12))]
    trousers = blend([*legs, ball((0, 0.004, 0.93), (0.168, 0.118, 0.11))], 0.035)
    shoes = []
    for x, y, a in ((-0.095, 0.015, -0.10), (0.135, -0.03, 0.24)):
        dx, dy = np.sin(a), -np.cos(a)
        shoes.append(blend([cone((x, y + 0.035, 0.040), (x + dx * 0.15, y + dy * 0.15, 0.030), 0.043, 0.036, (1, 1)), cone((x, y + 0.02, 0.05), (x, y + 0.02, 0.09), 0.045, 0.040)], 0.02))
    shoes = np.maximum(np.minimum(*shoes), -(Z - 0.0))

    torso = blend([
        cone((0, 0.0, 0.94), (0, 0.004, 1.12), 0.162, 0.150, (1.0, 0.70)),
        cone((0, 0.004, 1.12), (0, 0.008, 1.34), 0.150, 0.176, (1.0, 0.66)),
        cone((-0.150, 0.012, 1.405), (0.150, 0.012, 1.405), 0.062, 0.062, (1, 1)),
        cone((0, 0.016, 1.40), (0, 0.012, 1.475), 0.088, 0.060, (1, 0.9)),
    ], 0.06)
    arms = [
        cone((-0.196, 0.012, 1.385), (-0.246, 0.030, 1.10), 0.054, 0.043), cone((-0.246, 0.030, 1.10), (-0.232, -0.030, 0.865), 0.043, 0.034),
        cone((0.196, 0.012, 1.385), (0.252, 0.036, 1.10), 0.054, 0.043), cone((0.252, 0.036, 1.10), (0.244, -0.018, 0.865), 0.043, 0.034),
    ]
    coat = blend([torso, blend(arms[:2], 0.02), blend(arms[2:], 0.02)], 0.028)
    hem = cone((0, 0.0, 0.83), (0, 0.002, 0.98), 0.176, 0.160, (1.0, 0.72))
    coat = blend([coat, hem], 0.03)
    coat = np.maximum(coat, 0.825 - Z)
    # Above the hem the trousers stay inside the coat.
    trousers = np.where(Z > 0.84, np.maximum(trousers, coat + 0.014), trousers)
    hands = np.minimum(
        blend([cone((-0.232, -0.032, 0.86), (-0.226, -0.046, 0.775), 0.028, 0.020, (0.7, 1)), cone((-0.222, -0.05, 0.83), (-0.212, -0.066, 0.785), 0.013, 0.010)], 0.015),
        blend([cone((0.244, -0.020, 0.86), (0.240, -0.034, 0.775), 0.028, 0.020, (0.7, 1)), cone((0.234, -0.04, 0.83), (0.224, -0.056, 0.785), 0.013, 0.010)], 0.015),
    )
    head = blend([ball((0, -0.004, 1.640), (0.076, 0.093, 0.104)), ball((0, -0.032, 1.585), (0.056, 0.060, 0.058)), cone((0, 0.012, 1.44), (0, 0.004, 1.56), 0.054, 0.050)], 0.03)
    head = blend([head, ball((0, -0.098, 1.622), (0.012, 0.018, 0.022))], 0.02)
    hair = np.maximum(ball((0, 0.008, 1.655), (0.084, 0.099, 0.097)), -(ball((0, -0.085, 1.60), (0.085, 0.075, 0.092))))
    layers = {"trousers": trousers, "shoe": shoes, "coat": coat, "skin": np.minimum(hands, head), "hair": hair}

    parts = []
    for key, d in layers.items():
        v, t, *_ = marching_cubes(d, 0.0, spacing=(h, h, h))
        v += [xs[0], ys[0], zs[0]]
        ob = f.mesh_object(key, v, t[:, ::-1], None)
        mod = ob.modifiers.new("smooth", "SMOOTH")
        mod.factor, mod.iterations = 0.5, 4
        mod = ob.modifiers.new("reduce", "DECIMATE")
        mod.ratio = 0.16
        f.apply_modifiers(ob)
        f.clean(ob)
        ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
        parts.append(palette.paint(ob, key))
    ob = f.join("person", parts)
    z = np.array([v.co.z for v in ob.data.vertices])
    ob.data.transform(Matrix.Translation((0, 0, -z.min())))
    ob.data.transform(Matrix.Scale(1.75 / (z.max() - z.min()), 4))
    return ob


# ── Buildings ──────────────────────────────────────────────────────────────────
def facade_texture():
    """One storey by two window bays. Read at distance it becomes an even, calm tone."""
    n = 128
    base = np.full((n, n, 3), (226, 225, 219), float)
    orm = np.zeros((n, n, 3))
    orm[:] = (1.0, 0.7, 0.0)
    glass = np.zeros((n, n), bool)
    for x0 in (8, 72):
        glass[34:104, x0 : x0 + 48] = True
    base[glass] = (124, 142, 148)
    orm[glass] = (1.0, 0.22, 0.0)
    for x0 in (8, 72):
        base[34:104, x0 + 23 : x0 + 25] = (206, 207, 203)
        base[104:108, x0 - 2 : x0 + 50] = (204, 203, 197)
        base[34:40, x0 : x0 + 48] *= 0.8
    return f.material("facade", base=f.image("facade-base", np.uint8(base)), orm=f.image("facade-orm", np.uint8(orm * 255)))


def curtain_texture():
    """Curtain wall: one storey of double-skin glass with mullions and a spandrel band."""
    n = 128
    base = np.full((n, n, 3), (126, 150, 150), float)
    orm = np.zeros((n, n, 3))
    orm[:] = (1.0, 0.30, 0.05)
    base[:26] = (166, 182, 180)
    orm[:26, :, 1] = 0.5
    base[26:30] = (96, 116, 118)
    for x in range(0, n, 16):
        base[:, x : x + 2] = (182, 194, 191)
    for x in range(0, n, 64):
        base[:, x : x + 4] = (200, 208, 204)
    return f.material("curtain", base=f.image("curtain-base", np.uint8(base)), orm=f.image("curtain-orm", np.uint8(orm * 255)))


def frustum(name, ring0, z0, ring1, z1, mat, u_per_m, v0, v1, top=None, palette=None):
    """Wall between two outlines with the same number of corners, flat-shaded facets."""
    verts, faces, uvs = [], [], []
    n = len(ring0)
    run = 0.0
    for i in range(n):
        j = (i + 1) % n
        a, b, c, d = ring0[i], ring0[j], ring1[j], ring1[i]
        w = float(np.hypot(b[0] - a[0], b[1] - a[1]))
        k = len(verts)
        verts += [(*a, z0), (*b, z0), (*c, z1), (*d, z1)]
        uvs += [(run * u_per_m, v0), ((run + w) * u_per_m, v0), ((run + w) * u_per_m, v1), (run * u_per_m, v1)]
        faces.append((k, k + 1, k + 2, k + 3))
        run += w
    ob = f.mesh_object(name, verts, faces, mat, np.array(uvs))
    ob.data.polygons.foreach_set("use_smooth", [False] * len(faces))
    out = [ob]
    if top:
        cap = f.prism(name + "-top", shapely.Polygon(ring1), z1 - 0.01, z1, None)
        out.append(palette.paint(cap, top))
    return out


def square(w, notch=0.0):
    h = w / 2
    if not notch:
        return [(-h, -h), (h, -h), (h, h), (-h, h)]
    a, b = h - notch, h - 2 * notch
    quarter = [(b, -h), (b, -a), (a, -a), (a, -b), (h, -b)]
    ring = []
    for k in range(4):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
        ring += [(x * c - y * s, x * s + y * c) for x, y in quarter]
    return ring


def small_building(palette, facade):
    """Six residential storeys: 3.7 m + 5 × 3.1 m, plus a 0.8 m parapet = 20 m."""
    parts = []
    w, d = 15.0, 11.0
    ring = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    parts += frustum("walls", ring, 3.7, ring, 19.2, facade, 1 / 5.2, 0, 5)
    inset = [(x * 0.965, y * 0.955) for x, y in ring]
    parts += [palette.paint(o, "dark") for o in frustum("shop", inset, 0, inset, 3.7, None, 1, 0, 1)]
    for z0, z1, grow, key in ((3.55, 3.95, 0.18, "white"), (19.05, 19.35, 0.22, "white"), (0, 0.25, 0.3, "light")):
        parts.append(palette.paint(f.prism("band", f.rect(-w / 2 - grow, -d / 2 - grow, w / 2 + grow, d / 2 + grow), z0, z1, None, 0.04, 1), key))
    roof = f.rect(-w / 2, -d / 2, w / 2, d / 2)
    parts.append(palette.paint(f.prism("parapet", roof.difference(roof.buffer(-0.25, join_style="mitre")), 19.2, 20.0, None, 0.03, 1), "white"))
    parts.append(palette.paint(f.prism("roof", roof, 19.2, 19.45, None), "light"))
    parts.append(palette.paint(f.prism("core", f.rect(-2.6, -1.2, 1.6, 3.2), 19.4, 20.0, None, 0.05, 1), "light"))
    for x in (-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2):
        for y in (-d / 2, d / 2):
            parts.append(palette.paint(f.prism("pier", f.rect(x - 0.22, y - 0.16, x + 0.22, y + 0.16), 0, 3.6, None), "white"))
    for k in range(5):  # balconies on the street side
        z = 3.95 + 3.1 * k
        for x in (-3.9, 3.9):
            parts.append(palette.paint(f.prism("slab", f.rect(x - 1.9, -d / 2 - 1.15, x + 1.9, -d / 2), z - 0.16, z, None), "white"))
            rail = f.rect(x - 1.9, -d / 2 - 1.15, x + 1.9, -d / 2 + 0.05)
            parts.append(palette.paint(f.prism("rail", rail.difference(rail.buffer(-0.06, join_style="mitre")), z, z + 1.05, None), "light"))
    return f.join("building", parts)


def taipei_101(palette, curtain):
    parts = []
    storey = 1 / 4.2
    for (z0, w0), (z1, w1) in (((0, 65.0), (37.8, 59.2)), ((37.8, 59.2), (79.8, 52.6)), ((79.8, 52.6), (117.6, 46.9))):
        parts += frustum("base", square(w0), z0, square(w1), z1, curtain, 1 / 12, z0 * storey, z1 * storey, "light", palette)
    for z, w in ((37.8, 59.9), (79.8, 53.3), (117.6, 48.6)):
        parts.append(palette.paint(f.prism("belt", shapely.Polygon(square(w)), z - 0.9, z + 0.5, None), "light"))
    for k in range(8):
        z = 117.6 + 33.6 * k
        parts += frustum("module", square(47.1, 2.5), z, square(52.6, 2.5), z + 33.1, curtain, 1 / 12, 0, 8, "light", palette)
        lip = shapely.Polygon(square(53.6, 2.5))
        parts.append(palette.paint(f.prism("lip", lip, z + 32.5, z + 33.6, None), "white"))
        # The ruyi brackets at the middle of each face.
        for a in range(4):
            r = np.radians(90 * a)
            b = f.prism("ruyi", f.rect(-4.4, -27.4, 4.4, -25.6), z + 29.2, z + 34.0, None, 0.5, 1)
            b.data.transform(Matrix.Rotation(r, 4, "Z"))
            parts.append(palette.paint(b, "white"))
    parts += frustum("level91", square(50.5, 2.5), 386.4, square(49.4, 2.5), 390.6, curtain, 1 / 12, 0, 1, "light", palette)
    parts += frustum("drum", square(23.6, 1.5), 390.6, square(23.6, 1.5), 404.2, curtain, 1 / 12, 0, 3, "light", palette)
    for z in (394.6, 399.2, 403.6):
        parts.append(palette.paint(f.prism("balcony", shapely.Polygon(square(32.0 - (z - 394.6) * 0.8, 2.0)), z, z + 0.7, None), "white"))
    parts += frustum("shaft", square(12.9, 1), 404.2, square(17.7, 1), 430.8, curtain, 1 / 12, 0, 6, "light", palette)
    parts += frustum("shaft", square(17.7, 1), 430.8, square(14.8, 1), 448.0, curtain, 1 / 12, 0, 4, "light", palette)
    spire = [(3.4, 448), (3.1, 453), (2.5, 454), (2.2, 468), (1.7, 469), (1.4, 484), (0.9, 485), (0.6, 499), (0.15, 508), (0, 508)]
    parts.append(palette.paint(f.lathe("spire", spire, None, segments=12), "steel"))
    podium = f.rect(-32, -78, 60, -33)
    parts.append(palette.paint(f.prism("podium", podium, 0, 24, None, 0.6, 1), "light"))
    parts.append(palette.paint(f.prism("podium", f.rect(-20, -70, 48, -40), 24, 30, None, 0.6, 1), "white"))
    return f.join("tower", parts)


# ── Airliner ───────────────────────────────────────────────────────────────────
def loft(stations, segments=20):
    """Fuselage or nacelle from (x, radius, centre z) stations, nose towards −X."""
    verts, faces = [], []
    for x, r, z in stations:
        for i in range(segments):
            a = 2 * np.pi * i / segments
            verts.append((x, r * np.cos(a), z + r * 1.03 * np.sin(a)))
    for k in range(len(stations) - 1):
        for i in range(segments):
            j = (i + 1) % segments
            faces.append((k * segments + i, (k + 1) * segments + i, (k + 1) * segments + j, k * segments + j))
    ob = f.mesh_object("loft", verts, faces, None)
    f.clean(ob)
    f.auto_smooth(ob, 40)
    return ob


def wing(root, tip, chord0, chord1, t0, t1, vertical=False):
    """Symmetric aerofoil panel between two leading-edge points."""
    xs = np.array([0, 0.02, 0.08, 0.2, 0.4, 0.65, 1.0])
    th = np.array([0, 0.28, 0.42, 0.5, 0.46, 0.28, 0.02])
    prof = [(x, t) for x, t in zip(xs, th)] + [(x, -t) for x, t in zip(xs[-1:0:-1], th[-1:0:-1])]
    verts = []
    for p, c, t in ((root, chord0, t0), (tip, chord1, t1)):
        for x, y in prof:
            off = (0, y * c * t, 0) if vertical else (0, 0, y * c * t)
            verts.append((p[0] + x * c, p[1] + off[1], p[2] + off[2]))
    n = len(prof)
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    faces += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    ob = f.mesh_object("wing", verts, faces, None)
    f.clean(ob)
    f.auto_smooth(ob, 40)
    return ob


def airliner(palette):
    """Airbus A320neo: 37.57 m long, 35.80 m span, 11.76 m high, fuselage 3.95 m wide."""
    R, L = 1.975, 37.57
    t = np.linspace(0, 1, 9)
    nose = [(5.2 * s, R * (1 - (1 - s) ** 2.1) ** 0.55 if s else 0.02, -0.42 * (1 - s) ** 2) for s in t]
    tail = [(24.5 + (L - 24.5) * s, R * (1 - s**1.75) * 0.985 + 0.16 * s, 1.02 * s**1.5) for s in t[1:]]
    parts = [palette.paint(loft([*nose, (14, R, 0), (24.5, R, 0), *tail, (L, 0.01, 1.02)]), "white")]
    for s in (-1, 1):
        parts.append(palette.paint(wing((12.0, s * 1.5, -1.05), (15.35, s * 6.4, -0.72), 6.6, 3.95, 0.13, 0.115), "light"))
        parts.append(palette.paint(wing((15.35, s * 6.4, -0.72), (20.4, s * 17.0, 0.12), 3.95, 1.55, 0.115, 0.10), "light"))
        parts.append(palette.paint(wing((20.4, s * 17.0, 0.12), (21.7, s * 17.86, 2.45), 1.5, 0.6, 0.09, 0.08, True), "accent"))
        parts.append(palette.paint(wing((31.6, s * 0.5, 0.95), (34.6, s * 6.22, 1.35), 3.4, 1.35, 0.1, 0.09), "light"))
        nacelle = loft([(0, 0.98, 0), (0.12, 1.12, 0), (0.9, 1.24, 0), (2.2, 1.2, 0), (3.6, 0.82, 0), (3.62, 0.62, 0), (4.5, 0.3, 0), (4.6, 0.01, 0)], 16)
        nacelle.data.transform(Matrix.Translation((11.1, s * 5.75, -2.2)))
        parts.append(palette.paint(nacelle, "white"))
        fan = f.lathe("fan", [(0, 0.25), (0.98, 0.25)], None, segments=16)
        fan.data.transform(Matrix.Translation((11.0, s * 5.75, -2.2)) @ Matrix.Rotation(np.radians(90), 4, "Y"))
        parts.append(palette.paint(fan, "dark"))
        parts.append(palette.paint(wing((12.6, s * 5.75, -1.3), (13.0, s * 5.75, -0.75), 3.6, 3.4, 0.08, 0.08, True), "light"))
    parts.append(palette.paint(wing((28.4, 0, 1.6), (34.1, 0, 7.72), 5.9, 1.95, 0.1, 0.09, True), "accent"))
    screen = f.prism("screen", f.rect(1.55, -1.0, 2.5, 1.0, 0.25), 0.72, 1.18, None, 0.1, 1)
    parts.append(palette.paint(screen, "dark"))
    for s in (-1, 1):  # cabin window line
        parts.append(palette.paint(f.prism("windows", f.rect(5.6, s * 1.945 - 0.03, 28.5, s * 1.945 + 0.03), 0.42, 0.70, None), "dark"))
    ob = f.join("airliner", parts)
    ob.data.transform(Matrix.Translation((-L / 2, 0, 0)))
    return ob


# ── Spacecraft ─────────────────────────────────────────────────────────────────
def box(palette, key, c, s, bevel=0.0):
    ob = f.prism("box", f.rect(c[0] - s[0] / 2, c[1] - s[1] / 2, c[0] + s[0] / 2, c[1] + s[1] / 2), c[2] - s[2] / 2, c[2] + s[2] / 2, None, bevel, 1)
    return palette.paint(ob, key)


def tube(palette, key, a, b, r, segments=12):
    a, b = Vector(a), Vector(b)
    ob = f.lathe("tube", [(0, 0), (r * 0.82, 0), (r, r * 0.2), (r, (b - a).length - r * 0.2), (r * 0.82, (b - a).length), (0, (b - a).length)], None, segments=segments)
    ob.data.transform(Matrix.Translation(a) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return palette.paint(ob, key)


def station(palette):
    """International Space Station: 94 m truss, 109 m across the arrays."""
    parts = [box(palette, "light", (0, 0, 0), (94, 2.6, 2.2), 0.2)]
    for x in (-47.6, -33.0, 33.0, 47.6):
        s = np.sign(x)
        for side in (-1, 1):
            cx = x if abs(x) < 40 else s * 48.2
            for k in (-1, 1):
                parts.append(box(palette, "array", (cx + k * 3.05, side * 20.6, 0), (5.5, 33.0, 0.12)))
            parts.append(box(palette, "gold", (cx, side * 20.0, 0.1), (0.5, 34.1, 0.3)))
    for s in (-1, 1):
        parts.append(box(palette, "white", (s * 12.5, 12.6, -0.6), (3.2 * 2.1, 22.0, 0.2)))
    for a, b, r in (((0, -3, -3.6), (0, -11.5, -3.6), 2.15), ((0, -11.5, -3.6), (0, -19, -3.6), 2.2), ((0, 2, -3.6), (0, 14.5, -3.6), 2.05), ((0, 14.5, -3.6), (0, 27, -3.6), 2.0), ((0, 27, -3.6), (0, 35, -3.6), 1.5)):
        parts.append(tube(palette, "white", a, b, r))
    parts.append(tube(palette, "white", (2, -17, -3.6), (9.0, -17, -3.6), 2.2))
    parts.append(tube(palette, "white", (-2, -17, -3.6), (-13.0, -17, -3.6), 2.2))
    parts.append(tube(palette, "light", (0, -1, -1.2), (0, -1, -8.5), 1.7))
    for s in (-1, 1):
        parts.append(box(palette, "array", (s * 9.0, 21.5, -3.6), (11.5, 3.3, 0.1)))
    ob = f.join("station", parts)
    return ob


def satellites(palette):
    """Two generic spacecraft: a flat-panel broadband satellite and a navigation satellite."""
    leo = f.join("satellite-leo", [
        box(palette, "white", (0, 0, 0), (2.8, 1.6, 0.28), 0.06),
        box(palette, "array", (0, 5.4, 0.9), (2.6, 8.0, 0.1)),
        box(palette, "steel", (0, 1.1, 0.45), (0.2, 0.9, 0.2)),
        box(palette, "dark", (0, 0, -0.17), (2.2, 1.2, 0.08)),
    ])
    leo.data.transform(Matrix.Translation((0, -3.2, 0)))
    nav = f.join("satellite-nav", [
        box(palette, "gold", (0, 0, 0), (2.2, 2.2, 2.6), 0.12),
        *[box(palette, "array", (0, s * 5.6, 0), (2.2, 7.4, 0.1)) for s in (-1, 1)],
        *[box(palette, "steel", (0, s * 1.5, 0), (0.2, 1.0, 0.2)) for s in (-1, 1)],
        tube(palette, "white", (0, 0, -1.3), (0, 0, -1.9), 0.85, 10),
    ])
    return [leo, nav]


def main():
    f.reset()
    palette = f.Palette("reference-parts", SWATCHES)
    facade, curtain = facade_texture(), curtain_texture()
    obs = [person(palette), small_building(palette, facade), taipei_101(palette, curtain), airliner(palette), station(palette), *satellites(palette)]
    for ob in obs:
        co = np.array([v.co[:] for v in ob.data.vertices])
        print(f"{ob.name:14} size {np.round(co.max(0) - co.min(0), 3)} base {co[:, 2].min():.3f}")
    f.export(f.WORK / "references.glb", obs, scale=1.0)


if __name__ == "__main__":
    main()
