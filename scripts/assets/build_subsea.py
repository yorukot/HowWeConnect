"""Models the submarine cable of "Beneath the ocean", in layers that slide along its axis.

The dimensions stand in src/lib/ocean/layout/subsea.json, with their source: the lightweight and
the double-armored type drawn at life size in the report of ICPC and UNEP of 2009. Finishes were
judged from the photographs of cut samples in the same report; nothing of them is shipped.

Wires are laid as true helices, so that a wire lies in each valley of the layer below. Every wire
has a cut end of its own. All surfaces share one set of textures of 2048 px, drawn here: bands that
repeat along the cable, the cut face of the cable, and a corner for the coin and small things.

Frame: x along the axis, out of the cut face; y up; z to the right of x. Metres.
Run:  .venv/bin/python scripts/assets/build_subsea.py
"""

import json
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import bpy  # noqa: E402
import forge as f  # noqa: E402

LAYOUT = json.loads((f.ROOT / "src/lib/ocean/layout/subsea.json").read_text())
LAYERS, WIRES, ARMORED = LAYOUT["layers"], LAYOUT["wires"], LAYOUT["armored"]
MM = 0.001
TAU = 2 * np.pi
SIZE = 2048

# Sides of round things, rings along a helix, steps in a rounded edge.
LEVELS = {"": (1.0, 3), "-mid": (0.5, 1), "-low": (0.3, 1)}

# ── The atlas ──────────────────────────────────────────────────────────────────
# Bands repeat to the right, along the cable: first row, rows, millimetres along and around.
BANDS = {
    "pe": (4, 192, 160.0, 26.7),
    "copper": (204, 256, 80.0, 24.5),
    "wire": (468, 96, 40.0, 4.4),
    "tube": (572, 128, 40.0, 7.23),
    "galvanised": (708, 128, 160.0, 21.0),
    "yarn": (844, 128, 120.0, 3.2),
    "wood": (980, 36, 60.0, 12.0),
}
# Squares in the upper half: left edge, top edge, pixels, millimetres.
FACES = {
    "section": (0, 1024, 1024, 17.4),
    "coin": (1024, 1024, 768, 26.6),
    "cut": (1796, 1024, 248, 8.0),
    "torn": (1796, 1276, 248, 8.0),
    "plain": (1796, 1540, 120, 8.0),
    "glass": (1920, 1540, 120, 25.0),
}

# Colour as sRGB, roughness, metalness. The colours to be seen stand in data/raw/ocean/cable.json; metals
# mirror a room that is darker than paper, so they are stored lighter than they look.
FINISH = {
    "pe": ((230, 226, 217), 0.45, 0),
    "copper": ((222, 147, 110), 0.34, 1),
    "wire": ((126, 124, 120), 0.4, 1),
    "tube": ((206, 207, 207), 0.28, 1),
    "galvanised": ((138, 138, 135), 0.6, 0.8),
    "yarn": ((27, 26, 25), 0.46, 0),
    "wood": ((212, 178, 136), 0.75, 0),
    "section": ((236, 232, 224), 0.56, 0),
    "coin": ((221, 217, 208), 0.34, 1),
    "cut": ((186, 188, 189), 0.42, 1),
    "torn": ((40, 38, 36), 0.7, 0),
    "plain": ((255, 255, 255), 0.5, 0),
    "glass": ((255, 255, 255), 0.2, 0),
}


def noise(rng, shape, along, around, wrap=("wrap", "wrap")):
    """Smooth noise with unit spread; `along` runs with the columns, `around` with the rows."""
    n = gaussian_filter(rng.standard_normal(shape), (around, along), mode=wrap)
    return (n - n.mean()) / (n.std() + 1e-9)


def scratches(rng, shape, count, length, slope, depth):
    """Thin lines of random place and length that run across the edge and come back in."""
    h = np.zeros(shape)
    for _ in range(count):
        n = int(rng.uniform(*length))
        x = rng.integers(shape[1]) + np.arange(n)
        y = rng.integers(shape[0]) + np.arange(n) * rng.normal(0, slope)
        fade = np.sin(np.linspace(0, np.pi, n)) ** 0.5
        h[np.round(y).astype(int) % shape[0], x % shape[1]] -= depth * rng.uniform(0.3, 1) * fade
    return gaussian_filter(h, 0.45, mode="wrap")


def band_fields(name, rng):
    """Height in micrometres, a factor for the colour, and roughness of one band."""
    _, rows, _, _ = BANDS[name]
    shape = (rows, SIZE)
    (color, rough, metal) = FINISH[name]
    tint = np.ones((*shape, 3))
    r = np.full(shape, float(rough))
    m = np.full(shape, float(metal))
    v = (np.arange(rows) + 0.5)[:, None] / rows
    if name == "pe":
        # Drawn out of a die: long faint lines, a slow unevenness, a little handling.
        h = 9 * noise(rng, shape, 70, 22) + 4 * noise(rng, shape, 18, 9) + 0.8 * noise(rng, shape, 300, 1.2)
        h += scratches(rng, shape, 70, (20, 260), 0.06, 5)
        t = noise(rng, shape, 90, 26)
        tint *= 1 + 0.008 * t[..., None]
        tint[..., 2] += 0.008 * noise(rng, shape, 140, 30)
        r += 0.035 * noise(rng, shape, 40, 10) + 0.02 * noise(rng, shape, 120, 1)
    elif name == "copper":
        # A strip formed to a tube, welded along its seam and drawn down on the wires.
        fine = noise(rng, shape, 400, 0.7)
        h = 2.6 * fine + 4.5 * noise(rng, shape, 260, 2.4) + 4 * noise(rng, shape, 46, 26)
        h += scratches(rng, shape, 60, (60, 700), 0.004, 5)
        seam = np.exp(-(((v - 0.22) * rows / 5.0) ** 2))
        ripple = 0.5 + 0.5 * np.sin(np.arange(SIZE) * TAU * 160 / SIZE + 1.4 * noise(rng, (1, SIZE), 6, 0))
        h = h * (1 - 0.6 * seam) + seam * (10 + 5 * ripple)
        edge = np.exp(-(((np.abs(v - 0.22) * rows - 9.5) / 1.7) ** 2))
        h -= 9 * edge
        warm = noise(rng, shape, 120, 18)
        tint *= 1 + 0.035 * fine[..., None] * 0.5 + np.stack([0.012 * warm, 0.03 * warm, 0.035 * warm], -1)
        tint *= 1 - np.stack([0.10 * edge, 0.16 * edge, 0.18 * edge], -1)
        r += 0.05 * noise(rng, shape, 220, 2) + 0.12 * seam + 0.04 * warm
    elif name == "wire":
        # Drawn through dies: nothing but lines along the wire, and traces of what it was bedded in.
        fine = noise(rng, shape, 500, 0.6)
        h = 3.6 * fine + 5 * noise(rng, shape, 300, 1.8) + scratches(rng, shape, 60, (80, 800), 0.002, 8)
        stain = np.clip(noise(rng, shape, 60, 7) - 0.7, 0, 2)
        tint *= (1 + 0.06 * fine + 0.09 * noise(rng, shape, 300, 2.2) - 0.22 * stain)[..., None]
        r += 0.05 * noise(rng, shape, 300, 1.4) + 0.16 * stain
    elif name == "tube":
        fine = noise(rng, shape, 500, 0.6)
        h = 2.0 * fine + 3.2 * noise(rng, shape, 260, 2)
        at = np.abs(v - 0.3) * rows
        bead = np.exp(-((at / 3.4) ** 2))
        # The laser leaves scales one behind the other, and a straw-coloured border.
        scale = np.arange(SIZE) * 220 / SIZE + (at / 3.4) ** 2 * 0.35
        h = h * (1 - bead) + bead * (3 + 4 * (scale % 1))
        heat = np.exp(-(((at - 6.5) / 4.2) ** 2))
        tint *= 1 + 0.03 * fine[..., None] - heat[..., None] * np.array([0.06, 0.12, 0.22]) - bead[..., None] * 0.05
        r += 0.03 * noise(rng, shape, 260, 2) + 0.1 * bead
    elif name == "galvanised":
        # Zinc dulled by storage, with rubbed lines and traces of bitumen.
        h = 4 * noise(rng, shape, 160, 8) + 0.5 * noise(rng, shape, 2.2, 2) + scratches(rng, shape, 160, (30, 500), 0.01, 7)
        cloud = noise(rng, shape, 110, 10)
        # Smeared along the wire when the next layer was pulled over it.
        tar = np.clip(noise(rng, shape, 220, 3) + 0.15 * noise(rng, shape, 12, 2) - 1.0, 0, 1.6) / 1.6
        tint *= (1 + 0.035 * cloud + 0.03 * noise(rng, shape, 2, 1.8) + 0.05 * noise(rng, shape, 260, 2))[..., None]
        tint *= 1 - 0.5 * tar[..., None]
        r += 0.04 * noise(rng, shape, 60, 6)
        m *= 1 - 0.8 * tar
        h += 5 * tar
    elif name == "yarn":
        # Polypropylene filaments, slightly twisted, soaked with bitumen.
        x = np.arange(SIZE)[None, :]
        twist = v * 9 + x * 14 / SIZE
        strand = np.abs(np.sin(np.pi * (twist + 0.15 * noise(rng, shape, 90, 12))))
        h = 46 * strand + 12 * noise(rng, shape, 60, 1.0) + 16 * noise(rng, shape, 9, 5)
        pool = np.clip(0.8 * noise(rng, shape, 26, 11) + 0.6, 0, 1)
        h = h * (1 - 0.75 * pool) + 30 * pool
        tint *= (1 + 0.35 * strand * (1 - pool) + 0.18 * noise(rng, shape, 30, 2))[..., None]
        r += 0.2 * (1 - pool) - 0.16 * pool
    else:  # wood
        grain = noise(rng, shape, 120, 1.1)
        h = 7 * grain
        tint *= (1 + 0.07 * grain + 0.04 * noise(rng, shape, 200, 5))[..., None]
    return h, tint, r, m, color


def arcs(rng, size, radius, spacing, wobble):
    """Marks of a saw blade: circles of one large radius, side by side with uneven strength."""
    y, x = np.mgrid[0:size, 0:size].astype(float)
    d = np.hypot(x + radius * 0.8, y - size * 0.5 + radius * 0.6)
    lines = gaussian_filter1d(rng.standard_normal(int(radius * 3 + size * 3)), spacing)
    lines = lines / lines.std()
    d = d + wobble * noise(rng, (size, size), size / 5, size / 5, ("nearest", "nearest"))
    return lines[np.clip(d, 0, len(lines) - 1).astype(int)]


def coin_relief(size):
    """Relief of the coin in micrometres: beads inside the rim, two sprigs and three waves, worn low.
    Drawn for this model. It follows no real coin and bears no head, number or letter."""
    yy, xx = np.mgrid[0:size, 0:size]
    mm = FACES["coin"][3] / size
    x, y = (xx - size / 2 + 0.5) * mm, (size / 2 - 0.5 - yy) * mm
    rr, th = np.hypot(x, y), np.arctan2(y, x)
    step = TAU / 96
    off = th - np.round(th / step) * step
    h = 26 * np.exp(-((np.hypot(rr * np.sin(off), rr * np.cos(off) - 10.75) / 0.2) ** 2))
    for side in (1, -1):
        for k, deg in enumerate(np.arange(-78, 46, 9.0)):
            for lean in (-1, 1):
                at = np.radians(deg + 4.5 * (lean > 0))
                # Along the sprig, upwards, each leaf turned a little away from it.
                cx, cy = side * (8.0 + 0.62 * lean) * np.cos(at), (8.0 + 0.62 * lean) * np.sin(at)
                way = at + np.pi / 2 - lean * 0.5
                ax, ay = side * np.cos(way), np.sin(way)
                u, v = (x - cx) * ax + (y - cy) * ay, -(x - cx) * ay + (y - cy) * ax
                long, wide = 0.95 - 0.02 * k, 0.36 - 0.006 * k
                leaf = 1 - (u / long) ** 2 - (v / (wide * np.clip(1 - 0.45 * u / long, 0.2, 2))) ** 2
                h = np.maximum(h, 34 * np.clip(leaf, 0, 1) ** 0.6 - 9 * np.exp(-((v / 0.05) ** 2)) * (leaf > 0))
        bend = np.degrees(np.arctan2(y, side * x))
        h = np.maximum(h, 13 * np.exp(-(((rr - 8.0) / 0.1) ** 2)) * ((bend > -84) & (bend < 42) & (side * x > 0)))
    for k in (-1, 0, 1):
        reach = 4.3 - 0.5 * abs(k)
        line = y - 1.5 * k - 0.36 * np.sin(x * TAU / 2.9 + k * 1.3)
        h = np.maximum(h, 22 * np.exp(-((line / 0.17) ** 2)) * np.clip((reach - np.abs(x)) / 1.2, 0, 1))
    # Years in pockets have flattened what stands out.
    return gaussian_filter(30 * (1 - np.exp(-h / 20)), 0.9), rr


def face_fields(name, rng):
    _, _, n, mm = FACES[name]
    shape = (n, n)
    (color, rough, metal) = FINISH[name]
    tint = np.ones((*shape, 3))
    r = np.full(shape, float(rough))
    m = np.full(shape, float(metal))
    h = np.zeros(shape)
    if name == "section":
        # Polyethylene cut with a fine blade: shallow arcs, smeared a little, no shine.
        yy, xx = np.mgrid[0:n, 0:n]
        rr = np.hypot(xx - n / 2 + 0.5, yy - n / 2 + 0.5) * mm / n
        marks = arcs(rng, n, 3800, 0.8, 3)
        broad = arcs(rng, n, 3800, 14, 5)
        strength = 0.6 + 0.4 * np.clip(noise(rng, shape, 120, 120, ("nearest", "nearest")), -1, 1.5)
        h = 1.5 * marks * strength + 6 * broad + 5 * noise(rng, shape, 60, 60, ("nearest", "nearest"))
        tint *= (1 + 0.004 * marks * strength + 0.004 * broad)[..., None]
        # The copper shines through the thin edge next to it, and the rim takes light from the side.
        near = np.exp(-np.clip(rr - 3.9, 0, None) / 0.5)[..., None]
        tint *= 1 - near * np.array([0.05, 0.13, 0.2])
        rim = np.exp(-np.clip(8.5 - rr, 0, None) / 0.7)[..., None]
        tint *= 1 + 0.035 * rim
        # The ring of copper, cut by the same blade.
        ring = np.clip((3.93 - rr) / 0.03, 0, 1)
        copper = np.array(FINISH["copper"][0]) / np.array(color)
        tint = tint * (1 - ring[..., None]) + ring[..., None] * copper * (1.04 + 0.02 * marks[..., None])
        m = ring
        r = r + 0.03 * marks - ring * 0.22
    elif name == "coin":
        h, rr = coin_relief(n)
        edge = ("nearest", "nearest")
        low = np.clip((gaussian_filter(h, 5) - h) / 9, 0, 1) + 0.5 * np.exp(-(((rr - 11.5) / 0.16) ** 2))
        high = np.clip(h / 26, 0, 1)
        cloud = noise(rng, shape, 46, 46, edge)
        # Dirt stays in the corners, and what stands out is rubbed bright.
        tint *= 1 - low[..., None] * np.array([0.3, 0.34, 0.42])
        tint *= (1 + 0.06 * high + 0.012 * cloud)[..., None]
        tint *= 1 - 0.03 * np.clip(cloud, 0, 1)[..., None] * np.array([0, 0.3, 1])
        h = h + scratches(rng, shape, 110, (10, 110), 0.8, 2.6) + scratches(rng, shape, 110, (10, 110), 0.8, 2.6).T
        h += 2 * noise(rng, shape, 14, 14, edge)
        r += 0.04 * cloud + 0.14 * low - 0.06 * np.maximum(high, rr > 11.7)
    elif name == "cut":
        # Sheared and ground steel.
        marks = arcs(rng, n, 1400, 0.6, 1.5)
        broad = arcs(rng, n, 1400, 6, 3)
        h = 0.8 * marks
        tint *= (1 + 0.025 * marks + 0.012 * broad)[..., None]
        r += 0.03 * marks
    elif name == "torn":
        h = 30 * noise(rng, shape, 2.2, 2.2, ("nearest", "nearest")) + 30 * noise(rng, shape, 7, 7, ("nearest", "nearest"))
        tint *= (1 + 0.16 * noise(rng, shape, 3, 3, ("nearest", "nearest")))[..., None]
        r += 0.12 * noise(rng, shape, 6, 6, ("nearest", "nearest"))
    elif name == "plain":
        h = 3 * noise(rng, shape, 5, 5, ("nearest", "nearest"))
    return h, tint, r, m, color


def atlas():
    """Draws the three maps of 2048 px."""
    rng = np.random.default_rng(1858)
    base = np.full((SIZE, SIZE, 3), 128.0)
    orm = np.zeros((SIZE, SIZE, 3))
    orm[..., 0] = 255
    orm[..., 1] = 128
    normal = np.zeros((SIZE, SIZE, 3), np.uint8)
    normal[:] = (128, 128, 255)

    def put(rows, cols, fields, px_x, px_y, wrap):
        h, tint, r, m, color = fields
        mode = "wrap" if wrap else "edge"
        p = np.pad(h, ((1, 1), (1, 1)), mode=mode)
        # Micrometres to slopes; rows run down, v runs up.
        du = (p[1:-1, 2:] - p[1:-1, :-2]) / 2 * px_x / 1000
        dv = -(p[2:, 1:-1] - p[:-2, 1:-1]) / 2 * px_y / 1000
        normal[rows, cols] = f.normal_image(du, dv)
        base[rows, cols] = np.clip(tint * np.array(color), 0, 255)
        # Without the finest grain: it would double the size of this map and nobody sees it.
        orm[rows, cols, 1] = np.clip(gaussian_filter(r, (0.8, 2.0), mode="wrap" if wrap else "nearest"), 0.08, 1) * 255
        orm[rows, cols, 2] = np.clip(m, 0, 1) * 255

    for name, (top, rows, along, around) in BANDS.items():
        put(slice(top, top + rows), slice(None), band_fields(name, rng), SIZE / along, rows / around, True)
        # A margin that continues the band, so that smaller versions do not mix neighbours.
        for a in (base, orm, normal):
            a[top - 4 : top] = a[top + rows - 4 : top + rows] if top >= 4 else a[top : top + 1]
            a[top + rows : top + rows + 4] = a[top : top + 4]
    for name, (x, y, n, mm) in FACES.items():
        put(slice(y, y + n), slice(x, x + n), face_fields(name, rng), n / mm, n / mm, False)
    return f.material(
        "subsea",
        base=f.image("subsea-base", np.uint8(np.round(base))),
        normal=f.image("subsea-normal", normal),
        orm=f.image("subsea-orm", np.uint8(np.round(orm))),
    )


def band_uv(name, along, around):
    """`along` in metres, `around` as a share of the way round (0 to 1 is one height of the band)."""
    top, rows, length, _ = BANDS[name]
    return np.stack([np.asarray(along) / MM / length, 1 - (top + np.asarray(around) * rows) / SIZE], -1)


def face_uv(name, a, b):
    """`a` to the right and `b` up, in metres from the middle of the square."""
    x, y, n, mm = FACES[name]
    if name in ("plain", "torn"):
        # Larger things fold back into the square instead of reaching into its neighbours.
        a, b = (np.abs((np.asarray(q) / MM / mm + 0.46) % 1.84 - 0.92) * mm * MM - 0.46 * mm * MM for q in (a, b))
    else:
        assert max(np.abs(a).max(), np.abs(b).max()) / MM / mm < 0.503, name
    return np.stack([(x + n * (0.5 + np.asarray(a) / MM / mm)) / SIZE, 1 - (y + n * (0.5 - np.asarray(b) / MM / mm)) / SIZE], -1)


# ── Shapes ─────────────────────────────────────────────────────────────────────
class Shape:
    """Collects grids of points with normals, texture coordinates and shade."""

    def __init__(self):
        self.p, self.n, self.t, self.c, self.faces, self.count = [], [], [], [], [], 0

    def grid(self, p, n, t, c, flip=False):
        """Rows × columns of points; neighbours become faces, seen from where the normals point."""
        rows, cols = p.shape[:2]
        # Within one repeat of the band, or the coordinates could not be stored in few bits.
        t = np.array(t, float)
        t[..., 0] -= np.floor(t[..., 0].min() + 1e-9)
        t[..., 0] -= max(0.0, t[..., 0].max() - 1)
        assert t[..., 0].min() > -1e-6, f"longer than its band: {t[..., 0].min():.3f}"
        c = np.broadcast_to(np.asarray(c, float), (rows, cols, 3)) if np.ndim(c) != 2 else np.repeat(np.asarray(c)[..., None], 3, -1)
        i = np.arange(rows * cols).reshape(rows, cols) + self.count
        q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        # Winding follows the normals, whatever way the grid was laid.
        flat = p.reshape(-1, 3)
        k = q - self.count
        a = np.cross(flat[k[:, 2]] - flat[k[:, 0]], flat[k[:, 3]] - flat[k[:, 1]])
        s = (a * n.reshape(-1, 3)[k].mean(1)).sum(1) < 0
        q[s] = q[s][:, ::-1]
        self.faces += [tuple(dict.fromkeys(r)) for r in q.tolist() if True]
        for store, value in ((self.p, p), (self.n, n), (self.t, t), (self.c, c)):
            store.append(np.asarray(value, float).reshape(rows * cols, -1))
        self.count += rows * cols
        return self

    def build(self, name, mat):
        p, n, t, c = (np.vstack(x) for x in (self.p, self.n, self.t, self.c))
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        # Points that meet at a seam become the same number, or rounding would open cracks there.
        p = np.round(p, 9)
        # Faces that have shrunk to a line at the middle of a disc are left out.
        good = []
        for q in self.faces:
            key, seen = [], set()
            for v in q:
                k = tuple(np.round(p[v] * 1e8).astype(np.int64))
                if k not in seen:
                    seen.add(k)
                    key.append(v)
            if len(key) > 2:
                good.append(tuple(key))
        # Blender is x east, y north, z up; the exporter turns it back.
        turn = lambda a: np.column_stack([a[:, 0], -a[:, 2], a[:, 1]])  # noqa: E731
        ob = f.mesh_object(name, turn(p), good, mat, t, turn(n))
        layer = ob.data.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("color", np.column_stack([np.clip(c, 0, 1), np.ones(len(c))]).ravel())
        ob.data.color_attributes.active_color = layer
        ob.data.color_attributes.render_color_index = ob.data.color_attributes.find("shade")
        return ob


def angles(sides):
    return np.linspace(0, TAU, sides + 1)


def out(a):
    """Unit vectors away from the axis."""
    return np.stack([np.zeros_like(a), np.cos(a), np.sin(a)], -1)


X = np.array([1.0, 0, 0])


def rounded_edge(radius, front, bevel, steps, inward=1):
    """Radius, x, and normal (radial, axial) of a rounded edge, from the side to the cut face."""
    t = np.linspace(0, np.pi / 2, steps + 1)
    r = radius - inward * bevel * (1 - np.cos(t))
    x = front - bevel * (1 - np.sin(t))
    return r, x, inward * np.cos(t), np.sin(t)


def pipe(shape, outer, inner, back, front, sides, rings, bevel, steps, band, face, tint=(1, 1, 1), side_tint=None, turns=1, wave=None, inside=None, depth=None):
    """A tube with a clean cut: outer surface, rounded edges, cut face, inner surface."""
    a = angles(sides)
    side_tint = side_tint if side_tint is not None else tint
    xs = np.linspace(back, front - bevel, rings + 1)
    r = np.full((len(xs), len(a)), outer)
    if wave is not None:
        r = r + wave(xs[:, None], a[None, :])
    p = out(a)[None] * r[..., None] + xs[:, None, None] * X
    n = np.broadcast_to(out(a), p.shape)
    # A band that covers a part of the way round is used several times, piece by piece.
    part = sides // turns
    for k in range(turns):
        w = slice(k * part, (k + 1) * part + 1)
        u = np.repeat(np.linspace(0, 1, part + 1)[None], len(xs), 0)
        shape.grid(p[:, w], n[:, w], band_uv(band, np.repeat(xs[:, None], part + 1, 1), u), side_tint)
    # The edge follows the surface, also where that is uneven.
    last = r[-1]
    r0, x0, nr, nx = rounded_edge(0, front, bevel, steps)
    p = out(a)[None] * (last[None] + r0[:, None])[..., None] + x0[:, None, None] * X
    n = out(a)[None] * nr[:, None, None] + nx[:, None, None] * X
    uv = face_uv(face, p[..., 2], p[..., 1]) if steps else None
    shape.grid(p, n, uv, np.asarray(tint) * 0.97)
    hole = inner + bevel * 0.6 if inner else 0
    ring = np.stack([last - bevel, np.full(len(a), hole)])
    p = out(a)[None] * ring[..., None] + front * X
    shape.grid(p, np.broadcast_to(X, p.shape), face_uv(face, p[..., 2], p[..., 1]), tint)
    if inner:
        r1, x1, nr, nx = rounded_edge(inner, front, bevel * 0.6, steps, -1)
        p = out(a)[None] * r1[:, None, None] + x1[:, None, None] * X
        n = out(a)[None] * nr[:, None, None] + nx[:, None, None] * X
        shape.grid(p, n, face_uv(face, p[..., 2], p[..., 1]), np.asarray(tint) * 0.85)
        end = back if depth is None else front - depth
        xs = np.linspace(end, front - bevel * 0.6, 7)
        p = out(a)[None] * inner + xs[:, None, None] * X
        dark = np.clip(np.exp(-(front - xs) / (inner * 2.2)), 0.04, 1)
        c = np.asarray(inside if inside is not None else tint)[None, None] * dark[:, None, None] * np.ones((1, len(a), 1))
        shape.grid(p, np.broadcast_to(-out(a), p.shape), band_uv(band, np.repeat(xs[:, None], len(a), 1), np.repeat(a[None] / TAU, len(xs), 0)), c)


def back_face(shape, outer, inner, back, sides, face, tint):
    a = angles(sides)
    ring = np.array([outer, inner])
    p = out(a)[None] * ring[:, None, None] + back * X
    shape.grid(p, np.broadcast_to(-X, p.shape), face_uv(face, p[..., 2], p[..., 1]), tint)


def wire(shape, radius, at, start, lay, back, front, sides, rings, bevel, steps, band, rng, face="cut", tint=(1, 1, 1), end=(1, 1, 1), tilt=0.025, groove=0.2, shift=None, back_end=True):
    """A round wire on a helix, with a cut end of its own and dirt where it touches the next one.
    Without `back_end` only the cut end is made, for wires that are bedded up to their ends."""
    b = TAU / lay
    xs = np.linspace(back, front, rings + 1)
    phase = start + b * xs
    mid = out(phase) * at + xs[:, None] * X
    slope = b * at
    along = X + np.stack([np.zeros_like(phase), -np.sin(phase), np.cos(phase)], -1) * slope
    along /= np.linalg.norm(along, axis=1, keepdims=True)
    e1 = out(phase)
    e2 = np.cross(along, e1)
    a = angles(sides)
    nrm = np.cos(a)[None, :, None] * e1[:, None] + np.sin(a)[None, :, None] * e2[:, None]
    # The cut is a plane across the cable, not across the wire, a little different for each.
    lean = rng.normal(0, tilt, 2)
    p = mid[:, None] + radius * nrm
    tip = p[-1].copy()
    skew = ((tip - mid[-1]) * [0, lean[0], lean[1]]).sum(-1)
    # Slide the last ring along the wire until it lies in that plane.
    wanted = front - bevel + skew
    p[-1] += along[-1] * ((wanted - tip[:, 0]) / along[-1][0])[:, None]
    centre = mid[-1] + along[-1] * ((front - mid[-1][0]) / along[-1][0])
    # Exactly on the rounded edge that is made below, or a crack would stay open there.
    p[-1, :, 0] = front - bevel + ((p[-1] - centre) * [0, lean[0], lean[1]]).sum(-1)
    length = xs * np.sqrt(1 + slope**2)
    u0 = rng.uniform(0, 1) if shift is None else shift
    turn = rng.uniform(0, 1)
    ao = groove + (1 - groove) * np.clip(0.5 + 0.62 * np.cos(a), 0, 1) ** 0.9
    c = ao[None, :, None] * np.asarray(tint)[None, None]
    uv = band_uv(band, np.repeat(length[:, None], len(a), 1) + u0 * 0.02, np.repeat(a[None] / TAU + turn, len(xs), 0))
    # Around the band the texture must not leave its rows: keep it within one height by folding.
    top, rows, _, _ = BANDS[band]
    share = (1 - uv[..., 1]) * SIZE - top
    fold = np.abs((share / rows) % 2 - 1)
    uv[..., 1] = 1 - (top + fold * rows) / SIZE
    if back_end:
        shape.grid(p, nrm, uv, np.repeat(c, len(xs), 0))
    face_n = np.array([1.0, -lean[0], -lean[1]])
    face_n /= np.linalg.norm(face_n)
    spin = rng.uniform(0, TAU)
    off = rng.uniform(-1, 1, 2) * (3.9 * MM - radius)
    edge = p[-1]
    rel = edge - centre
    rel[:, 0] = 0
    t = np.linspace(0, np.pi / 2, steps + 1)
    k = 1 - bevel / radius * (1 - np.cos(t))
    ring = centre[None, None] + rel[None] * k[:, None, None]
    ring[..., 0] = front + (rel * [0, lean[0], lean[1]]).sum(-1)[None] * k[:, None] - bevel * (1 - np.sin(t))[:, None]
    n = nrm[-1][None] * np.cos(t)[:, None, None] + face_n * np.sin(t)[:, None, None]

    def cut_uv(q):
        d = q - centre
        x, y = d[..., 2], d[..., 1]
        return face_uv(face, x * np.cos(spin) - y * np.sin(spin) + off[0], x * np.sin(spin) + y * np.cos(spin) + off[1])

    shape.grid(ring, n, cut_uv(ring), np.asarray(end) * 0.86)
    disc = np.stack([ring[-1], np.broadcast_to(centre, ring[-1].shape)])
    shape.grid(disc, np.broadcast_to(face_n, disc.shape), cut_uv(disc), np.asarray(end) * rng.uniform(0.9, 1.04))
    if back_end:
        ring = np.stack([p[0], np.broadcast_to(mid[0], p[0].shape)])
        shape.grid(ring, np.broadcast_to(-X, ring.shape), cut_uv(ring - mid[0] + centre), np.asarray(end) * 0.7)


COMPOUND = (0.085, 0.078, 0.07)


def strand(name, level, groups, sleeve, piece, sides, rings, steps, mat, rng):
    """A layer of wires: one wire of each kind, which the viewer lays around the axis as often as
    the layout says, and the compound that fills the gaps between them."""
    parts = []
    for kind, g in groups:
        s = Shape()
        wire(s, g["radius"], g["at"], 0, WIRES["lay"], -piece, 0, sides, rings, g["radius"] * 0.09, steps, "wire", rng)
        parts.append(s.build(f"wire-{kind}{level}", mat))
    s = Shape()
    inner, outer, full = sleeve
    a = angles(max(12, sides * 2))
    flat = lambda q: face_uv("plain", np.zeros(q.shape[:2]), np.zeros(q.shape[:2]))  # noqa: E731
    xs = np.array([-piece + 0.0002, -0.0012, -0.0005, -0.0002, -0.00012])
    rs = np.array([outer, outer, outer * 0.7 + full * 0.3, full * 0.97, full])
    q = out(a)[None] * rs[:, None, None] + xs[:, None, None] * X
    s.grid(q, np.broadcast_to(out(a), q.shape), flat(q), COMPOUND)
    q = out(a)[None] * np.array([full, inner])[:, None, None] - 0.0001 * X
    s.grid(q, np.broadcast_to(X, q.shape), flat(q), COMPOUND)
    xs = np.array([-piece + 0.0002, -0.0001])
    q = out(a)[None] * inner + xs[:, None, None] * X
    s.grid(q, np.broadcast_to(-out(a), q.shape), flat(q), np.asarray(COMPOUND) * 0.4)
    return [*parts, s.build(name + level, mat)]


# ── Parts ──────────────────────────────────────────────────────────────────────
def uneven(x, a):
    """Departure of an extruded sheath from a true cylinder: a few hundredths of a millimetre."""
    return 0.00002 * np.sin(a * 2 + x * 31) + 0.000014 * np.sin(a * 3 - x * 83 + 1) + 0.000012 * np.sin(x * 190 + a)


def deep_water(level, mat, fine, steps):
    rng = np.random.default_rng(17)
    n = lambda k, least=6: max(least, int(round(k * fine / 2)) * 2)  # noqa: E731
    parts = []

    sheath = LAYERS["sheath"]
    s = Shape()
    pipe(s, sheath["outer"], sheath["inner"], -sheath["piece"], 0, n(96, 24), n(16, 5), 0.00022, steps, "pe", "section", turns=2, wave=uneven, inside=(0.92, 0.86, 0.78), depth=0.04)
    # What can be seen of the rest of the cable at the bottom of the empty sheath.
    a = angles(n(40, 12))
    p = out(a)[None] * np.array([sheath["inner"], 0])[:, None, None] - 0.0395 * X
    s.grid(p, np.broadcast_to(X, p.shape), face_uv("plain", p[..., 2] * 0.5, p[..., 1] * 0.5), (0.05, 0.045, 0.04))
    parts.append(s.build("sheath" + level, mat))

    c = LAYERS["conductor"]
    s = Shape()
    pipe(s, c["outer"] - 0.00001, c["inner"], -c["piece"], 0, n(76, 20), 2, 0.00006, steps, "copper", "section", inside=(0.8, 0.72, 0.68))
    back_face(s, c["outer"], c["inner"], -c["piece"], n(76, 20), "section", (0.8, 0.8, 0.8))
    parts.append(s.build("conductor" + level, mat))

    sides, rings = n(30, 7), n(18, 4)
    outer, thin, inner = WIRES["outer"], WIRES["thin"], WIRES["inner"]
    parts += strand("wires-outer", level, [("outer", outer), ("thin", thin)], (0.0025, 0.00315, 0.00352), LAYERS["wires-outer"]["piece"], sides, rings, steps, mat, rng)
    parts += strand("wires-inner", level, [("inner", inner)], (0.00118, 0.00205, 0.00248), LAYERS["wires-inner"]["piece"], sides, rings, steps, mat, rng)

    t = LAYERS["tube"]
    s = Shape()
    pipe(s, t["outer"], t["inner"], -t["piece"], 0, n(56, 12), 2, 0.00003, steps, "tube", "cut", inside=(0.7, 0.7, 0.7))
    back_face(s, t["outer"], t["inner"], -t["piece"], n(56, 12), "cut", (0.8, 0.8, 0.8))
    parts.append(s.build("tube" + level, mat))
    return parts


def linear(rgb):
    c = np.asarray(rgb) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def fibers(level, mat, gel_mat, fine, steps):
    n = lambda k, least=6: max(least, int(round(k * fine / 2)) * 2)  # noqa: E731
    F = LAYOUT["fibers"]
    piece = LAYERS["fibers"]["piece"]
    parts = []
    # One fiber on the axis, without colour. The viewer lays twelve of them where the layout says.
    s = Shape()
    a = angles(n(14, 5))
    # Closer together where they leave the gel and bend apart.
    xs = -piece + piece * np.linspace(0, 1, n(30, 10) + 1) ** 0.9
    flat = lambda q: face_uv("plain", np.zeros(q.shape[:2]), np.zeros(q.shape[:2]))  # noqa: E731
    p = out(a)[None] * F["radius"] + xs[:, None, None] * X
    s.grid(p, np.broadcast_to(out(a), p.shape), flat(p), (1, 1, 1))
    # The cut end: coating around, and the glass in it.
    for ring, tint in (((1, 0.52), (0.9, 0.9, 0.9)), ((0.52, 0), (0.72, 0.78, 0.8))):
        p = out(a)[None] * (np.array(ring) * F["radius"])[:, None, None]
        s.grid(p, np.broadcast_to(X, p.shape), flat(p), tint)
    parts.append(s.build("fiber" + level, mat))
    # The gel stands out a little in the middle where it was cut.
    g = LAYERS["gel"]
    s = Shape()
    a = angles(n(40, 12))
    xs = np.linspace(-g["piece"], -0.0001, 5)
    p = out(a)[None] * (g["outer"] - 0.00001) + xs[:, None, None] * X
    s.grid(p, np.broadcast_to(out(a), p.shape), face_uv("plain", np.zeros(p.shape[:2]), np.zeros(p.shape[:2])), (1, 1, 1))
    t = np.linspace(0, 1, 6)
    r = (g["outer"] - 0.00001) * np.cos(t * np.pi / 2)
    x = -0.0001 + 0.00016 * np.sin(t * np.pi / 2)
    p = out(a)[None] * r[:, None, None] + x[:, None, None] * X
    nr = np.cos(t * np.pi / 2) ** 3
    nn = out(a)[None] * nr[:, None, None] + X
    s.grid(p, nn, face_uv("plain", p[..., 2], p[..., 1]), (1, 1, 1))
    parts.append(s.build("gel" + level, gel_mat))
    return parts


def yarn(name, level, v, thick, per, rings, sides, mat, band=None):
    """A serving of yarn: one strand with its torn end, which the viewer lays side by side around
    the axis, and the surface below and inside it."""
    s = Shape()
    width = TAU / v["count"]
    across = np.linspace(0, 1, per + 1)
    bump = np.sin(np.pi * across) ** 0.55
    front = 0.0
    xs = np.linspace(-v["piece"], front, rings + 1)
    b = TAU / v["lay"]
    swell = 1 + 0.07 * np.sin(xs[:, None] * 240 + 2 * across) + 0.05 * np.sin(xs[:, None] * 610 + 1)
    r = v["outer"] - thick * (1 - bump[None] * 0.95 * swell)
    phase = (across - 0.5)[None] * width * 1.04 + b * xs[:, None]
    along = np.repeat(xs[:, None], per + 1, 1)
    along[-1] += 0.0005 * np.sin(across * 9 + 1) - 0.0004
    p = out(phase) * r[..., None] + along[..., None] * X
    dr = np.gradient(r, axis=1) / (width / per) / r
    tangent = np.stack([np.zeros_like(phase), -np.sin(phase), np.cos(phase)], -1)
    n = out(phase) - np.clip(dr, -1.4, 1.4)[..., None] * tangent
    # Wound steeply, it is far longer than the piece; the texture is stretched a little to fit.
    u = xs[:, None] * min(np.sqrt(1 + (b * v["outer"]) ** 2), 0.118 / v["piece"]) * np.ones_like(across)
    ao = np.repeat((0.35 + 0.65 * bump)[None], len(xs), 0)
    s.grid(p, n, band_uv("yarn", u, np.repeat((0.02 + 0.96 * across)[None], len(xs), 0)), ao)
    ring = np.stack([p[-1], out(phase[-1]) * v["inner"] + (front - 0.0006) * X])
    uv = face_uv("torn", (ring[..., 2] - ring[..., 2].mean()) * 0.9, (ring[..., 1] - ring[..., 1].mean()) * 0.9)
    s.grid(ring, np.broadcast_to(X, ring.shape), uv, (1.2, 1.15, 1.1))
    strand_ob = s.build(f"yarn-{name}{level}", mat)
    s = Shape()
    a = angles(sides)
    xs = np.linspace(-v["piece"], front - 0.0006, 5)
    q = out(a)[None] * v["inner"] + xs[:, None, None] * X
    dark = np.clip(np.exp(-(front - xs) / 0.02), 0.1, 1)
    flat = face_uv("torn", np.zeros(q.shape[:2]), np.zeros(q.shape[:2]))
    s.grid(q, np.broadcast_to(-out(a), q.shape), flat, dark[:, None, None] * np.ones((1, len(a), 3)))
    if band:
        band(s)
    return [strand_ob, s.build(name + level, mat)]


def shallow_water(level, mat, fine, steps):
    rng = np.random.default_rng(46)
    n = lambda k, least=6: max(least, int(round(k * fine / 2)) * 2)  # noqa: E731
    A = ARMORED["layers"]
    parts = []
    per = 6 if fine == 1 else 5 if fine > 0.5 else 4
    # A smooth band holds the yarn together where it was cut.
    v = A["armored-serving"]
    band = lambda s: pipe(s, v["outer"] + 0.00035, v["inner"] + 0.0002, -0.0075, 0.0004, n(72, 20), 1, 0.0003, steps, "pe", "plain", tint=(0.016, 0.015, 0.015), side_tint=(0.016, 0.015, 0.015), inside=(0.01, 0.01, 0.01), wave=lambda x, a: 0.00012 * np.sin(a * 3 + x * 500) + 0.00008 * np.sin(a * 7 - x * 900))  # noqa: E731
    parts += yarn("armored-serving", level, v, 0.0009, per, n(100, 18), n(56, 16), mat, band)
    for name in ("armored-wires-outer", "armored-wires-inner"):
        w = A[name]
        s = Shape()
        wire(s, w["radius"], w["at"], 0, w["lay"], -w["piece"], 0, n(32, 8), n(12, 3), w["radius"] * 0.07, steps, "galvanised", rng, end=(1.0, 1.0, 0.99), tilt=0.04, groove=0.12)
        parts.append(s.build(name.replace("wires", "wire") + level, mat))
        # Compound between the wires.
        s = Shape()
        pipe(s, w["at"] + w["radius"] * 0.5, w["at"] - w["radius"] * 0.6, -w["piece"] + 0.0004, -0.0011, n(60, 16), 1, 0.0003, 1, "pe", "torn", tint=(0.8, 0.75, 0.7), side_tint=(0.03, 0.028, 0.026), inside=(0.03, 0.028, 0.026))
        parts.append(s.build(name + level, mat))
    parts += yarn("armored-bedding", level, A["armored-bedding"], 0.0006, per, n(40, 8), n(60, 16), mat)
    return parts


def armored_core(level, mat, fine, steps):
    """The deep-water cable as the armoured one contains it: whole, with its cut face."""
    rng = np.random.default_rng(18)
    n = lambda k, least=6: max(least, int(round(k * fine / 2)) * 2)  # noqa: E731
    v = ARMORED["layers"]["armored-core"]
    s = Shape()
    pipe(s, v["outer"], LAYERS["sheath"]["inner"], -v["piece"], 0, n(64, 20), 1, 0.00022, steps, "pe", "section", turns=2, depth=0.002)
    c = LAYERS["conductor"]
    pipe(s, c["outer"] - 0.00001, c["inner"], -0.002, 0, n(40, 18), 1, 0.00005, 1, "copper", "section")
    for g in (WIRES["outer"], WIRES["thin"], WIRES["inner"]):
        for i in range(g["count"]):
            wire(s, g["radius"], g["at"], np.radians(g["turn"]) + TAU * i / g["count"], WIRES["lay"], -0.0012, rng.uniform(-0.00005, 0), n(12, 6), 1, g["radius"] * 0.09, 1, "wire", rng, back_end=False)
    pipe(s, 0.0037, 0.00118, -0.001, -0.00009, n(28, 12), 1, 0.0001, 1, "pe", "plain", tint=COMPOUND)
    t = LAYERS["tube"]
    pipe(s, t["outer"], t["inner"], -0.001, 0, n(32, 10), 1, 0.00003, steps, "tube", "cut")
    a = angles(n(20, 8))
    p = out(a)[None] * np.array([t["inner"], 0])[:, None, None] - 0.0001 * X
    s.grid(p, np.broadcast_to(X, p.shape), face_uv("plain", np.zeros(p.shape[:2]), np.zeros(p.shape[:2])), (0.5, 0.52, 0.5))
    for (y, z), tint in zip(np.array(LAYOUT["fibers"]["places"]), LAYOUT["fibers"]["tints"]):
        a = angles(n(8, 5))
        p = np.array([0, y, z]) + out(a)[None] * np.array([LAYOUT["fibers"]["radius"], 0])[:, None, None]
        s.grid(p, np.broadcast_to(X, p.shape), face_uv("plain", np.zeros(p.shape[:2]), np.zeros(p.shape[:2])), linear([int(tint[k : k + 2], 16) for k in (1, 3, 5)]))
    return s.build("armored-core" + level, mat)


def pencil(level, mat, fine, steps):
    """Six-sided, sharpened: where the cone meets the flats, the paint ends in its usual arcs."""
    P = LAYOUT["pencil"]
    flat = P["across"] / 2
    n = max(24, int(72 * fine / 6) * 6)
    a = angles(n)
    sector = np.mod(a + np.pi / 6, np.pi / 3) - np.pi / 6
    hexagon = np.minimum(flat / np.cos(sector), flat * 1.13)
    half = np.tan(np.radians(10.5))
    edge = np.clip((np.abs(sector) - np.radians(26)) / np.radians(4), 0, 1)
    nrm = out(a - sector + np.sign(sector) * edge * np.radians(30))
    s = Shape()
    start = -hexagon / half
    xs = np.linspace(0, 1, 5)[:, None] * (start + P["length"])[None] - P["length"]
    paint = linear((196, 158, 92))
    p = out(a)[None] * hexagon[None, :, None] + xs[..., None] * X
    uv = band_uv("pe", xs * 0.6, np.repeat(a[None] / TAU, 5, 0))
    s.grid(p, np.broadcast_to(nrm, p.shape), uv, paint / linear(FINISH["pe"][0]))
    cone = out(a) * np.cos(np.arctan(half)) + X * np.sin(np.arctan(half))
    lead = 0.0011
    t = np.linspace(0, 1, 6)[:, None]
    r = hexagon[None] * (1 - t) + lead * t
    p = out(a)[None] * r[..., None] + (-r / half)[..., None] * X
    s.grid(p, np.broadcast_to(cone, p.shape), band_uv("wood", -r / half, np.repeat(a[None] / TAU, 6, 0) * 0.98), np.repeat((0.86 + 0.14 * np.minimum(1, (1 - t) * 8) * np.ones_like(r))[..., None], 3, -1))
    r = np.array([lead, lead * 0.6, 0.00028, 0.0002, 0.0001, 0])
    x = np.array([-lead / half, -lead * 0.6 / half, -0.00028 / half, -0.00115, -0.00102, -0.00098])
    p = out(a)[None] * r[:, None, None] + x[:, None, None] * X
    m = np.stack([cone, cone, cone, (cone + X) / 2, (cone + 4 * X) / 5, np.broadcast_to(X, cone.shape)])
    s.grid(p, m, band_uv("wire", np.repeat(x[:, None], n + 1, 1) * 3, np.repeat(a[None] / TAU, 6, 0) * 0.98), (0.085, 0.085, 0.09))
    ring = np.array([1.0, 0.16])
    for k, tint in ((ring, (0.62, 0.5, 0.36)), (np.array([0.16, 0]), (0.05, 0.05, 0.05))):
        p = out(a)[None] * (hexagon[None] * k[:, None] if k[0] == 1 else k[:, None] * flat * np.ones((1, n + 1)))[..., None] - P["length"] * X
        s.grid(p, np.broadcast_to(-X, p.shape), face_uv("plain", np.zeros(p.shape[:2]), np.zeros(p.shape[:2])), tint)
    return s.build("pencil" + level, mat)


def coin(level, mat, fine):
    """Lies flat: the middle of its lower side is at the origin. Milled edge, raised rim, quiet relief."""
    C = LAYOUT["coin"]
    R, T = C["diameter"] / 2, C["thickness"]
    s = Shape()
    teeth = 120
    per = 3
    n = teeth * per if fine == 1 else int(120 * fine)
    a = angles(n)
    up = lambda r, y: np.stack([r * np.cos(a), np.full_like(a, y) if np.ndim(y) == 0 else y, -r * np.sin(a)], -1)  # noqa: E731
    radial = up(1.0, 0.0)
    Y = np.array([0, 1.0, 0])
    groove = (0.00009 * (0.5 - 0.5 * np.cos(a * teeth)) if fine == 1 else 0) * np.ones_like(a)
    metal = face_uv("coin", np.zeros((2, n + 1)), np.full((2, n + 1), 0.0126))
    slope = np.sin(a * teeth) * (0.6 if fine == 1 else 0)
    side_n = radial + np.stack([-np.sin(a), 0 * a, -np.cos(a)], -1) * slope[:, None]
    soft = 0.00013
    p = np.stack([up(R - groove, soft), up(R - groove, T - soft)])
    shade = np.repeat((1 - 0.35 * groove / 0.00009)[None], 2, 0)
    s.grid(p, np.broadcast_to(side_n, p.shape), metal, shade)
    # Only the milled side needs so many points.
    n = min(n, 96)
    a = angles(n)
    radial = up(1.0, 0.0)
    # Radius, height below the top, and which way it faces (outwards, up): rounded edge, flat rim, hollow.
    rim = [(R, soft, 1, 0.3), (R - 0.00004, 0.00004, 0.7, 0.7), (R - soft, 0, 0.12, 1), (R - 0.00098, 0, -0.1, 1)]
    hollow = [(R - 0.0012, 0.00006, -0.65, 0.8), (R - 0.00137, 0.00015, -0.3, 0.95), (R - 0.0016, 0.00016, 0, 1), (0, 0.00016, 0, 1)]
    for sign, y0, profile in ((1, T, rim + hollow), (-1, 0.0, [rim[0], rim[2], (0, 0, 0, 1)])):
        p = np.stack([up(q[0], y0 - sign * q[1]) for q in profile])
        nn = np.stack([radial * q[2] + Y * sign * q[3] for q in profile])
        s.grid(p, nn, face_uv("coin", p[..., 0], -p[..., 2] * sign), (1, 1, 1))
    return s.build("coin" + level, mat)


def magnified(level, mat, fine, steps):
    """One fiber, a hundred times its size, with the coating stripped from its end."""
    F = LAYOUT["fiber"]
    k = F["model"]
    coat, glass, core = (F[x] / 2 * k for x in ("coating", "cladding", "core"))
    n = lambda q, least=6: max(least, int(round(q * fine / 2)) * 2)  # noqa: E731
    rng = np.random.default_rng(125)
    length = F["length"] * 1e-6 * k
    strip = F["bare"] * 1e-6 * k
    parts = []
    # Coating: soft acrylate, stripped with a tool that leaves a clean edge.
    s = Shape()
    a = angles(n(96, 24))
    xs = np.concatenate([np.linspace(-length, -strip - 0.03, 10), np.linspace(-strip - 0.024, -strip - 0.0014, 6)])
    p = out(a)[None] * coat + xs[:, None, None] * X
    tint = np.ones(3)  # the viewer gives every coating its color
    uv = face_uv("plain", np.repeat((0.003 * np.sin(a))[None], len(xs), 0), np.repeat((0.003 * np.sin(xs * 60))[:, None], len(a), 1))
    s.grid(p, np.broadcast_to(out(a), p.shape), uv, tint)
    t = np.linspace(0, 1, 7)
    prof = np.column_stack([coat - 0.0011 * (1 - np.cos(np.minimum(1, t * 2) * np.pi / 2)) - (coat - glass - 0.0011) * np.clip(t * 2 - 1, 0, 1), 0.0014 * np.sin(np.minimum(1, t * 2) * np.pi / 2) - 0.0009 * np.clip(t * 2 - 1, 0, 1) ** 2])
    p = np.stack([out(a) * r + (-strip - 0.0014 + x) * X for r, x in prof])
    nn = np.stack([out(a) * np.cos(q) + X * np.sin(q) for q in (0, 0.5, 1.0, 1.4, 1.4, 1.35, 1.3)])
    mix = np.linspace(0, 1, 7)[:, None, None]
    inner = np.array([0.82, 0.83, 0.8])  # the soft layer inside is clear, only the outside is dyed
    s.grid(p, nn, face_uv("plain", np.zeros(p.shape[:2]), np.zeros(p.shape[:2])), (tint * (1 - mix**2) + inner * 0.7 * mix**2) * np.ones((1, n(96, 24) + 1, 1)))
    parts.append(s.build("magnified-coating" + level, mat))
    for name, r, sides in (("magnified-cladding", glass, n(80, 24)), ("magnified-core", core, n(32, 10))):
        s = Shape()
        a = angles(sides)
        xs = np.concatenate([np.linspace(-length, -strip, 6), np.linspace(-strip * 0.9, -0.00012, 8)])
        p = out(a)[None] * r + xs[:, None, None] * X
        uv = face_uv("glass", np.zeros(p.shape[:2]), np.zeros(p.shape[:2]))
        s.grid(p, np.broadcast_to(out(a), p.shape), uv, (1, 1, 1))
        rings = np.array([r, r - 0.00008, r * 0.5, 0]) if name.endswith("cladding") else np.array([r, r * 0.9, 0])
        depth = np.array([-0.00012, 0, 0, 0]) if name.endswith("cladding") else np.array([-0.00012, 0.00002, 0.00002])
        p = out(a)[None] * rings[:, None, None] + depth[:, None, None] * X
        nn = np.broadcast_to(X, p.shape).copy()
        nn[0] += out(a)
        s.grid(p, nn, face_uv("glass", p[..., 2], p[..., 1]), (1, 1, 1))
        parts.append(s.build(name + level, mat))
    return parts


def main():
    f.reset()
    mat = atlas()
    gel = f.material("gel", (0.80, 0.83, 0.80), 0.18, 0)
    gel.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.42
    gel.surface_render_method = "BLENDED"
    parts = []
    for level, (fine, steps) in LEVELS.items():
        parts += deep_water(level, mat, fine, steps)
        parts += fibers(level, mat, gel, fine, steps)
        parts += shallow_water(level, mat, fine, steps)
        # These have no coarsest version: small devices take the middle one.
        if level != "-low":
            parts.append(armored_core(level, mat, fine, steps))
            parts.append(pencil(level, mat, fine, steps))
            parts.append(coin(level, mat, fine))
            parts += magnified(level, mat, fine, steps)
    sys.path.insert(0, str(f.ROOT / "scripts/assets"))
    path = f.WORK / "subsea.glb"
    for ob in bpy.context.scene.objects:
        ob.select_set(ob in parts)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_image_format="AUTO",
        export_tangents=False,
        export_animations=False,
        export_extras=False,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=False,
    )
    total = {}
    for o in parts:
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        level = next((x for x in ("-mid", "-low") if o.name.endswith(x)), "full")
        total.setdefault(level, {})[o.name] = tris
    for level, tris in total.items():
        print(level, sum(tris.values()), tris)
    print(f"{path.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
