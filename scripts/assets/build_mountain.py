"""The cabin in the mountains of "Beyond the reach of cables": land, trees, house, terminal, room.

The land is real: the northern Selkirk Mountains in Canada, in true height, from the Terrain Tiles;
glaciers, lakes and zones of vegetation from the open map data of British Columbia. Gullies, rocks and
everything smaller than about 24 m are invented, and so is the cabin: no building stands there.
Reasons, sources, what was compared and what is simplified: research/part-06/modelling-mountain.md.
Places, pivots and views: src/lib/remote/layout/mountain.json, which this script writes.

Frame: metres, x east, y up, z south; origin on the ground in the middle of the cabin, with the
curve of the Earth included. Parts, with `-mid` and `-low` where they differ:
  land-near, land, land-far, land-rim   one surface in four rings, 0.6, 7.4, 26 and 100 km wide
  water                                 the small lakes
  land-turf                             grass and heath near the camera's way, a layer with gaps just above the land
  land-crowns                           the same picture, thirty times as large: the forest of the far slopes
  fir-*, rock-*, shrub-*, tuft*         the kit, drawn at the `places` of the layout
  cabin, cabin-inside, cut-south, …     the house; `terminal` on its mast; the corner with the router

Input: data/raw/remote/terrain-outlines.json, made by scripts/data/fetch_bc_terrain.py, and the heights in
.work/part-06/mountain/dem, which are not committed and come from scripts/data/fetch_heights.py.
Run:  .venv/bin/python scripts/assets/build_mountain.py && node scripts/assets/optimize.mjs mountain
      --land builds only the land again, --layout only the layout; heights are kept in a cache.
"""

import json
import math
import pathlib
import subprocess
import sys

import numpy as np
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter, map_coordinates, spline_filter

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import forge as f  # noqa: E402

BASE = f.ROOT / ".work/part-06/mountain"
CACHE = BASE / "cache"
LAYOUT = f.ROOT / "src/lib/remote/layout/mountain.json"

LAT, LON, SEA = 51.5978, -117.9525, 2073.0
R = 6_371_000.0
KZ = math.radians(1) * R
KX = KZ * math.cos(math.radians(LAT))
#: Middle of the mapped section in this frame.
SECTION = (863.0, -1357.0)
SUN = {"bearing": 205, "height": 28}
AMBIENT, DIRECT = 0.42, 1.0  # share of the sky and of the sun for which the shade is baked


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    """From a to b; colours may be single ones or whole pictures."""
    if np.ndim(t) == 2 and {np.ndim(a), np.ndim(b)} & {1, 3}:
        t = np.asarray(t)[..., None]
    return a + (b - a) * t


def linear(rgb):
    c = np.asarray(rgb, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def display(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def answer(picture, share):
    """Neutral tone mapping takes the same amount from all three channels, so that dark colours come
    out darker and more vivid than painted. This adds the share of it that the picture asks for."""
    c = linear(picture)
    low = c.min(-1, keepdims=True)
    return 255 * display(c + share * (np.where(low < 0.04, np.sqrt(low / 6.25), low + 0.04) - low))


# ── Noise ────────────────────────────────────────────────────────────────────
TILE = spline_filter(np.random.default_rng(1).normal(0, 1, (256, 256)).astype(np.float32), 3, mode="grid-wrap")
TILE /= 1.0


def noise(x, z, wave, seed):
    """Smooth noise with a spread of about 1 whose bumps are `wave` metres apart."""
    r = np.random.default_rng(seed * 7919 + 13)
    a, ou, ov = r.uniform(0, 2 * np.pi), *r.uniform(0, 256, 2)
    u = (x * math.cos(a) - z * math.sin(a)) / wave * 2 + ou
    v = (x * math.sin(a) + z * math.cos(a)) / wave * 2 + ov
    return map_coordinates(TILE, [v % 256, u % 256], order=3, prefilter=False, mode="grid-wrap", output=np.float32)


def fbm(x, z, wave, least, seed, gain=0.5):
    """Octaves from `wave` down to `least` metres."""
    out, a, total, k = 0.0, 1.0, 0.0, 0
    while wave >= least:
        out = out + a * noise(x, z, wave, seed + k)
        total += a * a
        a, wave, k = a * gain, wave / 2.03, k + 1
    return out / math.sqrt(total) if total else np.zeros(np.shape(x), np.float32)


# ── Elevations ───────────────────────────────────────────────────────────────
DEM = {}


def tiles(x, z, zoom, order=1):
    if (zoom, order) not in DEM:
        h = np.load(BASE / f"dem/z{zoom}.npy")
        DEM[zoom, order] = (spline_filter(h, 3) if order == 3 else h, *map(int, (BASE / f"dem/z{zoom}.txt").read_text().split()))
    h, x0, y0 = DEM[zoom, order]
    n = 2**zoom
    lat, lon = LAT - z / KZ, LON + x / KX
    a = (lon + 180) / 360 * n
    b = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n
    return map_coordinates(h, [(b - y0) * 256 - 0.5, (a - x0) * 256 - 0.5], order=order, prefilter=False, mode="nearest", output=np.float32) - SEA


class Field:
    """Named rasters over a square or a rectangle of the plan; rows run south, columns east."""

    def __init__(self, x0, z0, width, depth, cell):
        self.x0, self.z0, self.cell = x0, z0, cell
        self.shape = (round(depth / cell), round(width / cell))
        x = x0 + (np.arange(self.shape[1], dtype=np.float32) + 0.5) * cell
        z = z0 + (np.arange(self.shape[0], dtype=np.float32) + 0.5) * cell
        self.x, self.z = np.meshgrid(x, z)
        self.maps = {}

    def at(self, name, x, z, order=1):
        key = (name, order)
        if order == 3 and key not in self.maps:
            self.maps[key] = spline_filter(self.maps[name], 3).astype(np.float32)
        a = self.maps[key if order == 3 else name]
        return map_coordinates(a, [(z - self.z0) / self.cell - 0.5, (x - self.x0) / self.cell - 0.5], order=order, prefilter=False, mode="nearest", output=np.float32)

    def raster(self, polygons):
        from PIL import Image, ImageDraw

        im = Image.new("L", self.shape[::-1], 0)
        d = ImageDraw.Draw(im)
        for outer, holes in polygons:
            at = lambda ring: [((x - self.x0) / self.cell, (z - self.z0) / self.cell) for x, z in ring]  # noqa: E731
            d.polygon(at(outer), fill=255)
            for h in holes:
                d.polygon(at(h), fill=0)
        return np.asarray(im, np.float32) / 255


def slopes(h, cell):
    """Steepness in radians and the two slopes."""
    dz, dx = np.gradient(h, cell)
    return np.arctan(np.hypot(dx, dz)), dx, dz


def water_flow(h, cell, power=1.6):
    """Area in square metres that drains through every cell, shared between all lower neighbours."""
    from scipy.sparse import coo_matrix, identity
    from scipy.sparse.linalg import spsolve_triangular

    n = h.size
    order = np.argsort(-h, axis=None, kind="stable")
    rank = np.empty(n, np.int32)
    rank[order] = np.arange(n, dtype=np.int32)
    rank = rank.reshape(h.shape)
    rows, cols, data, total = [], [], [], np.zeros_like(h)
    steps = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]
    weights = []
    for a, b in steps:
        src = (slice(max(0, -a), h.shape[0] - max(0, a)), slice(max(0, -b), h.shape[1] - max(0, b)))
        dst = (slice(max(0, a), h.shape[0] - max(0, -a)), slice(max(0, b), h.shape[1] - max(0, -b)))
        w = np.maximum((h[src] - h[dst]) / math.hypot(a, b), 0) ** power
        total[src] += w
        weights.append((src, dst, w))
    for src, dst, w in weights:
        keep = w > 0
        rows.append(rank[dst][keep])
        cols.append(rank[src][keep])
        data.append((w[keep] / total[src][keep]).astype(np.float32))
    matrix = identity(n, format="csr") - coo_matrix((np.concatenate(data), (np.concatenate(rows), np.concatenate(cols))), (n, n)).tocsr()
    area = spsolve_triangular(matrix.tocsr(), np.full(n, cell * cell), lower=True, unit_diagonal=True)
    return area[rank].astype(np.float32)


def outlines(kind, test=lambda k: True):
    d = json.loads((f.ROOT / "data/raw/remote/terrain-outlines.json").read_text())
    move = lambda ring: np.array(ring, float) + SECTION  # noqa: E731
    return [(move(p["ring"]), [move(h) for h in p["holes"]]) for p in d[kind] if test(p["kind"])]


def master():
    """Heights and covers of 22 × 22 km in cells of 10 m, with gullies that water would have made."""
    path = CACHE / "master.npz"
    m = Field(-10_000, -13_000, 22_000, 22_000, 10)
    if path.exists():
        m.maps = dict(np.load(path))
        return m
    x, z = m.x, m.z
    h = tiles(x, z, 12, 3)
    h = gaussian_filter(h, 1.0)
    steep = slopes(gaussian_filter(h, 2), m.cell)[0]
    wild = smooth(0.32, 0.85, steep)  # from 18 to 49 degrees
    edge = np.minimum.reduce([x - m.x0, m.x0 + 22_000 - x, z - m.z0, m.z0 + 22_000 - z])
    inner = smooth(300, 1500, edge)

    # Covers from the maps, with soft edges.
    ice = m.raster(outlines("glaciers"))
    inside = distance_transform_edt(ice > 0.5) * m.cell - distance_transform_edt(ice < 0.5) * m.cell
    inside = gaussian_filter(inside.astype(np.float32), 2.5)
    # Today's ice is smaller than on the map, most of all where it is low.
    shrink = 14 + 70 * smooth(2350 - SEA, 1950 - SEA, h) + 12 * fbm(x, z, 300, 60, 40)
    sx0, sz0 = SECTION[0] - 6000, SECTION[1] - 6000
    # Outside the mapped section ice lies where it lies inside it: high and not too steep.
    out = np.maximum.reduce([sx0 - x, x - sx0 - 12_000, sz0 - z, z - sz0 - 12_000])
    guess = (h + SEA - 2560 + 120 * fbm(x, z, 900, 200, 41)) * 0.6 - 90 * smooth(0.5, 0.8, steep)
    field = np.where(out > 0, mix(inside - shrink, guess, smooth(0, 500, out)), inside - shrink)
    m.maps["ice"] = smooth(-8, 10, field).astype(np.float32)
    ice = m.maps["ice"]

    lakes = m.raster(outlines("lakes"))
    m.maps["lake"] = gaussian_filter(lakes, 0.7)

    # Relief below the size of the tiles: rough where it is steep, never on ice.
    rough = wild * inner * (1 - ice)
    for wave, size, seed in ((170, 5.0, 1), (85, 3.6, 2), (42, 2.0, 3), (22, 1.0, 4)):
        h = h + rough * size * (1 - 1.35 * np.abs(noise(x, z, wave, seed)))
    for k in range(3):
        area = water_flow(h, m.cell)
        deep = np.clip(np.log10(area / 400) / 3.2, 0, 1) ** 1.2
        strength = inner * (1 - ice) * (smooth(0.35, 0.75, slopes(gaussian_filter(h, 3), m.cell)[0]) * 0.9 + 0.1 * smooth(0.15, 0.3, steep))
        h = h - (7.5, 6.0, 4.0)[k] * strength * gaussian_filter(deep, (0.9, 0.8, 0.6)[k])
        print(f"  gullies {k + 1}: up to {area.max() / 1e6:.1f} km2", flush=True)
    # Ice is smoother than rock, and broken where it goes over an edge.
    soft = gaussian_filter(h, 4)
    h = h + (soft - h) * ice * 0.85
    bend = np.clip((gaussian_filter(h, 6) - gaussian_filter(h, 14)) / 8, 0, 1)
    h = h + ice * smooth(0.22, 0.5, steep) * 2.2 * noise(x, z, 34, 8) * (0.35 + bend)
    for outer, holes in outlines("lakes"):
        ring = m.raster([(outer, holes)]) > 0.5
        if ring.any():
            level = np.percentile(h[ring], 25)
            near = distance_transform_edt(~ring) * m.cell
            h = np.where(ring, level - 0.6, np.where(near < 45, np.maximum(level + 0.1 + near * 0.02, mix(level + near * 0.12, h, smooth(0, 45, near))), h))
    m.maps["h"] = h.astype(np.float32)
    m.maps["flow"] = np.log10(water_flow(h, m.cell) / 100).astype(np.float32)
    # Zones, as map; the height decides outside the section and roughens the borders.
    park = m.raster(outlines("vegetation", lambda k: k.startswith("ESSF") and "p" in k.split(":")[0][4:]))
    alpine = m.raster(outlines("vegetation", lambda k: k.startswith("IMA")))
    line = 2035 - SEA + 60 * fbm(x, z, 500, 60, 50)
    by_height = 1 - smooth(-130, 60, h - line)
    mapped = gaussian_filter(1 - np.clip(park + alpine, 0, 1), 5)
    inside = 1 - smooth(-300, 0, out)
    m.maps["wood"] = mix(by_height, 0.35 * by_height + 0.65 * smooth(0.25, 0.75, mapped + 0.12 * fbm(x, z, 120, 30, 51)), inside).astype(np.float32)

    # How open the sky is, and where the sun of the story is hidden by another mountain.
    m.maps["sky"] = openness(h, m.cell)
    m.maps["sun"] = sunlight(h, m.cell)
    CACHE.mkdir(parents=True, exist_ok=True)
    np.savez(path, **{k: v for k, v in m.maps.items() if isinstance(k, str)})
    return m


def sunlight(h, cell, reach=5200, soft=0.035):
    """1 in the sun, 0 in the shadow of something else, with a soft border."""
    b, e = math.radians(SUN["bearing"]), math.radians(SUN["height"])
    sx, sz = math.sin(b), -math.cos(b)
    rows, cols = np.mgrid[0 : h.shape[0], 0 : h.shape[1]].astype(np.float32)
    least = np.full(h.shape, 1.0, np.float32)
    d = cell * 1.5
    while d < reach:
        other = map_coordinates(h, [rows + sz * d / cell, cols + sx * d / cell], order=1, mode="nearest", output=np.float32)
        least = np.minimum(least, (h + d * math.tan(e) - other) / d + 0.004)
        d *= 1.035
        d += cell * 0.4
    return smooth(-soft * 0.4, soft, least).astype(np.float32)


def openness(h, cell, ways=12, reach=2600):
    """Share of the sky that a point sees, from the horizon in some directions."""
    rows, cols = np.mgrid[0 : h.shape[0], 0 : h.shape[1]].astype(np.float32)
    total = np.zeros(h.shape, np.float32)
    for k in range(ways):
        a = 2 * np.pi * k / ways
        top = np.zeros(h.shape, np.float32)
        d = cell * 1.5
        while d < reach:
            other = map_coordinates(h, [rows + math.sin(a) * d / cell, cols + math.cos(a) * d / cell], order=1, mode="nearest", output=np.float32)
            np.maximum(top, (other - h) / d, out=top)
            d *= 1.6
        total += 1 - top / np.sqrt(1 + top * top)
    return total / ways


# ── The ground near the cabin ────────────────────────────────────────────────
HALF = (4.0, 3.0)  # of the cabin
#: From the porch down to the place where wood is cut, then up to the small lake that gives the water.
PATH = np.array([(-5.9, 1.6), (-8.5, 3.4), (-11.5, 8), (-12, 15), (-8, 26), (-6, 40), (-13, 58), (-9, 80), (6, 102), (10, 128), (28, 160), (30, 196), (52, 232), (60, 280), (84, 325), (90, 372), (112, 415), (124, 446)], float)  # fmt: skip
SIDE_PATH = np.array([(-8.5, 3.4), (-13, -1), (-15, -8), (-12.5, -13)], float)


def along(line, x, z):
    """Distance to a line, smoothed at its corners."""
    import shapely

    from scipy.spatial import cKDTree

    s = f.smooth(line, 3, closed=False)
    p = shapely.get_coordinates(s.interpolate(np.arange(0, s.length, 0.25)))
    return cKDTree(p).query(np.column_stack([x.ravel(), z.ravel()]), workers=-1)[0].reshape(x.shape).astype(np.float32)


def house(x, z):
    """Distance to the plan of the cabin with its porch."""
    dx = np.maximum(np.maximum(-5.6 - x, x - 4.15), 0)
    dz = np.maximum(np.abs(z) - 3.15, 0)
    return np.hypot(dx, dz)


def outcrop(x, z):
    """Where rock comes through the meadow: 0 to 1, in long backs that run with the layers."""
    u, v = x * 0.82 + z * 0.57, -x * 0.57 + z * 0.82
    a = noise(u / 2.6, v, 34, 61) + 0.6 * noise(u / 2.2, v, 15, 62) + 0.25 * noise(x, z, 6, 63)
    return smooth(0.85, 1.35, a + 0.25 * noise(x, z, 130, 64))


def stones(x, z, pitch, seed, share, size=(0.22, 0.5)):
    """Stones on a jittered grid: how much of one lies here, how high it stands, and its tone."""
    i, j = np.floor(x / pitch), np.floor(z / pitch)
    best = np.zeros(x.shape, np.float32)
    tone = np.zeros(x.shape, np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            p, q = i + a, j + b
            dice = [np.modf(np.abs(np.sin(p * 127.1 + q * 311.7 + seed * 17.3 + k * 74.7) * 43758.5453))[0] for k in range(6)]
            turn = dice[2] * 6.28
            dx, dz = x - (p + dice[0]) * pitch, z - (q + dice[1]) * pitch
            u = dx * np.cos(turn) + dz * np.sin(turn)
            v = (-dx * np.sin(turn) + dz * np.cos(turn)) * (1.1 + 0.8 * dice[3])
            r = pitch * (size[0] + (size[1] - size[0]) * dice[4] ** 2)
            d = (np.abs(u) ** 3 + np.abs(v) ** 3) ** (1 / 3) / r
            up = np.where(dice[5] < share, np.clip(1.25 - 1.25 * d, 0, 1), 0)
            tone = np.where(up > best, dice[3], tone)
            best = np.maximum(best, up)
    return smooth(0.03, 0.22, best).astype(np.float32), (np.minimum(best, 0.6) * pitch * 0.42).astype(np.float32), tone.astype(np.float32)


def thicket(x, z, tall, steep):
    """Where groups of trees stand in the open ground between forest and bare heights."""
    n = fbm(x, z, 60, 8, 150) + 0.5 * fbm(x, z, 22, 6, 151)
    return smooth(0.5, 1.3, n) * smooth(2290, 2080, tall) * smooth(0.62, 0.5, steep)


def curve(x, z):
    return (x * x + z * z) / (2 * R)


def height(m, x, z, least=1.0):
    """Metres above the origin: the master, with what is too small for it near the cabin."""
    x, z = np.asarray(x, np.float32), np.asarray(z, np.float32)
    far = np.hypot(x, z)
    h = m.at("h", x, z, 3)
    edge = np.minimum.reduce([x - m.x0, m.x0 + 22_000 - x, z - m.z0, m.z0 + 22_000 - z])
    if (edge < 900).any():
        wide = np.maximum(np.abs(x), np.abs(z))
        rim = mix(tiles(x, z, 12), tiles(x, z, 9), smooth(18_500, 21_000, wide))
        h = np.where(edge > 0, mix(rim, h, smooth(100, 900, edge)), rim)
    close = smooth(1500, 500, far)
    if close.any():
        steep = np.clip(m.at("steep", x, z), 0, 1)
        dry = close * (1 - m.at("ice", x, z)) * (1 - smooth(0.02, 0.4, m.at("lake", x, z)))
        detail = 0.0
        for wave, size in ((30, 0.5), (13, 0.26), (5.5, 0.10), (2.2, 0.045), (0.9, 0.022), (0.45, 0.011)):
            if wave > 2 * least:
                detail = detail + size * noise(x, z, wave, round(wave * 10)) * (1 + 2 * steep)
        rock = outcrop(x, z) if least < 8 else 0.0
        detail = detail + rock * (0.9 + 0.35 * noise(x, z, 7, 71) + 2.5 * smooth(0.3, 0.8, steep))
        if least < 1.5:
            track = np.minimum(along(PATH, x, z), along(SIDE_PATH, x, z)) if far.min() < 600 else 9.0
            detail = detail - 0.07 * (1 - smooth(0.2, 0.6, track))
        h = h + dry * detail * smooth(8, 26, house(x, z))
        # The ground on which the cabin stands is nearly level.
        h = mix(h, 0.02 * noise(x, z, 3, 90) - 0.012 * z + 0.01 * x, smooth(17, 3.5, house(x, z)))
    return h - curve(x, z)


# ── Colour ───────────────────────────────────────────────────────────────────
TONE = {
    k: linear(v)
    for k, v in {
        "rock": (116, 115, 109),
        "rock-dark": (76, 76, 74),
        "rock-light": (166, 157, 143),
        "rock-warm": (138, 121, 104),
        "lichen": (112, 114, 96),
        "scree": (140, 139, 132),
        "scree-dark": (100, 100, 95),
        "soil": (128, 111, 92),
        "soil-dry": (166, 149, 125),
        "grass": (166, 151, 108),
        "grass-green": (126, 124, 86),
        "heath": (98, 98, 72),
        "heath-red": (132, 98, 78),
        "brush": (102, 102, 74),
        "brush-gold": (134, 122, 86),
        "wood": (50, 58, 47),
        "wood-light": (72, 79, 60),
        "wood-dark": (30, 37, 32),
        "snow": (238, 240, 241),
        "firn": (214, 219, 222),
        "ice": (176, 190, 196),
        "ice-dirt": (136, 136, 132),
        "ice-crack": (104, 124, 134),
        "lake": (58, 78, 78),
        "shore": (122, 116, 102),
    }.items()
}


def strata(x, y, z, seed=0):
    """Layers of sediment that lean to the west; gives −1 to 1."""
    t = y + 0.42 * x - 0.16 * z + 14 * noise(x, z, 420, 70 + seed)
    line = np.random.default_rng(5 + seed).normal(0, 1, 4096)
    line = gaussian_filter(line, 1.0, mode="wrap") + 1.5 * gaussian_filter(line, 5, mode="wrap")
    line /= np.abs(line).max() * 0.6
    return np.interp((t / 6.0) % 4096, np.arange(4096), line).astype(np.float32), t


def paint(m, x, z, cell, mesh_normal=None):
    """Colour of the ground as it has to be multiplied with the light on the smooth mesh."""
    h = height(m, x, z, cell)
    far = np.hypot(x, z)
    pebbles = []
    if cell < 1.5:
        broken = np.clip(0.10 + 0.5 * outcrop(x, z) + 0.10 * noise(x, z, 38, 190) + 0.35 * np.exp(-(((along(PATH, x, z) if cell < 0.3 else 9) / 1.1) ** 2)), 0.015, 0.6)
        for pitch, seed in ((0.34, 1), (0.8, 2), (2.1, 3), (5.0, 4)):
            if pitch > 3 * cell:
                part = stones(x, z, pitch, seed, broken * (0.9 if pitch < 1 else 0.7 if pitch < 3 else 0.5) * smooth(4, 14, house(x, z) + 8 * (pitch < 1)))
                h = h + part[1]
                pebbles.append(part)
    tall = h + curve(x, z) + SEA
    steep, dx, dz = slopes(h, cell)
    low, gx, gz = slopes(gaussian_filter(h, max(1.0, 18 / cell)), cell) if cell < 18 else (steep, dx, dz)
    inner = (np.abs(x - 1000) < 10_700) & (np.abs(z + 2000) < 10_700)
    take = lambda name, other: np.where(inner, m.at(name, x, z), other)  # noqa: E731
    n = lambda wave, seed, least=None: fbm(x, z, wave, max(least or 0, 2 * cell), seed) if wave >= 2 * cell else np.zeros(x.shape, np.float32)  # noqa: E731
    flow = take("flow", 0.5)
    north = np.clip(gz / (np.hypot(gx, gz) + 0.12), -1, 1)  # ground that falls to the north rises to the south
    line = 2035 + 60 * fbm(x, z, 500, 60, 50)
    wood = take("wood", 1 - smooth(-130, 60, tall - line))
    ice = take("ice", smooth(-40, 40, tall - 2600 + 120 * fbm(x, z, 900, 200, 41) - 200 * smooth(0.5, 0.8, steep)))
    lake = take("lake", 0)

    # Rock: layers, darker where water runs, lighter bands of quartzite.
    band, t = strata(x, h, z)
    rock = mix(TONE["rock"], TONE["rock-light"], smooth(0.35, 0.9, band + 0.25 * n(60, 101)))
    rock = mix(rock, TONE["rock-dark"], smooth(0.25, 0.9, -band + 0.3 * n(90, 102)) * 0.8)
    rock = mix(rock, TONE["rock-warm"], smooth(0.1, 1.4, n(700, 103)) * 0.55)
    rock = mix(rock, TONE["lichen"], smooth(0.2, 1.6, n(40, 104)) * 0.4 * smooth(2700, 2200, tall))
    rock = rock * (1 + 0.16 * n(24, 105))[..., None]
    if cell < 2:  # joints, thin layers and grain, which only show from near by
        fine, _ = strata(x * 9 + 2.0 * noise(x, z, 5, 106), h * 9, z * 9, 1)
        rock = rock * (1 + 0.10 * fine + 0.08 * n(2.6, 107) + 0.07 * n(0.8, 108))[..., None]
        joint = np.minimum(np.abs(noise(x * 0.5 + z, z * 0.35 - x * 0.2, 7, 109)), np.abs(noise(x, z * 0.3, 4.3, 112)) + 0.02)
        rock = rock * (1 - 0.42 * smooth(0.09, 0.0, joint))[..., None]

    # Scree: streaks that run down the slope.
    size = np.hypot(gx, gz) + 1e-3
    down = (x * gz - z * gx) / size
    streak = noise(down, (x * gx + z * gz) / size * 0.08, max(9, 2.5 * cell), 110) if cell < 30 else 0.0
    scree = mix(TONE["scree"], TONE["scree-dark"], np.clip(0.4 + 0.22 * streak + 0.25 * n(160, 111), 0, 1))

    # Meadow and heath in October: grass, green and red heather, low shrubs in the wet hollows.
    a, b = n(46, 120), n(13, 121, 0.4)
    damp = np.clip((gaussian_filter(h, max(1.0, 9 / cell)) - h) / 0.8, -1, 1) if cell < 5 else 0.0
    meadow = mix(TONE["grass"], TONE["grass-green"], np.clip(0.42 + 0.22 * a + 0.2 * b + 0.3 * damp, 0, 1))
    meadow = mix(meadow, TONE["heath"], np.clip(0.36 + 0.26 * b + 0.20 * n(3.4, 122, 0.3) - 0.12 * a, 0, 0.92))
    meadow = mix(meadow, TONE["heath-red"], np.clip(0.08 + 0.30 * n(31, 123) + 0.28 * n(2.7, 124, 0.3) - 0.25 * damp, 0, 0.8))
    meadow = mix(meadow, TONE["brush"], smooth(1.6, 3.0, flow) * smooth(0.6, 0.2, steep) * 0.6)
    meadow = meadow * (1 + 0.12 * n(3.2, 125) + 0.12 * n(1.1, 126) + 0.12 * n(0.5, 127) + 0.08 * n(0.24, 128))[..., None]

    # Forest: crowns and gaps; paths of avalanches keep only shrubs.
    grain = n(17, 130, 6) if cell < 8 else 0.5 * n(120, 130)
    forest = mix(TONE["wood"], TONE["wood-dark"], smooth(0.1, 1.2, grain))
    forest = mix(forest, TONE["wood-light"], smooth(0.2, 1.5, -grain + 0.5 * n(380, 131)) * 0.75)
    track = smooth(2.45, 3.3, flow + 0.35 * n(260, 132)) * smooth(0.28, 0.5, low) * smooth(1080, 1350, tall)
    brush = mix(TONE["brush"], TONE["brush-gold"], smooth(-0.6, 1.0, n(140, 133) + 0.4 * n(30, 134)))
    forest = mix(forest, brush, track * 0.85)

    # What lies where.
    bare = smooth(0.60, 0.80, steep + 0.06 * n(50, 140) + 0.05 * n(14, 141))
    if cell < 12:
        bare = np.maximum(bare, outcrop(x, z) * smooth(1500, 700, far) * (0.75 + 0.2 * n(5, 142)))
    loose = smooth(0.42, 0.56, low + 0.05 * n(120, 143)) * smooth(1850, 2100, tall + 60 * n(200, 144))
    height_limit = smooth(2180, 2480, tall + 90 * n(240, 145) - 70 * north)
    ground = mix(meadow, scree, np.clip(np.maximum(loose, height_limit * 0.95), 0, 1))
    clump = thicket(x, z, tall, low)
    # Nearer by, real crowns stand there, above low shrubs and their shadow.
    ground = mix(ground, forest if cell > 3 else TONE["heath"] * 0.62, clump * (0.72 if cell > 3 else 0.6 * smooth(14, 40, house(x, z))))
    c = mix(ground, rock, bare)
    for cover, _, tone in pebbles:
        c = mix(c, mix(TONE["scree"], TONE["rock-light"], tone) * (0.86 + 0.3 * tone[..., None]), cover * 0.92)
    c = mix(c, forest, wood * (1 - 0.82 * smooth(0.72, 0.95, steep)))

    # Moraine around the ice, then ice, then the first snow of the year.
    c = mix(c, scree * 0.96, smooth(0.0, 0.45, gaussian_filter(ice, min(60, 45 / cell + 1))) * (1 - bare) * (1 - wood) * 0.9)
    melt = smooth(2560, 2250, tall + 50 * n(400, 160))
    glacier = mix(TONE["firn"], TONE["ice"], melt * 0.85)
    glacier = mix(glacier, TONE["ice-dirt"], smooth(0.5, 1.7, n(220, 161) + 0.6 * streak) * melt * 0.6)
    cut = np.abs(np.sin((h / (5.5 + 2 * noise(x, z, 600, 163)) + 0.6 * n(90, 162)) * 1.0)) if cell < 18 else 1.0
    cracks = smooth(0.26, 0.05, cut) * smooth(0.26, 0.42, low) * smooth(0.0, 0.8, n(150, 164) + 0.2)
    glacier = mix(glacier, TONE["ice-crack"], cracks * 0.4)
    c = mix(c, glacier, ice)
    ledge = np.clip(1 - steep / 1.02 + 0.22 * band, 0, 1)
    hollow = smooth(1.0, 2.6, flow) * smooth(0.45, 0.8, low)
    fresh = tall - 2265 + 120 * north + 90 * hollow + 60 * n(230, 170) + 14 * n(26, 171) + 8 * n(5, 172)
    snow = smooth(0, 340, fresh) * smooth(0.12, 0.5, ledge + 0.35 * hollow + 0.1 * n(18, 173))
    snow = snow * (0.62 + 0.38 * smooth(2350, 2900, tall))
    snow = np.maximum(snow, ice * smooth(2380, 2640, tall + 60 * n(300, 174)) * 0.96)
    if cell < 5:  # a few patches in the shade of hollows near the cabin
        pit = gaussian_filter(h, 2.2 / cell) - h
        snow = np.maximum(snow, smooth(0.04, 0.20, pit + 0.05 * north + 0.02 * n(6, 175) - 0.05) * smooth(1.0, 1.7, n(75, 176) + 0.4 * north) * smooth(16, 40, house(x, z)) * 0.85)
    snow = snow * (1 - 0.85 * wood * smooth(0.0, 0.3, wood))
    c = mix(c, TONE["snow"], snow)
    if cell < 3:
        near = np.minimum(along(PATH, x, z), along(SIDE_PATH, x, z) + 0.05)
        wide = 1 + 0.5 * cell  # the coarse sheet needs a path of two pixels
        worn = smooth(wide, 0.4 * wide, near + 0.16 * n(1.6, 180)) * 0.92
        yard = smooth(3.4, 0.6, house(x, z) + 0.8 * n(3, 181)) * 0.6
        yard = np.maximum(yard, smooth(2.6, 0.8, np.hypot(x + 13, z + 12.5) + 0.5 * n(2, 182)) * 0.8)
        soil = mix(TONE["soil"], TONE["soil-dry"], smooth(-1, 1, n(2.1, 183)))
        c = mix(c, soil, np.maximum(worn, yard))
        # The house keeps light from the ground at its foot.
        c = c * (1 - 0.55 * np.exp(-house(x, z) / 0.9))[..., None]
    c = mix(c, TONE["shore"], smooth(0.02, 0.3, gaussian_filter(lake, 14 / cell)) * (1 - smooth(0.3, 0.6, lake)) * 0.7 if cell < 30 else 0 * lake)
    c = mix(c, TONE["lake"], smooth(0.35, 0.6, lake))

    # Light: what the detail gets of sky and sun, over what the smooth mesh will get.
    normal = np.dstack([-dx, np.ones_like(dx), -dz])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    b, e = math.radians(SUN["bearing"]), math.radians(SUN["height"])
    sun = np.array([math.sin(b) * math.cos(e), math.sin(e), -math.cos(b) * math.cos(e)])
    sky = take("sky", 0.85)
    pit = np.clip((gaussian_filter(h, 2.5) - h) / (cell * 2.5), -0.3, 0.6) + (np.clip((gaussian_filter(h, 8) - h) / (cell * 12), -0.2, 0.5) if cell < 18 else 0)
    sky = sky * (1 - 0.55 * np.clip(pit, -0.12, 0.8))
    sky = sky * (1 - 0.35 * wood)
    hits = np.clip(normal @ sun, 0, 1) * take("sun", 1.0)
    detail = AMBIENT * sky + DIRECT * hits
    even = normal if mesh_normal is None else mesh_normal
    plain = AMBIENT * (0.55 + 0.45 * even[..., 1]) + DIRECT * np.clip(even @ sun, 0, 1)
    ratio = np.clip(detail / plain, 0.25, 1.9)
    # Full strength of this ratio would fight with any other sun.
    return np.clip(c * ratio[..., None], 0, 0.93), h


# ── Sheets and mesh ──────────────────────────────────────────────────────────
#: name: texture, left edge in pixels, width and height in pixels, west, north, metres per pixel
SHEETS = {
    "yard": ("near", 0, 1024, 1024, -54.0, -46.0, 100 / 1024),
    "bench": ("near", 1024, 1024, 1024, -320.0, -250.0, 640 / 1024),
    "terrace": ("near", 2048, 1024, 1024, -1300.0, -1400.0, 2600 / 1024),
    "valley": ("near", 3072, 1024, 1024, -3700.0, -3100.0, 7400 / 1024),
    "range": ("far", 0, 2048, 1024, -5200.0, -9300.0, 7.2),
    "region": ("far", 2048, 1024, 1024, -13_000.0, -13_500.0, 26_000 / 1024),
    "rim": ("far", 3072, 1024, 1024, -50_000.0, -50_000.0, 100_000 / 1024),
}
WIDTH = {"near": 4096, "far": 4096}
RINGS = {"land-near": ("yard", "bench"), "land": ("terrace", "valley"), "land-far": ("range", "region"), "land-rim": ("rim",)}
#: Points of the three versions of the land; the first ones of the list are the most important.
VERSIONS = ((24_000, ""), (8000, "-mid"), (2700, "-low"))
CAMERAS = np.array([(-3300, 1750, 4300), (-165, 112, 365), (-24, 9, 31), (2.4, 9.4, 3.9)], float)
HIGH = np.array([-9000, 21_000, 22_000], float)


def visible(m, x, z, h, eye, lift=2.0):
    """Whether a point of the ground can be seen from an eye."""
    out = np.ones(x.shape, bool)
    for s in 1 - np.geomspace(0.004, 1, 90)[:-1]:
        px, pz = eye[0] + (x - eye[0]) * s, eye[2] + (z - eye[2]) * s
        py = eye[1] + (h + lift - eye[1]) * s
        out &= (m.at("h", px, pz) - curve(px, pz)) < py + 1.5
    return out


def triangulate(m, counts=(VERSIONS[0][0],)):
    """Points in the order of their use: each round adds those where the surface is most wrong,
    seen from the cameras of the story. The first ones make the simple versions."""
    from scipy.spatial import Delaunay

    path = CACHE / "points.npy"
    if path.exists():
        return np.load(path)
    parts = []
    for half, step, cx, cz in ((95, 1.4, -4, 4), (340, 4, 0, 60), (2600, 17, 0, -400), (9000, 45, 1400, -4600), (13_000, 90, 0, -500), (50_000, 330, 0, 0)):
        g = np.arange(-half, half + 1, step)
        gx, gz = np.meshgrid(g + cx, g + cz)
        parts.append(np.column_stack([gx.ravel(), gz.ravel()]))
    p = np.vstack(parts)
    p += np.random.default_rng(3).uniform(-0.3, 0.3, p.shape)
    edge = np.abs(p).max(1) > 49_800
    p[edge] = np.sign(p[edge]) * np.minimum(np.abs(p[edge]), 50_000)
    p = p[np.abs(p).max(1) <= 50_000]
    h = height(m, p[:, 0], p[:, 1], 1.0).astype(float)
    q = np.column_stack([p[:, 0], h, p[:, 1]])
    inside = (np.abs(p[:, 0] - 1000) < 10_900) & (np.abs(p[:, 1] + 2000) < 10_900)
    weight = np.full(len(p), 0.0)
    for eye in CAMERAS:
        seen = np.where(inside, visible(m, p[:, 0], p[:, 1], h, eye), True)
        weight = np.maximum(weight, (0.15 + 0.85 * seen) / np.maximum(np.linalg.norm(q - eye, axis=1), 12))
    weight = np.maximum(weight, 1.3 / np.linalg.norm(q - HIGH, axis=1))
    weight *= 1 - 0.72 * smooth(9000, 15_000, np.abs(p).max(1))  # haze and paper hide the rim
    corner = np.array([(a, b) for a in (-50_000, 50_000) for b in (-50_000, 50_000)], float)
    side = np.linspace(-50_000, 50_000, 25)
    frame = np.unique(np.vstack([corner, *[np.column_stack(c) for s in (-50_000.0, 50_000.0) for c in ((side, np.full(25, s)), (np.full(25, s), side))]]), axis=0)
    start = np.array([(x, z) for x in np.arange(-45_000, 45_001, 6000) for z in np.arange(-45_000, 45_001, 6000)], float)
    pts = np.vstack([frame, start])
    up = height(m, pts[:, 0], pts[:, 1], 1.0).astype(float)
    used = np.zeros(len(p), bool)
    target = counts[-1]
    while len(pts) < target:
        tri = Delaunay(pts)
        s = tri.find_simplex(p)
        b = tri.transform[s, :2]
        d = np.einsum("ijk,ik->ij", b, p - tri.transform[s, 2])
        w = np.column_stack([d, 1 - d.sum(1)])
        error = np.abs((up[tri.simplices[s]] * w).sum(1) - h) * weight
        error[(s < 0) | used] = 0
        # The worst point of every triangle, then the worst of those.
        order = np.lexsort((-error, s))
        first = order[np.r_[True, s[order][1:] != s[order][:-1]]]
        first = first[error[first] > 0]
        first = first[np.argsort(-error[first])]
        n = min(len(first), max(60, int(len(pts) * 0.28)), target - len(pts))
        new = first[:n]
        used[new] = True
        pts, up = np.vstack([pts, p[new]]), np.r_[up, h[new]]
        print(f"  {len(pts)} points, largest error {error.max() * 1000:.2f} mrad, now {error[new[-1]] * 1000:.2f}", flush=True)
    out = np.column_stack([pts[:, 0], up, pts[:, 1]])
    np.save(path, out)
    return out


def normals_of(p, tris):
    a, b, c = (p[tris[:, i]] for i in range(3))
    n = np.cross(b - a, c - a)
    out = np.zeros_like(p)
    for i in range(3):
        np.add.at(out, tris[:, i], n)
    return out / np.linalg.norm(out, axis=1)[:, None]


def land_mesh(points, count):
    from scipy.spatial import Delaunay

    p = points[:count]
    tris = Delaunay(p[:, [0, 2]]).simplices
    # Seen from above the front is counter-clockwise in x and −z.
    tris = f.orient(tris, p[:, [0, 2]], -1)
    return p, tris, normals_of(p, tris)


def sheet_of(p, tris):
    """The finest sheet that holds a triangle as a whole."""
    out = np.full(len(tris), -1)
    for i, (_, _, w, h, x0, z0, cell) in reversed(list(enumerate(SHEETS.values()))):
        pad = 3 * cell
        ok = (p[:, 0] > x0 + pad) & (p[:, 0] < x0 + w * cell - pad) & (p[:, 2] > z0 + pad) & (p[:, 2] < z0 + h * cell - pad)
        out[ok[tris].all(1)] = i
    out[out < 0] = len(SHEETS) - 1
    return out


def land_parts(points, count, suffix):
    """The rings of one version, each with a hem that closes the seam to the next."""
    p, tris, normal = land_mesh(points, count)
    which = sheet_of(p, tris)
    names = list(SHEETS)
    out = {}
    for ring, sheets in RINGS.items():
        v, n, uv, faces, at = [], [], [], [], 0
        own = np.isin(which, [names.index(s) for s in sheets])
        edges = np.sort(np.vstack([tris[own][:, [0, 1]], tris[own][:, [1, 2]], tris[own][:, [2, 0]]]), axis=1)
        key, times = np.unique(edges, axis=0, return_counts=True)
        border = {tuple(e) for e in key[times == 1]}
        drop = {"land-near": 0.5, "land": 4, "land-far": 25, "land-rim": 0}[ring]
        for s in sheets:
            texture, left, w, h, x0, z0, cell = SHEETS[s]
            mine = tris[which == names.index(s)]
            if not len(mine):
                continue
            used, local = np.unique(mine, return_inverse=True)
            q = p[used]
            place = np.column_stack([((q[:, 0] - x0) / cell + left) / WIDTH[texture], 1 - (q[:, 2] - z0) / cell / h])
            v.append(q)
            n.append(normal[used])
            uv.append(np.clip(place, 0, 1))
            faces.append(local.reshape(-1, 3) + at)
            base = at
            at += len(q)
            if drop:
                hem = [(a, b) for t in mine for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])) if (min(a, b), max(a, b)) in border]
                if hem:
                    hem = np.array(hem)
                    ends, which_end = np.unique(hem, return_inverse=True)
                    which_end = which_end.reshape(-1, 2)
                    top = np.searchsorted(used, ends)
                    v.append(q[top] - (0, drop, 0))
                    n.append(normal[ends])
                    uv.append(np.clip(place[top], 0, 1))
                    a, b = base + top[which_end[:, 0]], base + top[which_end[:, 1]]
                    c, d = at + which_end[:, 0], at + which_end[:, 1]
                    faces += [np.column_stack([b, a, c]), np.column_stack([b, c, d])]
                    at += len(ends)
        if v:
            out[ring + suffix] = (np.vstack(v), np.vstack(faces), np.vstack(uv), np.vstack(n), SHEETS[sheets[0]][0])
    return out


def land_sheet(task):
    """One sheet: its colour, kept in the cache."""
    m, name, coarse = task
    _, _, w, h, x0, z0, cell = SHEETS[name]
    s = Field(x0, z0, w * cell, h * cell, cell)
    rows, cols = (np.mgrid[0:h, 0:w] + 0.5) / 4 - 0.5
    even = np.dstack([map_coordinates(coarse[..., i], [rows, cols], order=1, mode="nearest") for i in range(3)])
    even /= np.linalg.norm(even, axis=2, keepdims=True) + 1e-9
    colour = display(paint(m, s.x, s.z, cell, even.astype(np.float32))[0])
    soft, sharp = {"range": (0.3, 0.2), "valley": (0.65, 0), "terrace": (0.65, 0), "rim": (1.6, 0), "region": (1.1, 0), "bench": (0.8, 0)}.get(name, (0.75, 0))
    if soft:  # what is finer than a pixel of the screen only costs bytes
        colour = np.dstack([gaussian_filter(colour[..., i], soft) for i in range(3)])
    if sharp:
        colour = colour + sharp * (colour - np.dstack([gaussian_filter(colour[..., i], 1.6) for i in range(3)]))
    np.save(CACHE / f"sheet-{name}.npy", np.uint8(np.round(np.clip(colour, 0, 1) * 255)))
    print(f"  sheet {name}", flush=True)


def land_textures(m, points, only=None):
    """The two pictures of the land. `only` names the sheets to paint again."""
    from concurrent.futures import ThreadPoolExecutor

    from scipy.interpolate import LinearNDInterpolator
    from scipy.spatial import Delaunay

    todo = [k for k in SHEETS if not (CACHE / f"sheet-{k}.npy").exists() or only is None or k in only]
    if todo:
        p, _, normal = land_mesh(points, len(points))
        field = LinearNDInterpolator(Delaunay(p[:, [0, 2]]), normal)
        tasks = []
        for name in todo:
            # The normals of the mesh change slowly: a quarter of the points is enough.
            _, _, w, h, x0, z0, cell = SHEETS[name]
            s = Field(x0, z0, w * cell, h * cell, cell * 4)
            tasks.append((m, name, np.nan_to_num(field(s.x, s.z), nan=0.0).astype(np.float32)))
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(land_sheet, tasks))
    sheets = {k: np.zeros((1024, w, 3), np.uint8) for k, w in WIDTH.items()}
    for name, (texture, left, w, *_) in SHEETS.items():
        sheets[texture][:, left : left + w] = np.round(answer(np.load(CACHE / f"sheet-{name}.npy"), 0.6))
    return sheets


def unused(sheets, points, counts):
    """Coarse sheets run on below the fine ones. What no triangle of any version shows is made plain:
    it changes nothing in the picture and need not be loaded."""
    from PIL import Image, ImageDraw

    for texture, picture in sheets.items():
        h, w = picture.shape[:2]
        shown = Image.new("L", (w, h))
        d = ImageDraw.Draw(shown)
        for count in counts:
            for _, tris, uv, _, own in land_parts(points, count, "").values():
                if own == texture:
                    q = np.column_stack([uv[:, 0] * w, (1 - uv[:, 1]) * h])
                    for t in q[tris]:
                        d.polygon([tuple(c) for c in t], fill=255, outline=255)
        # A margin for the smaller copies of the picture that the graphics card makes.
        keep = binary_dilation(np.asarray(shown) > 0, iterations=12)
        share = gaussian_filter(keep.astype(np.float32), 24)
        for i in range(3):
            c = picture[..., i].astype(np.float32)
            wide = gaussian_filter(c * keep, 24) / np.maximum(share, 1e-3)
            picture[..., i] = np.where(keep, c, np.where(share > 0.02, wide, c[keep].mean())).round()
        print(f"  {texture}: {1 - keep.mean():.0%} of the picture is never shown")
    return sheets


TURF = 7.5  # metres that the picture of the turf covers before it comes again
WOOD_LIGHT = 1.1  # the crowns of the far forest against its colour on the ground
TURF_TURN = math.radians(27)  # of the picture against the map
TURF_TONE = 0.45  # how light it is on average; the colour of the ground is multiplied with it


def turf_picture(size=512):
    """Grass and heath from above, in bunches with clear gaps; it closes on all sides. Seen from far away
    the gaps win, so that this layer goes by itself before it can repeat or flicker."""
    from PIL import Image, ImageDraw

    r = np.random.default_rng(61)
    k = 3
    S = size * k
    metre = S / TURF
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    field = sum(a * g / g.std() for a, g in ((1.0, gaussian_filter(r.normal(0, 1, (size, size)), 13, mode="wrap")), (0.9, gaussian_filter(r.normal(0, 1, (size, size)), 6, mode="wrap")), (0.2, gaussian_filter(r.normal(0, 1, (size, size)), 34, mode="wrap"))))
    level = np.quantile(field, 0.48)
    kinds = np.array([(150, 140, 92), (162, 148, 100), (128, 128, 80), (138, 126, 85), (142, 124, 86)], float)
    spots = []
    while len(spots) < 1500:
        q = r.uniform(0, size, 2)
        if field[int(q[1]), int(q[0])] > level + r.normal(0, 0.3):
            spots.append(q)
    # Towards the sun in the picture, as turf_part() lays it: bunches are lighter there and shade what is behind.
    turn, sun = TURF_TURN, math.radians(SUN["bearing"])
    toward = np.array([math.sin(sun) * math.cos(turn) + math.cos(sun) * math.sin(turn), -math.sin(sun) * math.sin(turn) + math.cos(sun) * math.cos(turn)])
    bunches = [(q * k, kinds[r.choice(5, p=(0.3, 0.2, 0.22, 0.18, 0.1))] * r.uniform(0.72, 1.2), metre * r.uniform(0.09, 0.21), r.uniform(0, 2 * math.pi), int(r.integers(1 << 30))) for q in np.array(spots)[np.argsort(np.array(spots) @ toward)]]
    wrap = [(i * S, j * S) for i in (-1, 0, 1) for j in (-1, 0, 1)]
    for shade in (True, False):
        for at, c, reach, lean, seed in bunches:
            for copy in wrap:
                X, Y = at + copy
                if not (-2 * reach < X < S + 2 * reach and -2 * reach < Y < S + 2 * reach):
                    continue
                if shade:
                    X, Y = np.array([X, Y]) - toward * reach * 0.75
                    w = reach * 0.62
                    d.ellipse((X - w, Y - w, X + w, Y + w), fill=(*(int(q) for q in c * 0.58), 255))
                    continue
                dice = np.random.default_rng(seed)
                for _ in range(19):
                    a = lean + dice.normal(0, 0.85)
                    way, bent = np.array([math.cos(a), math.sin(a)]), np.array([math.cos(a + 0.2), math.sin(a + 0.2)])
                    long = reach * dice.uniform(0.5, 1.15)
                    tone = (0.72 + 0.5 * dice.uniform()) * (1 + 0.25 * way @ toward)
                    ink = lambda q: (*(int(min(255, g)) for g in c * q), 255)  # noqa: E731
                    mid, end = bent * long * 0.5, way * long
                    d.line((X, Y, X + mid[0], Y + mid[1]), fill=ink(tone * 0.86), width=round(1.7 * k))
                    d.line((X + mid[0], Y + mid[1], X + end[0], Y + end[1]), fill=ink(tone * 1.08), width=round(1.2 * k))
    a = np.asarray(im.resize((size, size), Image.BOX), np.float32)
    cover = a[..., 3] / 255
    share = gaussian_filter(cover, 4, mode="wrap")
    wide = np.dstack([gaussian_filter(a[..., i] * cover, 4, mode="wrap") for i in range(3)]) / np.maximum(share, 1e-3)[..., None]
    c = np.where(cover[..., None] > 0.35, a[..., :3], wide)
    print(f"  turf covers {(cover > 0.5).mean():.0%}")
    # The ground below gives the colour. The picture only says by how much a blade differs from it.
    c = linear(c)
    c = np.clip(c / c[cover > 0.5].mean(0) * TURF_TONE, 0, 1)
    return np.uint8(np.dstack([255 * display(c), 255 * np.clip(cover * 1.15, 0, 1)]))


def turf_part(m, sheets, points, count):
    """The layer of turf on the ground near the camera's way: the triangles of the land, finer along the path.
    Where no grass grows it dips below the land. Its colour is that of the ground there."""
    p, tris, normal = land_mesh(points, count)
    which = sheet_of(p, tris)
    mid = p[tris].mean(1)
    near = (along(WAY, mid[:, 0], mid[:, 2]) < 70) & (mid[:, 2] < 360) | (np.hypot(mid[:, 0] + 2, mid[:, 2] - 4) < 62)
    every, tris = tris, tris[near & (which < 2)]
    fine = ("range", "valley", "terrace", "bench", "yard")
    soft = {}
    for name in fine:
        texture, left, w, h, x0, z0, cell = SHEETS[name]
        c = linear(sheets[texture][:h, left : left + w])
        # Meadow is yellow and brown, stone and snow are grey. One corner stands for some metres of ground, so
        # it takes the colour of the meadow around it, and the share of it.
        green = smooth(0.2, 0.34, 1 - c.min(2) / np.maximum(c.max(2), 1e-4))
        wide = lambda q, reach: gaussian_filter(q, max(0.8, reach / cell))  # noqa: E731, B023
        some = wide(green, 0.6) + 1e-4
        soft[name] = np.dstack([*(wide(c[..., i] * green, 0.6) / some for i in range(3)), wide(green, 1.2)])
        soft[name][some < 0.02, :3] = c[some < 0.02]

    def colour(q):
        """Of the meadow at q, and how much of the ground there is meadow."""
        out = np.zeros((len(q), 4))
        for name in fine:
            _, _, w, h, x0, z0, cell = SHEETS[name]
            at = [(q[:, 2] - z0) / cell - 0.5, (q[:, 0] - x0) / cell - 0.5]
            c = np.column_stack([map_coordinates(soft[name][..., i], at, order=1, mode="nearest") for i in range(4)])
            inner = (np.minimum(at[0], at[1]) > 4) & (at[0] < h - 5) & (at[1] < w - 5)
            out[inner] = c[inner]
        return out

    path = lambda q: np.minimum(along(PATH, q[:, 0], q[:, 2]), along(SIDE_PATH, q[:, 0], q[:, 2]))  # noqa: E731

    def divide(t, wanted):
        """Smaller triangles on the same surface. `wanted` looks at the corners and the longest side of each."""
        a, b = np.array(v), np.array(t)
        long = np.max([np.linalg.norm(a[b[:, i]] - a[b[:, i - 1]], axis=1) for i in range(3)], axis=0)
        split, middle = [], {}

        def half(i, j):
            key = (min(i, j), max(i, j))
            if key not in middle:
                middle[key] = len(v)
                v.append((v[i] + v[j]) / 2)
                q = n[i] + n[j]
                n.append(q / np.linalg.norm(q))
            return middle[key]

        for yes, (i, j, l) in zip(wanted(a[b], long), t):
            if yes:
                x, y, z = half(i, j), half(j, l), half(l, i)
                split += [(i, x, z), (x, j, y), (z, y, l), (x, y, z)]
            else:
                split.append((i, j, l))
        return split

    v, n, t = list(p), list(normal), [tuple(q) for q in tris]
    for reach in (4.0, 2.2):  # where the path has to show
        t = divide(t, lambda a, long: (np.min([*(path(a[:, i]) for i in range(3)), path(a.mean(1))], axis=0) < reach) & (long > 1.0))
    t = np.array(t)
    used, local = np.unique(t, return_inverse=True)
    q, n = np.array(v)[used], np.array(n)[used]
    c = colour(q)
    edge = np.minimum(1, (70 - along(WAY, q[:, 0], q[:, 2])) / 25) + 0.8 * noise(q[:, 0], q[:, 2], 14, 413)
    grows = smooth(0.2, 0.5, c[:, 3]) * smooth(0.55, 1.25, path(q)) * np.maximum(smooth(0.0, 0.4, edge), smooth(62, 45, np.hypot(q[:, 0] + 2, q[:, 2] - 4))) * smooth(0.1, 0.9, house(q[:, 0], q[:, 2]))
    grows *= smooth(1.8, 2.8, np.hypot(q[:, 0] + 13, q[:, 2] + 12.5)) * (1 - 0.7 * outcrop(q[:, 0], q[:, 2]))

    def lay(q, n, c, grows, t, size, low, high, light):
        """The layer itself, `low` to `high` metres above the ground, with a picture of `size` metres."""
        t = t[grows[t].max(1) > 0.2]
        used, t = np.unique(t, return_inverse=True)
        q, n, c, grows = q[used], n[used], c[used], grows[used]
        a, wave = TURF_TURN, 6 * size
        u = (q[:, 0] * math.cos(a) - q[:, 2] * math.sin(a)) / size + 0.32 * noise(q[:, 0], q[:, 2], wave, 411)
        w = (q[:, 0] * math.sin(a) + q[:, 2] * math.cos(a)) / size + 0.32 * noise(q[:, 0], q[:, 2], wave, 412)
        return q + n * mix(low, high, grows)[:, None], t.reshape(-1, 3), np.round(np.column_stack([u, w]) * 512) / 512, n, np.clip(light * c / TURF_TONE, 0, 1)

    parts = [lay(q, n, c[:, :3], grows, local.reshape(-1, 3), TURF, -0.10, 0.05, 1.1)]

    # The forest of the far slopes, kilometres away. From there the same bunches, thirty times as large, are
    # crowns with the light on them, above the forest that is painted.
    mid = p[every].mean(1)
    wood = np.max([m.at("wood", p[every[:, i], 0], p[every[:, i], 2]) for i in range(3)], axis=0)
    seen = np.max([in_sight(m, p[every[:, i]][:, [0, 2]], 12) for i in range(3)] + [in_sight(m, mid[:, [0, 2]], 12)], axis=0)
    far = np.hypot(mid[:, 0], mid[:, 2])
    v, n, t = list(p), list(normal), [tuple(q) for q in every[(wood > 0.3) & (seen > 0) & (far > 450) & (far < 6500)]]
    for longest in (280, 150) if count > 10_000 else (240,):
        t = divide(t, lambda a, long: long > longest)
    used, t = np.unique(np.array(t), return_inverse=True)
    q, n = np.array(v)[used], np.array(n)[used]
    grows = smooth(0.12, 0.5, m.at("wood", q[:, 0], q[:, 2]) + 0.1 * noise(q[:, 0], q[:, 2], 420, 414)) * smooth(3.2, 2.7, m.at("flow", q[:, 0], q[:, 2]))
    c = colour(q)[:, :3]
    light = c.mean(1)  # the crowns that stand alone between rocks are as dark as the others
    c *= np.minimum(1, 1.15 * np.median(light[grows > 0.8]) / np.maximum(light, 1e-3))[:, None]
    parts.append(lay(q, n, c, grows, t.reshape(-1, 3), 30 * TURF, -4.0, 5.0, WOOD_LIGHT))
    print(f"  turf: {len(parts[0][1])} triangles near by, {len(parts[1][1])} of far forest")
    return dict(zip(("land-turf", "land-crowns"), parts))


def land():
    m = master()
    m.maps["steep"] = slopes(gaussian_filter(m.maps["h"], 3), m.cell)[0].astype(np.float32)
    return m, triangulate(m)


# ── Plants and rocks ─────────────────────────────────────────────────────────
#: Regions of the picture of the plants: left, top, width, height of 1024 × 1024 pixels.
LEAF = {
    "bough-a": (4, 4, 500, 200),
    "bough-b": (520, 4, 500, 200),
    "tier": (0, 216, 1024, 184),
    "tuft-a": (4, 416, 248, 184),
    "tuft-b": (264, 416, 248, 184),
    "heather": (524, 416, 236, 184),
    "willow": (776, 416, 244, 184),
    "pine-a": (6, 612, 116, 300),
    "pine-b": (134, 612, 124, 300),
    "bark": (272, 612, 96, 150),
    "pine-c": (272, 780, 92, 132),
    "stone": (528, 624, 488, 392),
}


def plant_picture():
    """Boughs, grass and heather as drawn strokes with clear gaps, and opaque patches of bark and stone."""
    from PIL import Image, ImageDraw

    k, size = 3, 1024
    r = np.random.default_rng(12)
    im = Image.new("RGBA", (size * k, size * k), (52, 62, 46, 0))
    d = ImageDraw.Draw(im)
    dark, mid, tip = np.array([38, 45, 36.0]), np.array([68, 78, 58.0]), np.array([112, 121, 88.0])
    ink = lambda c, spread=7: tuple(int(q) for q in np.clip(np.asarray(c) + r.normal(0, spread) + r.normal(0, spread * 0.3, 3), 0, 255)) + (255,)  # noqa: E731

    def twig(x, y, a, length, light, width=1.0):
        """A shoot with needles on both sides."""
        dx, dy = math.cos(a), math.sin(a)
        d.line((x, y, x + dx * length, y + dy * length), fill=ink(dark), width=round(9 * width * k))
        for s in np.arange(0, length, 2.1 * k):
            t = s / length
            q = (x + dx * s, y + dy * s)
            for side in (-1, 1):
                b = a + side * r.uniform(0.55, 1.0)
                n = r.uniform(5.5, 9.5) * k * width * (1 - 0.45 * t)
                c = mix(mix(dark, mid, r.uniform(0.2, 1)), tip, light * t * r.uniform(0.2, 1))
                d.line((*q, q[0] + math.cos(b) * n, q[1] + math.sin(b) * n), fill=ink(c), width=round(1.7 * k))

    for name, seed in (("bough-a", 1), ("bough-b", 2)):
        x0, y0, w, h = (q * k for q in LEAF[name])
        cy = y0 + h / 2
        for t in np.linspace(0.02, 0.94, 26):
            reach = (h * 0.47) * (t * 2.6 + 0.25 if t < 0.28 else 1.0 - 0.80 * ((t - 0.28) / 0.72) ** 1.15) * r.uniform(0.78, 1.0)
            for side in (-1, 1):
                a = side * r.uniform(0.62, 0.95)
                twig(x0 + w * t, cy, a, reach / abs(math.sin(a)) * 0.93, 0.55 + 0.45 * t)
        twig(x0, cy, 0, w * 0.97, 1.0, 1.2)
    # A skirt of hanging boughs for the simpler trees; it closes around the tree.
    x0, y0, w, h = (q * k for q in LEAF["tier"])
    d.rectangle((x0, y0, x0 + w, y0 + h * 0.30), fill=ink(dark * 1.1, 0))
    n = 30
    for j in np.argsort(r.uniform(0, 1, n)):
        x, reach = x0 + w * (j + r.uniform(0.1, 0.9)) / n, h * r.uniform(0.62, 0.97)
        for wrap in (-w, 0, w):
            for t in np.linspace(0.0, 0.92, 12):
                for side in (-1, 1):
                    a = math.pi / 2 + side * r.uniform(0.55, 0.85)
                    twig(x + wrap, y0 + reach * t, a, h * 0.22 * (1.1 - t), 0.35 + 0.65 * t, 0.9)
            twig(x + wrap, y0, math.pi / 2, reach, 0.9, 0.9)
    for name, count, colours in (
        ("tuft-a", 130, ((150, 138, 98), (172, 157, 114), (124, 124, 84))),
        ("tuft-b", 110, ((124, 122, 70), (160, 142, 88), (186, 166, 118))),
    ):
        x0, y0, w, h = (q * k for q in LEAF[name])
        for _ in range(count):
            a, length = r.normal(0, 0.42), h * r.uniform(0.45, 0.97)
            c = np.array(colours[r.integers(3)], float)
            q = np.array([x0 + w / 2 + r.normal(0, w * 0.07), y0 + h])
            for s in range(6):
                e = q + np.array([math.sin(a), -math.cos(a)]) * length / 6
                e = np.clip(e, (x0 + 4, y0 + 4), (x0 + w - 4, y0 + h))
                d.line((*q, *e), fill=ink(c * (0.5 + 0.1 * s), 5), width=round((2.6 - 0.3 * s) * k))
                q, a = e, a * 1.22
    for name, stems, colours in (
        ("heather", 80, ((106, 110, 80), (120, 120, 88), (130, 114, 88), (138, 116, 94))),
        ("willow", 64, ((136, 127, 92), (152, 134, 96), (138, 110, 86), (116, 115, 84))),
    ):
        x0, y0, w, h = (q * k for q in LEAF[name])
        for _ in range(stems):
            a, length = r.normal(0, 0.55), h * r.uniform(0.45, 0.93) * (1 if name == "willow" else 0.9)
            x, y = x0 + w / 2 + r.normal(0, w * 0.16), y0 + h
            ex, ey = x + math.sin(a) * length, y - math.cos(a) * length
            ex = min(max(ex, x0 + 12 * k), x0 + w - 12 * k)
            d.line((x, y, ex, ey), fill=ink((88, 78, 60), 5), width=round(2 * k))
            c = np.array(colours[r.integers(4)], float)
            for s in np.linspace(0.25, 1, 22):
                px, py = x + (ex - x) * s + r.normal(0, 5 * k), y + (ey - y) * s + r.normal(0, 4 * k)
                big = (3.4 if name == "willow" else 2.3) * k * r.uniform(0.7, 1.3)
                d.ellipse((px - big, py - big * 1.3, px + big, py + big * 1.3), fill=ink(c * (0.68 + 0.38 * s), 8))
    a = np.asarray(im.resize((size, size), Image.BOX), np.float32)
    # The average of neighbours must not darken the rims: colour is spread into the clear parts.
    alpha = a[..., 3:] / 255
    wide = np.dstack([gaussian_filter(a[..., i] * alpha[..., 0], 5) for i in range(3)]) / np.maximum(gaussian_filter(alpha[..., 0], 5), 1e-3)[..., None]
    body = np.where(alpha > 0.35, a[..., :3], np.where(gaussian_filter(alpha[..., 0], 5)[..., None] > 0.02, wide, (58, 66, 48)))
    out = np.dstack([body, np.where(alpha[..., 0] > 0.4, 255, alpha[..., 0] * 255)])

    def patch(name, colour):
        x, y, w, h = LEAF[name]
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        out[y - 3 : y + h + 3, max(0, x - 3) : x + w + 3] = (*np.mean(colour(xx, yy), (0, 1)), 255)
        out[y : y + h, x : x + w, :3] = colour(xx, yy)
        out[y : y + h, x : x + w, 3] = 255

    tone = lambda a, b, t: mix(np.array(a, float), np.array(b, float), np.clip(t, 0, 1))  # noqa: E731
    patch("bark", lambda x, y: tone((70, 62, 54), (128, 118, 106), 0.45 + 0.28 * noise(x, y * 0.25, 10, 203) + 0.2 * noise(x, y, 5, 204)))

    def stone(x, y):
        c = tone((104, 101, 96), (176, 170, 160), 0.52 + 0.17 * noise(x, y, 130, 207) + 0.12 * noise(x, y, 30, 208) + 0.1 * noise(x, y, 7, 209))
        c = mix(c, np.array([92, 94, 80.0]), smooth(0.7, 1.4, noise(x, y, 40, 210) + 0.4 * noise(x, y, 9, 211)) * 0.6)
        c = mix(c, np.array([196, 194, 184.0]), smooth(1.2, 1.7, noise(x, y, 26, 212) + 0.4 * noise(x, y, 6, 213)) * 0.6)
        return c * (1 + 0.07 * noise(x + 0.6 * y, 3 * y, 60, 214) + 0.05 * noise(x, y, 4, 215))[..., None]

    patch("stone", lambda x, y: np.dstack([gaussian_filter(c, 0.7) for c in np.moveaxis(stone(x, y), 2, 0)]))
    out[..., :3] = answer(np.clip(out[..., :3], 0, 255), 0.65)
    portraits(out)
    return np.uint8(np.clip(out, 0, 255))


def portrait(P, picture, w, h, turn=0.0, fine=4):
    """A plant as it is seen from the side: colour (linear) and cover of w × h pixels, and the size in metres."""
    v, n = np.vstack(P.v), np.vstack(P.n)
    uv, shade = np.vstack(P.uv), np.vstack(P.shade)
    c, s = math.cos(turn), math.sin(turn)
    x, deep = v[:, 0] * c - v[:, 2] * s, v[:, 0] * s + v[:, 2] * c
    half, top = np.abs(x).max() * 1.02, v[:, 1].max() * 1.01
    W, H = w * fine, h * fine
    px, py = (x / half + 1) / 2 * W, (1 - v[:, 1] / top) * H
    # A little light from the upper left gives the crown its shape; sun and sky of the scene come on top.
    lit = 0.74 + 0.34 * np.clip(n @ np.array([-0.45 * c + 0.6 * s, 0.65, 0.45 * s + 0.6 * c]), 0, 1)
    colour, depth = np.zeros((H, W, 3)), np.full((H, W), -1e9)
    texture = linear(picture[..., :3])
    for tri in P.f:
        for t in ((tri[0], tri[i], tri[i + 1]) for i in range(1, len(tri) - 1)):
            t = list(t)
            X, Y = px[t], py[t]
            x0, x1 = max(0, int(X.min())), min(W, int(X.max()) + 2)
            y0, y1 = max(0, int(Y.min())), min(H, int(Y.max()) + 2)
            area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0])
            if x1 <= x0 or y1 <= y0 or abs(area) < 1e-6:
                continue
            gy, gx = np.mgrid[y0:y1, x0:x1] + 0.5
            b1 = ((gx - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (gy - Y[0])) / area
            b2 = ((X[1] - X[0]) * (gy - Y[0]) - (gx - X[0]) * (Y[1] - Y[0])) / area
            b = np.dstack([1 - b1 - b2, b1, b2])
            z = b @ deep[t]
            q = b @ uv[t]
            i = np.clip(((1 - q[..., 1]) * 1024).astype(int), 0, 1023), np.clip((q[..., 0] * 1024).astype(int), 0, 1023)
            ok = (b.min(2) >= -1e-9) & (z > depth[y0:y1, x0:x1]) & (picture[..., 3][i] > 127)
            depth[y0:y1, x0:x1][ok] = z[ok]
            colour[y0:y1, x0:x1][ok] = (texture[i] * (b @ (shade[t] * lit[t][:, None])))[ok]
    pool = lambda a: a.reshape(h, fine, w, fine, -1).mean((1, 3))  # noqa: E731
    cover = pool((depth > -1e8).astype(float)[..., None])
    return pool(colour) / np.maximum(cover, 1e-6), cover[..., 0], (2 * half, top)


#: Width and height in metres of the trees in the pictures; filled by portraits().
EXTENT = {}


def portraits(out):
    """Pictures of the full trees, for the versions that are seen from afar."""
    trees = {"pine-a": conifer(*FIRS["fir-a"][0], **FIRS["fir-a"][1]), "pine-b": conifer(*FIRS["fir-b"][0], **FIRS["fir-b"][1]), "pine-c": conifer(*FIRS["fir-c"][0], **FIRS["fir-c"][1])}

    def place(name, colour, cover):
        """Colour is spread into the clear parts, and thin twigs are kept."""
        x, y, w, h = LEAF[name]
        share = gaussian_filter(cover, 4)
        wide = np.dstack([gaussian_filter(colour[..., i] * cover, 4) for i in range(3)]) / np.maximum(share, 1e-4)[..., None]
        mean = (colour * cover[..., None]).sum((0, 1)) / cover.sum()
        c = np.where(cover[..., None] > 0.3, colour, np.where(share[..., None] > 0.01, wide, mean))
        out[y - 5 : y + h + 5, max(0, x - 5) : x + w + 5] = (*255 * display(mean), 0)
        out[y : y + h, x : x + w] = np.dstack([255 * display(c), 255 * np.clip(cover * 1.5, 0, 1)])

    for name, P in trees.items():
        colour, cover, EXTENT[name] = portrait(P, out, *LEAF[name][2:], 0.5)
        place(name, colour, cover)


class Plant:
    """Triangles with positions in the picture, directions and shade, in metres around a foot at 0."""

    def __init__(self):
        self.v, self.n, self.uv, self.shade, self.f, self.count = [], [], [], [], [], 0

    def add(self, v, faces, region, uv, n, shade):
        x, y, w, h = LEAF[region]
        uv = np.asarray(uv, float)
        self.v.append(np.asarray(v, float))
        n = np.asarray(n, float)
        self.n.append(n / np.linalg.norm(n, axis=1)[:, None])
        self.uv.append(np.column_stack([(x + uv[:, 0] * w) / 1024, 1 - (y + (1 - uv[:, 1]) * h) / 1024]))
        shade = np.asarray(shade, float)
        self.shade.append(shade if shade.ndim == 2 else np.repeat(shade[:, None], 3, 1))
        self.f += [tuple(i + self.count for i in q) for q in faces]
        self.count += len(v)

    def trunk(self, points, radii, sides, region="bark", shade=0.8):
        p = np.asarray(points, float)
        a = np.arange(sides + 1) * 2 * np.pi / sides
        ring = np.column_stack([np.cos(a), 0 * a, -np.sin(a)])
        v = np.vstack([q + ring * r for q, r in zip(p, radii)])
        m = sides + 1
        faces = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(p) - 1) for k in range(sides)]
        uv = [(k / sides, i / (len(p) - 1)) for i in range(len(p)) for k in range(m)]
        self.add(v, faces, region, uv, np.tile(ring + (0, 0.1, 0), (len(p), 1)), np.full(len(v), shade))


def conifer(height, width, seed, boughs, bare=0.04, lean=0.0, power=0.75, droop=(0.0, 0.6), simple=False):
    """A tree whose boughs wind up the stem; each is a folded card that hangs to both sides.
    The simple one has fewer and wider boughs, and the same outline."""
    r = np.random.default_rng(seed)
    P = Plant()
    bend = lambda t: np.array([lean * t * t, t * height, lean * 0.4 * t])  # noqa: E731
    ts = np.linspace(0, 0.5, 2) if simple else np.linspace(0, 1, 5)
    P.trunk([bend(t) for t in ts], [0.5 * width * 0.15 * (1 - 0.95 * t) + 0.008 for t in ts], 3 if simple else 5)
    # Crowns are ragged: some heights carry longer boughs than others.
    wave = gaussian_filter(r.normal(0, 1, 64), 1.3)
    wave = 1 + 0.20 * wave / wave.std()
    crown = lambda t: width / 2 * ((1 - t) ** power * np.interp(t * 63, np.arange(64), wave) + 0.045) * (0.6 + 0.4 * smooth(bare, bare + 0.12, t))  # noqa: E731
    # Skirts of hanging twigs close the gaps between the boughs.
    around = 4 if simple else 6
    skirts, a = max(3, round(height * (0.7 if simple else 1.15))), np.arange(around + 1) * 2 * np.pi / around
    for i in range(skirts):
        t0, t1 = (bare + (0.97 - bare) * q / skirts for q in (i, i + 1.9))
        ring = np.column_stack([np.cos(a + i), 0 * a, -np.sin(a + i)])
        v = np.vstack([bend(t0) + ring * crown(t0) * 0.66, bend(min(t1, 0.99)) + ring * crown(min(t1, 0.99)) * 0.16])
        m = around + 1
        u = r.uniform(0, 0.5) + np.arange(m) / (2 * around)
        P.add(v, [(k, k + 1, m + 1 + k, m + k) for k in range(around)], "tier", np.vstack([np.column_stack([u, 0 * u]), np.column_stack([u, 0 * u + 1])]), np.tile(ring + (0, 0.6, 0), (2, 1)), np.r_[np.full(m, 0.66), np.full(m, 0.46)])
    # As many boughs at a height as the crown is wide there, and some more at the top.
    fine = np.linspace(bare, 0.985, 400)
    total = np.cumsum((1 - fine) ** power + 0.30)
    for i in range(boughs):
        t = float(np.interp((i + r.uniform(0.1, 0.9)) / boughs * total[-1], total, fine))
        a = i * 2.39996 + r.uniform(-0.35, 0.35)
        length = max(crown(t) * r.uniform(0.70, 1.22), 0.10)
        fall = mix(droop[1], droop[0], t) * r.uniform(0.5, 1.4) - 0.7 * smooth(0.82, 1, t)
        out = np.array([math.cos(a), 0, -math.sin(a)])
        side = np.array([math.sin(a), 0, math.cos(a)])
        ahead = out * math.cos(fall) - np.array([0, math.sin(fall), 0])
        up = out * math.sin(fall) + np.array([0, math.cos(fall), 0])
        half = max(length * r.uniform(0.46, 0.64) * (1.45 if simple else 1), 0.12)
        fold = r.uniform(0.40, 1.0)
        c, d = math.cos(fold), math.sin(fold)
        root = bend(t)
        tip = root + ahead * length + up * length * r.uniform(0.0, 0.12)
        wing = lambda q, w: q + side * w * half * c - up * half * d  # noqa: E731
        v = [root, tip, wing(root, 1), wing(tip, 1), wing(root, -1), wing(tip, -1)]
        soft = out * 0.8 + np.array([0, 0.7, 0])
        n = [soft, soft, soft + side * 0.5, soft + side * 0.5, soft - side * 0.5, soft - side * 0.5]
        low, high = 0.58 + 0.16 * t, 0.94 + 0.14 * t + r.uniform(-0.16, 0.08)
        P.add(v, [(0, 2, 3, 1), (0, 1, 5, 4)], ("bough-a", "bough-b")[i % 2], [(0, 0.5), (1, 0.5), (0, 0), (1, 0), (0, 1), (1, 1)], n, [low, high, low * 0.9, high * 0.92, low * 0.9, high * 0.92])
    return P


def cards(region, width, height, shade=1.0, planes=2):
    """The picture of a tree on upright cards that cross, each with a front on both sides: a card that is
    seen from its back would be lit from below."""
    P = Plant()
    for k in range(planes):
        a = math.pi * k / planes
        for s in (1, -1):
            d, out = np.array([math.cos(a), 0, -math.sin(a)]) * s, np.array([math.sin(a), 0, math.cos(a)]) * s
            v = [-d * width / 2, d * width / 2, d * width / 2 + (0, height, 0), -d * width / 2 + (0, height, 0)]
            # The sides turn away as those of a crown do.
            n = [out * 0.55 + d * q * 0.55 + (0, 0.5, 0) for q in (-1, 1, 1, -1)]
            P.add(v, [(0, 1, 2, 3)], region, [(0, 0), (1, 0), (1, 1), (0, 1)], n, [shade * 0.9, shade * 0.9, shade, shade])
    return P


def cushion(region, width, height, cards, seed):
    """Grass, heather, low willow: cards in a ring that lean outwards and show their upper, inner side.
    From the side the far ones are seen, from above all. A two-sided card would turn its normal to the
    ground on the other side and go dark."""
    r = np.random.default_rng(seed)
    P = Plant()
    for k in range(cards):
        a = 2 * np.pi * (k + r.uniform(-0.22, 0.22)) / cards
        out = np.array([math.cos(a), 0, -math.sin(a)])
        along = np.array([out[2], 0, -out[0]])
        c = out * width * r.uniform(0.04, 0.16) + along * width * r.uniform(-0.1, 0.1)
        w, h = width * r.uniform(0.8, 1.1) / 2, height * r.uniform(0.85, 1.15)
        back = out * h * r.uniform(0.45, 1.0)
        v = [c - along * w - (0, 0.04, 0), c + along * w - (0, 0.04, 0), c + along * w + back + (0, h, 0), c - along * w + back + (0, h, 0)]
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)] if r.uniform() < 0.5 else [(1, 0), (0, 0), (0, 1), (1, 1)]
        P.add(v, [(3, 2, 1, 0)], region, uv, [out * 0.2 + (0, 1, 0)] * 4, [0.80, 0.80, 1.0, 1.0])
    return P


def boulder(size, seed, points=20, at=(0, 0, 0), P=None):
    """A block with broken faces: the hull of a few points."""
    from scipy.spatial import ConvexHull

    r = np.random.default_rng(seed)
    P = P or Plant()
    q = r.normal(0, 1, (points, 3))
    q /= np.abs(q).max(1)[:, None] ** 0.72 * np.linalg.norm(q, axis=1)[:, None] ** 0.28
    q = q * np.array(size) / 2 * r.uniform(0.82, 1.0, (points, 1))
    hull = ConvexHull(q)
    for tri, eq in zip(hull.simplices, hull.equations):
        a = q[tri]
        n = eq[:3]
        if np.cross(a[1] - a[0], a[2] - a[0]) @ n < 0:
            a = a[::-1]
        axis = int(np.argmax(np.abs(n)))
        uv = np.delete(a, axis, 1) / max(size) * 0.42 + r.uniform(0.25, 0.75, 2)
        soft = n + 0.35 * a / np.linalg.norm(a, axis=1)[:, None]
        shade = 0.46 + 0.32 * smooth(-0.5, 0.35, a[:, 1] / size[1]) * (0.85 + 0.15 * (n[1] > 0))
        P.add(a + at, [(0, 1, 2)], "stone", np.clip(uv, 0.01, 0.99), soft, shade)
    return P


#: Parts with one-sided leaves.
LOW = ("tuft", "tuft-b", "shrub-a", "shrub-b")
#: The three conifers: height, width, seed, number of boughs.
FIRS = {
    "fir-a": ((8.0, 2.3, 3, 138), {"power": 0.8}),
    "fir-b": ((9.0, 3.3, 8, 138), {"bare": 0.07, "power": 0.9, "droop": (0.0, 0.5), "lean": 0.25}),
    "fir-c": ((2.6, 1.6, 21, 56), {"bare": 0.01, "power": 0.7, "droop": (-0.1, 0.4), "lean": 0.1}),
}


def plants():
    """The kit: name with its version, and the triangles."""
    out = {
        "rock-a": boulder((1.5, 1.0, 1.2), 4, 24),
        "rock-a-low": boulder((1.5, 1.0, 1.2), 4, 9),
        "rock-b": boulder((1.9, 0.5, 1.3), 9, 20),
        "rock-b-low": boulder((1.9, 0.5, 1.3), 9, 9),
        "tuft": cushion("tuft-a", 0.70, 0.34, 4, 1),
        "tuft-b": cushion("tuft-b", 1.15, 0.42, 6, 5),
        "shrub-a": cushion("heather", 0.8, 0.26, 5, 2),
        "shrub-b": cushion("willow", 1.2, 0.52, 7, 3),
    }
    for name, (size, more) in FIRS.items():
        out[name] = conifer(*size, **more)
        out[name + "-mid"] = conifer(*size[:3], 16 if name == "fir-c" else 44, **more, simple=True)
        out[name + "-low"] = cards(name.replace("fir", "pine"), *EXTENT[name.replace("fir", "pine")])
    few = None
    for i, (x, z, s) in enumerate(((0, 0, 0.9), (0.75, 0.25, 0.55), (-0.5, 0.6, 0.45), (0.2, -0.75, 0.35))):
        few = boulder((s, s * 0.6, s * 0.85), 30 + i, 13, (x, s * 0.14, z), few)
    out["rock-c"] = few
    return out


# ── The cabin: a picture with strips that run on, and swatches ────────────────
SPAN = 4.0  # metres that the width of the picture covers
#: name: top and height in pixels of 1024, roughness, metalness
STRIPS = {
    "log-a": (4, 76, 0.88, 0),
    "log-b": (88, 76, 0.88, 0),
    "log-c": (172, 76, 0.88, 0),
    "plank": (256, 116, 0.9, 0),
    "plank-warm": (380, 116, 0.62, 0),
    "roof": (504, 92, 0.5, 0.1),
    "masonry": (604, 196, 0.95, 0),
}
HOUSE_WIDE = 1536  # pixels: the strips above lie in the first 1024, the wood of the room stands beside them
#: Wood of the room, finer than outside because it is seen from a step away: left edge and width in
#: pixels, metres across, roughness. The grain runs upwards over the whole height and closes on itself.
INDOOR = {"log-in": (1028, 232, 0.384, 0.85), "floor": (1268, 124, 0.15, 0.62), "wood-in": (1400, 124, 0.15, 0.75)}
INDOOR_SPAN = 2.4  # metres that the height of the picture covers
#: Pictures that do not run on: left, top, width, height; they share a roughness with their row.
PANELS = {
    "solar": (4, 808, 248, 160),
    "screen": (260, 808, 160, 100),
    "window": (428, 808, 100, 100),
    "ends": (4 + 532, 808, 96, 96),
    "split": (640, 808, 380, 160),
    "snow": (262, 918, 360, 48),
}
ROWS = {"matte": (976, 0.9, 0), "satin": (992, 0.42, 0), "metal": (1008, 0.45, 0.25)}
SWATCH = {
    "matte": {
        "section": (112, 96, 78), "wool": (146, 138, 124), "wool-red": (132, 82, 70), "canvas": (134, 126, 104), "leather": (92, 70, 54),
        "soot": (46, 46, 45), "paper": (226, 221, 209), "cloth": (196, 186, 166), "rope": (170, 152, 120), "clay": (168, 124, 98), "dark": (40, 38, 35),
        "ash": (120, 118, 113), "green": (96, 106, 84), "spine-a": (140, 92, 76), "spine-b": (104, 112, 104), "spine-c": (186, 168, 130), "char": (74, 64, 55), "earth": (116, 98, 79),
    },
    "satin": {
        "white": (232, 232, 228), "white-edge": (212, 213, 210), "grey": (150, 153, 153), "graphite": (66, 68, 70), "black": (34, 35, 37),
        "cable": (60, 62, 64), "enamel": (214, 212, 202), "barrel": (72, 84, 78), "lamp": (250, 232, 196), "led": (226, 232, 224), "oak": (172, 134, 94), "oak-dark": (124, 92, 64), "frame": (146, 118, 88), "key": (48, 50, 52),
        "paint": (126, 134, 122),
    },
    "metal": {"steel": (188, 191, 191), "galvanised": (182, 186, 186), "iron": (70, 70, 70), "copper": (176, 122, 92), "pipe": (104, 106, 106)},
}  # fmt: skip


def house_picture():
    """Weathered logs and boards, sheet metal, dry stone, and the small pictures; each strip closes on itself."""
    from PIL import Image, ImageDraw

    size = 1024
    out = np.zeros((size, HOUSE_WIDE, 3), np.float32)
    rough = np.zeros((size, HOUSE_WIDE // 64, 3), np.uint8)
    rough[..., 0] = 255
    r = np.random.default_rng(31)

    def grain(h, w, along, across, seed):
        """Noise that is long in x and closes in x."""
        g = np.random.default_rng(seed).normal(0, 1, (h, w))
        g = gaussian_filter(g, (across, along), mode=("nearest", "wrap"))
        return g / g.std()

    def put(name, c):
        top, h, rr, mm = STRIPS[name]
        out[top : top + h, :size] = c
        out[top - 4 : top, :size], out[top + h : top + h + 4, :size] = c[0], c[-1]
        rough[top - 4 : top + h + 4, :16, 1:] = round(rr * 255), round(mm * 255)

    x = np.arange(size)
    for k, name in enumerate(("log-a", "log-b", "log-c")):
        h = STRIPS[name][1]
        v = np.linspace(-1, 1, h)[:, None]
        tone = 0.5 + 0.17 * grain(h, size, 60, 1.2, 40 + k) + 0.12 * grain(h, size, 14, 0.6, 50 + k) + 0.12 * grain(h, size, 170, 14, 60 + k)
        c = mix(np.array([112, 92, 72.0]), np.array([190, 165, 133.0]), np.clip(tone, 0, 1.15))
        c = mix(c, np.array([172, 166, 154.0]), np.clip(0.30 + 0.22 * grain(h, size, 120, 10, 70 + k) - 0.25 * v, 0, 0.75))  # silver where rain and sun reach
        for _ in range(7):  # cracks from drying
            y0, x0, length = r.uniform(0.15, 0.85) * h, r.integers(0, size), r.integers(160, 560)
            xs = np.arange(length)
            ys = y0 + 2.2 * np.sin(xs / 70 + r.uniform(0, 6)) + 1.1 * np.sin(xs / 23)
            deep = np.sin(np.pi * xs / length) ** 0.5
            rows = np.arange(h)[:, None]
            dark = np.exp(-(((rows - ys[None]) / 0.8) ** 2)) * 0.62 + np.exp(-(((rows - ys[None] - 1.4) / 1.4) ** 2)) * 0.22
            c[:, (x0 + xs) % size] *= (1 - np.clip(dark, 0, 0.7) * deep[None])[..., None]
        for _ in range(9):  # knots
            kx, ky, kr = r.integers(0, size), r.uniform(0.2, 0.8) * h, r.uniform(2.5, 5)
            dx = (x - kx + size // 2) % size - size // 2
            d = np.hypot(dx[None] / 1.5, np.arange(h)[:, None] - ky) / kr
            c *= (1 - 0.5 * np.exp(-(d**2)) + 0.12 * np.exp(-((d - 1.6) ** 2) * 4))[..., None]
        put(name, c * (1 - 0.35 * np.abs(v) ** 5)[..., None])
    for name, lo, hi, boards, joint in (("plank", (118, 104, 88), (188, 174, 152), 4, 0.40), ("plank-warm", (150, 112, 76), (204, 168, 124), 4, 0.62)):
        h = STRIPS[name][1]
        c = np.zeros((h, size, 3))
        each = h // boards
        for b in range(boards):
            g = 0.5 + 0.18 * grain(each, size, 70, 1.0, 80 + b + len(name)) + 0.12 * grain(each, size, 240, 5, 90 + b + len(name)) + r.normal(0, 0.09)
            q = mix(np.array(lo, float), np.array(hi, float), np.clip(g, 0, 1.1))
            for _ in range(3):
                kx, ky = r.integers(0, size), r.uniform(0.25, 0.75) * each
                dx = (x - kx + size // 2) % size - size // 2
                q *= (1 - 0.45 * np.exp(-((dx[None] / 5) ** 2) - ((np.arange(each)[:, None] - ky) / 3) ** 2))[..., None]
            q[:1] *= joint
            q[-1:] *= joint + 0.15
            c[b * each : (b + 1) * each] = q
        put(name, c)
    h = STRIPS["roof"][1]
    g = 0.5 + 0.10 * grain(h, size, 26, 20, 100) + 0.06 * grain(h, size, 3, 1, 101) + 0.10 * grain(h, size, 120, 2, 102)
    c = mix(np.array([96, 102, 98.0]), np.array([142, 147, 142.0]), np.clip(g, 0, 1))
    c = mix(c, np.array([132, 104, 82.0]), np.clip(grain(h, size, 40, 3, 103) - 1.7, 0, 1) * 0.6)
    put("roof", c)
    # Dry stone: courses of uneven blocks with dark joints.
    h = STRIPS["masonry"][1]
    c = np.zeros((h, size, 3)) + (52, 49, 45)
    y = 0
    k = 4
    big = Image.new("RGB", (size * k, h * k), (52, 49, 45))
    d = ImageDraw.Draw(big)
    while y < h:
        tall = int(r.integers(20, 42))
        tall = h - y if h - y - tall < 18 else tall
        xs = [0]
        while xs[-1] < size:
            xs.append(xs[-1] + int(r.integers(26, 100)))
        xs[-1] = size
        if xs[-1] - xs[-2] < 20:
            xs.pop(-2)
        for a, b in zip(xs, xs[1:]):
            tone = r.uniform(0.15, 0.95)
            colour = mix(mix(np.array([98, 95, 90.0]), np.array([168, 161, 149.0]), tone), np.array([140, 122, 102.0]), r.uniform(0, 0.45))
            e = r.uniform(1.2, 4, 8)
            box = [(a + e[0], y + e[1] + 3), (a + e[2] + 5, y + e[3]), (b - e[4] - 5, y + e[5]), (b - e[6], y + e[7] + 4), (b - e[0], y + tall - e[1] - 3), (b - e[3] - 4, y + tall - e[2]), (a + e[5] + 6, y + tall - e[4]), (a + e[7], y + tall - e[6] - 4)]
            d.polygon([(p * k, q * k) for p, q in box], fill=tuple(int(q) for q in colour))
        y += tall
    c = np.asarray(big.resize((size, h), Image.LANCZOS), float)
    edge = gaussian_filter(c.mean(2), 2.2, mode=("nearest", "wrap"))
    c = c * (1 + 0.10 * grain(h, size, 2.2, 1.6, 110) + 0.08 * grain(h, size, 9, 7, 111))[..., None]
    c = c * (1 + np.clip((np.roll(edge, 2, 0) - np.roll(edge, -2, 0)) / -90, -0.3, 0.3))[..., None]
    put("masonry", c)

    # The room: peeled logs, worn boards of the floor, planed pine. Fine lines, hardly a knot.
    for k, (name, lo, hi) in enumerate((("log-in", (136, 116, 94), (194, 172, 144)), ("floor", (104, 86, 68), (156, 134, 108)), ("wood-in", (168, 142, 110), (206, 182, 148)))):
        left, w, across, rr = INDOOR[name]
        fine = w / across / 600  # pixels in 1/600 m
        g = 0.5 + 0.13 * grain(w, size, 90, 0.55 * fine, 120 + k) + 0.10 * grain(w, size, 160, 1.7 * fine, 130 + k) + 0.10 * grain(w, size, 260, 9 * fine, 140 + k)
        c = mix(np.array(lo, float), np.array(hi, float), np.clip(g, 0, 1.1))
        rows = np.arange(w)[:, None]
        if name == "log-in":
            c = mix(c, np.array([186, 172, 150.0]), np.clip(0.18 + 0.16 * grain(w, size, 200, 26, 150), 0, 0.5))
            for _ in range(5):  # thin cracks from drying
                y0, x0, length = r.uniform(0.15, 0.85) * w, r.integers(0, size), r.integers(120, 420)
                xs = np.arange(length)
                ys = y0 + 1.5 * np.sin(xs / 90 + r.uniform(0, 6))
                dark = np.exp(-(((rows - ys[None]) / 0.7) ** 2)) * 0.42 * np.sin(np.pi * xs / length)[None] ** 0.5
                c[:, (x0 + xs) % size] *= (1 - dark)[..., None]
        for _ in range({"log-in": 7, "floor": 2, "wood-in": 3}[name]):  # small pale knots
            kx, ky, kr = r.integers(0, size), r.uniform(0.15, 0.85) * w, r.uniform(1.6, 2.8)
            dx = (x - kx + size // 2) % size - size // 2
            c *= (1 - 0.24 * np.exp(-((np.hypot(dx[None] / 1.3, rows - ky) / kr) ** 2)))[..., None]
        if name == "floor":
            c *= (1 - 0.45 * np.exp(-(np.minimum(rows, w - 1 - rows) / 1.2) ** 2))[..., None]
        c = np.moveaxis(c, 0, 1)
        out[:, left : left + w] = c
        out[:, left - 4 : left], out[:, left + w : left + w + 4] = c[:, :1], c[:, -1:]
        rough[:, round((left - 4) / 64) : round((left + w + 4) / 64), 1] = round(rr * 255)

    # Snow on the roof: from its wet edge (below) to the dry middle, with soft hollows.
    x0, y0, w, h = PANELS["snow"]
    rim = 1 - (np.arange(h)[:, None] + 0.5) / h
    g = 0.5 * grain(h, w, 16, 7, 160) + 0.5 * grain(h, w, 5, 3, 161)
    c = mix(np.array([136, 146, 155.0]), np.array([200, 203, 207.0]), np.broadcast_to(smooth(0.0, 0.30, rim), (h, w)))
    c = mix(c, np.array([168, 175, 184.0]), np.clip(0.25 + 0.38 * g, 0, 0.9))
    out[y0 - 3 : y0 + h + 3, x0 - 3 : x0 + w + 3] = c.mean((0, 1))
    out[y0 : y0 + h, x0 : x0 + w] = c

    # Small pictures.
    def draw(name, paint_it, rr):
        x0, y0, w, h = PANELS[name]
        im = Image.new("RGB", (w * 4, h * 4))
        paint_it(ImageDraw.Draw(im), w * 4, h * 4)
        a = np.asarray(im.resize((w, h), Image.LANCZOS), float)
        out[y0 - 3 : y0 + h + 3, x0 - 3 : x0 + w + 3] = a.mean((0, 1))
        out[y0 : y0 + h, x0 : x0 + w] = a

    def solar(d, w, h):
        d.rectangle((0, 0, w, h), fill=(168, 171, 172))
        e = w * 0.018
        d.rectangle((e, e, w - e, h - e), fill=(62, 62, 61))
        n, m = 10, 6
        cw, ch = (w - 2 * e - 8) / n, (h - 2 * e - 8) / m
        for i in range(n):
            for j in range(m):
                x0, y0 = e + 4 + i * cw, e + 4 + j * ch
                q = int(r.integers(-2, 3))
                d.rounded_rectangle((x0 + 2, y0 + 2, x0 + cw - 3, y0 + ch - 3), 8, fill=(39 + q, 39 + q, 38 + q))
                for s in (0.5,):
                    d.line((x0 + cw * s, y0, x0 + cw * s, y0 + ch), fill=(78, 80, 84), width=2)

    def screen(d, w, h):
        """A letter that is being written: grey lines for words."""
        d.rectangle((0, 0, w, h), fill=(236, 236, 231))
        d.rectangle((0, 0, w, h * 0.09), fill=(206, 207, 203))
        d.rectangle((0, h * 0.09, w * 0.24, h), fill=(222, 222, 216))
        for j in range(6):
            d.rectangle((w * 0.03, h * (0.16 + 0.1 * j), w * (0.15 + 0.05 * r.uniform()), h * (0.185 + 0.1 * j)), fill=(168, 169, 165))
        d.rectangle((w * 0.29, h * 0.16, w * 0.62, h * 0.205), fill=(96, 98, 98))
        for j in range(8):
            d.rectangle((w * 0.29, h * (0.29 + 0.07 * j), w * (0.72 + 0.2 * r.uniform()) if j % 4 != 3 else w * 0.5, h * (0.31 + 0.07 * j)), fill=(158, 160, 157))

    def window(d, w, h):
        d.rectangle((0, 0, w, h), fill=(52, 56, 57))
        d.rectangle((0, 0, w * 0.2, h), fill=(150, 142, 126))
        d.rectangle((w * 0.82, 0, w, h), fill=(142, 134, 118))
        for a, b, c, e in ((0, 0, w, h * 0.07), (0, h * 0.93, w, h), (0, 0, w * 0.07, h), (w * 0.93, 0, w, h), (w * 0.47, 0, w * 0.53, h), (0, h * 0.47, w, h * 0.52)):
            d.rectangle((a, b, c, e), fill=(146, 118, 88))

    def ends(d, w, h):
        d.rectangle((0, 0, w, h), fill=(120, 98, 74))
        for k in range(26, 0, -1):
            q = w * 0.52 * k / 26
            t = 0.86 + 0.14 * (k % 2) + r.uniform(-0.03, 0.03)
            d.ellipse((w / 2 - q, h / 2 - q * 0.96, w / 2 + q, h / 2 + q * 0.96), fill=(int(178 * t), int(150 * t), int(114 * t)))
        for k in range(7):
            a = r.uniform(0, 6.28)
            d.line((w / 2, h / 2, w / 2 + math.cos(a) * w * 0.42, h / 2 + math.sin(a) * h * 0.42), fill=(112, 90, 68), width=3)

    def split(d, w, h):
        """A wood pile from the front, for the simpler versions."""
        d.rectangle((0, 0, w, h), fill=(48, 41, 34))
        for j in range(9):
            for i in range(24):
                x0, y0, q = (i + 0.5 * (j % 2) + r.uniform(-0.1, 0.1)) * w / 23.5, (j + 0.5) * h / 9, h / 18 * r.uniform(0.85, 1.12)
                t = r.uniform(0.7, 1.05)
                a0 = r.uniform(0, 6.28)
                pts = [(x0 + q * math.cos(a0 + a) * r.uniform(0.85, 1.1), y0 + q * math.sin(a0 + a) * r.uniform(0.85, 1.1)) for a in np.linspace(0, 6.28, int(r.integers(4, 8)))[:-1]]
                d.polygon(pts, fill=(int(184 * t), int(154 * t), int(116 * t)))

    for name, fn, rr in (("solar", solar, 0.3), ("screen", screen, 0.3), ("window", window, 0.3), ("ends", ends, 0.9), ("split", split, 0.9)):
        draw(name, fn, rr)
    rough[800:972, :16, 1] = round(0.45 * 255)
    rough[912:972, 4:10, 1] = round(0.9 * 255)
    for kind, (top, rr, mm) in ROWS.items():
        for i, colour in enumerate(SWATCH[kind].values()):
            out[top : top + 16, i * 32 : i * 32 + 32] = colour
        rough[top : top + 16, :16, 1:] = round(rr * 255), round(mm * 255)
    return np.uint8(np.clip(answer(np.clip(out, 0, 255), 0.7), 0, 255)), rough


def house_kit():
    """The collector of faces of the home of Part 04, which lays strips of the picture along the grain."""
    import build_home

    class Timber(build_home.Model):
        turn, tilt = staticmethod(build_home.turn), staticmethod(build_home.tilt)

        def __init__(self, name, level=0):
            super().__init__(name, level)
            self.along, self.grains = None, []
            self.dice = np.random.default_rng(sum(map(ord, name)))
            self.indoors = np.random.default_rng(7 + sum(map(ord, name)))

        def add(self, v, faces, finish, normals=None, both=False, uv=None):
            if both:
                self.add(v, [tuple(q)[::-1] for q in faces], finish, None if normals is None else -np.asarray(normals, float), uv=uv)
            super().add(v, faces, finish, normals, False, uv)
            a = np.asarray(v, float)
            g = self.along if self.along is not None else int(np.argmax(np.ptp(a, axis=0)))
            grain = self.m[:3, :3] @ np.eye(3)[g]
            at = self.v[-1] @ grain
            dice = self.indoors if finish.partition("@")[0] in INDOOR else self.dice
            self.grains += [(grain, at.min(), np.ptp(at), dice.uniform(0, 1), dice.uniform(0, 1))] * len(faces)

        def dress(self, ob, materials, light):
            me = ob.data
            p = np.vstack(self.v)
            uv, colour, index, slots, k = [], [], [], {}, 0
            share = 1024 / HOUSE_WIDE

            def ways(a, grain):
                """Directions of a face: its normal, the grain in it, and across."""
                flat = np.cross(a, np.roll(a, -1, 0)).sum(0)
                flat = flat / (np.linalg.norm(flat) or 1)
                g = grain - flat * (grain @ flat)
                if np.linalg.norm(g) < 0.3:
                    g = np.cross(flat, (0.3, 0.9, 0.2))
                g /= np.linalg.norm(g)
                return flat, g, np.cross(flat, g)

            def lay(a, grain):
                _, g, c = ways(a, grain)
                return a @ g, a @ c

            for q, n, name, own, (grain, start, length, o1, o2) in zip(self.f, self.n, self.finish, self.uv, self.grains):
                key, _, tone = name.partition("@")
                kind = "glass" if key == "pane" else "house"
                index.append(slots.setdefault(kind, len(slots)))
                a = p[list(q)]
                if key in INDOOR:
                    left, w, reach, _ = INDOOR[key]
                    if own is None:
                        u, c = lay(a, grain)
                        long, wide = np.ptp(u), np.ptp(c)
                        u = (u - u.min()) / max(INDOOR_SPAN, long) + o1 * max(0, 1 - long / INDOOR_SPAN)
                        c = (c - c.min()) / max(reach, wide) + o2 * max(0, 1 - wide / reach)
                        own = zip(np.clip(u, 0, 1), np.clip(c, 0.01, 0.99))
                    uv += [((left + c * w) / HOUSE_WIDE, u) for u, c in own]
                elif key == "pane":
                    uv += [(0.5, 0.5)] * len(q)
                elif key in STRIPS:
                    top, h, *_ = STRIPS[key]
                    if own:
                        uv += [(u / SPAN * share, 1 - (top + (1 - w) * h) / 1024) for u, w in own]
                    else:
                        # Positions stay inside the picture; pieces longer than it stretch the grain a little.
                        flat, g, c = ways(a, grain)
                        u, w = a @ g, a @ c
                        own_way = g @ grain > 0.9
                        low, long = (start, length) if own_way else (u.min(), np.ptp(u))
                        u = (u - low) / max(SPAN, long) + o1 * max(0, 1 - long / SPAN)
                        reach = h / 1024 * SPAN
                        wide = np.ptp(w)
                        w = (w - w.min()) / max(reach, wide)
                        if key == "masonry":
                            w = (a[:, 1] + 0.02) / 0.86 if abs(flat[1]) < 0.7 else w
                        else:
                            w = w + o2 * (1 - min(1, wide / reach))
                        uv += [(float(x) * share, 1 - (top + (1 - y) * h) / 1024) for x, y in zip(np.clip(u, 0, 1), np.clip(w, 0.01, 0.99))]
                elif key in PANELS:
                    x0, y0, w, h = PANELS[key]
                    uv += [((x0 + u * w) / HOUSE_WIDE, 1 - (y0 + (1 - t) * h) / 1024) for u, t in own]
                else:
                    row = next(r for r, s in SWATCH.items() if key in s)
                    uv += [((list(SWATCH[row]).index(key) * 32 + 16) / HOUSE_WIDE, 1 - (ROWS[row][0] + 8) / 1024)] * len(q)
                for _ in q:
                    if kind == "glass":
                        colour.append((1, 1, 1, 1))
                    else:
                        colour.append((*np.full(3, light[k] * float(tone or 1)), 1))
                        k += 1
            me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array(uv, float).ravel())
            layer = me.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
            layer.data.foreach_set("color", np.clip(np.array(colour, np.float32), 0, 1).ravel())
            me.color_attributes.active_color = layer
            me.color_attributes.render_color_index = 0
            for kind in slots:
                me.materials.append(materials[kind])
            me.polygons.foreach_set("material_index", index)
            return ob

        # ── Pieces of a cabin ──
        def log(self, p, q, r, finish=None, sides=10, step=1.7, caps=True, room=None):
            """A round log from p to q; the picture covers each half of it once. `room` is the direction of the
            room and the stretch of the log, in metres from p, whose half on that side belongs to it."""
            p, q = np.asarray(p, float), np.asarray(q, float)
            length = np.linalg.norm(q - p)
            d = (q - p) / length
            up = np.array([0, 1.0, 0]) if abs(d[1]) < 0.9 else np.array([1.0, 0, 0])
            side = np.cross(d, up)
            side /= np.linalg.norm(side)
            up = np.cross(side, d)
            n = max(1, round(length / step)) if self.level == 0 else 1
            finish = finish or ("log-a", "log-b", "log-c")[int(self.dice.integers(3))] + f"@{self.dice.uniform(0.86, 1.06):.2f}"
            start, reach = self.dice.uniform(0, max(0, SPAN - length)), min(length, SPAN)
            a = np.linspace(-np.pi / 2, np.pi / 2, sides // 2 + 1)
            m = len(a)

            def strip(half, at, finish, along):
                """The half of the log between some distances from p; `along` gives the place in the picture."""
                ring = np.cos(a)[:, None] * side * half + np.sin(a)[:, None] * up
                v, nn, uv = [], [], []
                for t, u in zip(at, along):
                    v += list(p + d * t + ring * r)
                    nn += list(ring)
                    uv += [(u, (k + 0.5) / m) for k in range(m)]
                faces = [(i * m + k, (i + 1) * m + k, (i + 1) * m + k + 1, i * m + k + 1) for i in range(len(at) - 1) for k in range(m - 1)]
                # The right way round follows from the directions.
                a0 = np.array([v[i] for i in faces[0]])
                if np.cross(a0[1] - a0[0], a0[2] - a0[0]) @ nn[faces[0][1]] < 0:
                    faces = [c[::-1] for c in faces]
                self.add(v, faces, finish, nn, uv=uv)

            for half in (1, -1):
                parts = [(0.0, length)]
                if room and side * half @ np.asarray(room[0], float) > 0.5:
                    s0, s1 = (float(np.clip(c, 0, length)) for c in room[1:])
                    parts = [(u, v) for u, v in ((0.0, s0), (s1, length)) if v - u > 0.01]
                    if s1 - s0 > 0.01:
                        self.inner(strip, half, s0, s1)
                for u, v in parts:
                    at = np.linspace(u, v, max(1, round(n * (v - u) / length)) + 1)
                    strip(half, at, finish, start + reach * at / length)
            if caps:
                a = np.arange(sides) * 2 * np.pi / sides
                ring = np.cos(a)[:, None] * side + np.sin(a)[:, None] * up
                for end, way in ((p, -1), (q, 1)):
                    c = [tuple(range(sides))]
                    v = end + ring * r
                    if np.cross(v[1] - v[0], v[2] - v[0]) @ (d * way) < 0:
                        c = [c[0][::-1]]
                    self.add(v, c, "ends", uv=[(0.5 + 0.48 * math.cos(b), 0.5 + 0.48 * math.sin(b)) for b in a])

        def inner(self, strip, half, s0, s1):
            """The side of a log that the room sees: cut where the picture begins again, and finer in the corners,
            where the light falls off."""
            begin = self.indoors.uniform(0, INDOOR_SPAN)
            tone = f"log-in@{self.indoors.uniform(0.88, 1.06):.2f}"
            cuts = [s0, s1] + [c for c in np.arange(-begin, s1, INDOOR_SPAN) if s0 + 0.02 < c < s1 - 0.02]
            if self.level == 0:
                cuts += [c for c in (s0 + 0.16, s0 + 0.5, s1 - 0.5, s1 - 0.16, 0.5 * (s0 + s1)) if s0 < c < s1]
            cuts = np.unique(np.round(cuts, 4))
            block = np.floor((0.5 * (cuts[1:] + cuts[:-1]) + begin) / INDOOR_SPAN)
            for k in np.unique(block):
                own = np.flatnonzero(block == k)
                at = cuts[own[0] : own[-1] + 2]
                strip(half, at, tone, np.clip((at + begin) / INDOOR_SPAN - k, 0, 1))

        def board(self, x0, x1, y0, y1, z0, z1, finish="plank", along=None, skip="", c=0.0):
            old, self.along = self.along, along
            self.box(x0, x1, y0, y1, z0, z1, finish, skip, c)
            self.along = old

        def ring_top(self, x0, x1, z0, z1, top, thick, finish, c=0.005, step=0.1):
            """A table top with a rounded edge; its face is divided so that things on it can darken it."""
            xs, zs = (np.linspace(a + c, b - c, round((b - a) / step) + 1) for a, b in ((x0, x1), (z0, z1)))
            n = len(xs)
            self.add([(x, top, z) for z in zs for x in xs], [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(len(zs) - 1) for i in range(n - 1)], finish, [(0, 1, 0)] * n * len(zs))
            rows = []
            for out, y, lean in ((c, top, 1.0), (0.3 * c, top - 0.3 * c, 0.7), (0, top - c, 0.0), (0, top - thick + c, 0.0), (0.5 * c, top - thick, -0.7)):
                rows.append([((x0 + out if sx < 0 else x1 - out, y, z0 + out if sz < 0 else z1 - out), (sx, lean, sz)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))])
            for (u, w), way in (((0, 1), (0, 0, 1)), ((1, 2), (1, 0, 0)), ((2, 3), (0, 0, -1)), ((3, 0), (-1, 0, 0))):
                v = [row[k][0] for row in rows for k in (u, w)]
                nn = [np.array(way) * math.sqrt(1 - row[0][1][1] ** 2) + (0, row[0][1][1], 0) for row in rows for _ in range(2)]
                self.add(v, [(2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i) for i in range(len(rows) - 1)], finish, nn)
            self.quad((x0, top - thick, z0), (x1, top - thick, z0), (x1, top - thick, z1), (x0, top - thick, z1), finish)

        def picture(self, a, b, c, d, name):
            self.add([a, b, c, d], [(0, 1, 2, 3)], name, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])

    return Timber


# ── The cabin: its parts ─────────────────────────────────────────────────────
FLOOR, PLATE, RIDGE = 0.8, 3.2, 6.6
EAVE, VERGE = 3.6, (-5.5, 4.35)
LOG = 0.122
WX, WZ = 3.9, 2.9  # middle lines of the walls
CUT = 1.5  # where the part of the south wall begins that comes off
OPEN = {
    "south": [(0.2, 1.1, 1.75, 2.65), (1.95, 3.15, 1.7, 2.7)],
    "west": [(-1.6, -0.7, 1.75, 2.65), (1.1, 2.0, FLOOR, 2.8)],
    "north": [(-2.6, -1.7, 1.75, 2.65)],
    "east": [],
}
MAST = (4.5, 0.6)
MAST_TOP = 7.6
TILT = 20
ROUTER = (3.56, 1.54, 1.42, -62)
ROUTER_SIZE = (0.199, 0.0803, 0.0289)  # two thirds of the one that the maker publishes: beside a laptop that one looks like a loaf
LAPTOP = (3.34, 1.54, 0.74, -52)
LAMP = (3.6, 1.54, 0.24)
CABLE = [(4.5, 7.655, 0.586), (4.5, 7.60, 0.67), (4.5, 7.42, 0.634), (4.5, 4.2, 0.634), (4.06, 4.02, 0.74), (4.06, 2.62, 0.74), (4.06, 2.38, 1.2), (4.06, 2.48, 1.62), (3.73, 2.5, 1.62), (3.73, 1.72, 1.62), (3.70, 1.57, 1.45), (3.573, 1.565, 1.413)]  # fmt: skip


def wall(M, along, fixed, lo, hi, holes, shift=0.0, ends=(0.34, 0.34), top=PLATE + 0.02):
    """Courses of logs along x ("x") or z ("z"), cut at the openings."""
    pitch = 0.2185
    n = round((top - FLOOR) / pitch)
    if shift > 0 and along == "z" and M.level < 2:
        # These logs lie half a course higher: a squared sill closes the space below, except at the door.
        pieces = [(lo, hi)]
        for a, b, c, _ in holes:
            if c < FLOOR + 0.15:
                pieces = [q for u, v in pieces for q in (((u, a), (b, v)) if u < a and b < v else ((u, v),))]
        for u, v in pieces:
            M.board(fixed - 0.105, fixed + 0.105, FLOOR - 0.02, FLOOR + 0.15, u, v, "plank@0.9", 2, "b")
    for i in range(n + (shift > 0)):
        y = FLOOR + 0.11 + i * pitch + shift * pitch
        r = LOG if y < top - 0.05 else LOG * 0.8
        e0, e1 = (q * M.dice.uniform(0.82, 1.1) for q in ends)
        pieces = [(lo - e0, hi + e1)]
        for a, b, c, d in holes:
            if c - 0.02 < y < d + 0.02:
                pieces = [q for u, v in pieces for q in (((u, a), (b, v)) if u < a and b < v else ((u, v),))]
        for u, v in pieces:
            if along == "z":  # the ends stay under the roof
                under = RIDGE - 0.17 - (y + r)
                u, v = max(u, -under), min(v, under)
            if v - u < 0.05:
                continue
            p, q = ((u, y, fixed), (v, y, fixed)) if along == "x" else ((fixed, y, u), (fixed, y, v))
            # Beyond the crossing wall a log is outside on both sides.
            end, way = (WX, (0, 0, -np.sign(fixed))) if along == "x" else (WZ, (-np.sign(fixed), 0, 0))
            M.log(p, q, r, sides=10 if M.level == 0 else 6, caps=M.level == 0 or u < lo or v > hi, room=(way, -end - u, end - u))


def opening(M, x0, x1, y0, y1, door=False, panes=(2, 2)):
    """Casing, sash and panes of a window in a wall whose outer face is z = 0; the wall is 0.24 thick."""
    w, deep = 0.10, -0.25
    old, M.along = M.along, None
    for z0, z1 in ((0.0, 0.035), (deep - 0.03, deep)):
        M.board(x0 - w, x0 + 0.012, y0 - (0 if door else 0.03), y1 + 0.012, z0, z1, "plank@1.12", 1)
        M.board(x1 - 0.012, x1 + w, y0 - (0 if door else 0.03), y1 + 0.012, z0, z1, "plank@1.06", 1)
        M.board(x0 - w - 0.03, x1 + w + 0.03, y1, y1 + w + 0.02, z0, z1 + (0.012 if z0 == 0 else 0), "plank@1.1", 0)
        if not door:
            M.board(x0 - w - 0.04, x1 + w + 0.04, y0 - 0.055, y0 + 0.005, z0 - 0.0, z1 + (0.06 if z0 == 0 else 0.0), "plank@1.15", 0)
    for x in (x0, x1):
        M.board(min(x, x + (0.02 if x == x0 else -0.02)), max(x, x + (0.02 if x == x0 else -0.02)), y0, y1, deep, 0.0, "plank-warm@0.86", 1)
    for y in (y0, y1):
        M.board(x0, x1, min(y, y + (0.02 if y == y0 else -0.02)), max(y, y + (0.02 if y == y0 else -0.02)), deep, 0.0, "plank-warm@0.86", 0)
    if door:
        return
    a, b, c, d, z = x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02, -0.10
    M.ring(a, b, c, d, 0.05, z - 0.04, z, "enamel")
    with M.at(M.turn(180, 0, 0, 2 * z - 0.04)):
        M.ring(-b, -a, c, d, 0.05, z - 0.04, z, "enamel")
    for i in range(1, panes[0]):
        x = a + (b - a) * i / panes[0]
        M.box(x - 0.012, x + 0.012, c + 0.05, d - 0.05, z - 0.032, z - 0.006, "enamel", "bt")
    for j in range(1, panes[1]):
        y = c + (d - c) * j / panes[1]
        M.box(a + 0.05, b - 0.05, y - 0.012, y + 0.012, z - 0.032, z - 0.006, "enamel", "lr")
    M.quad((a + 0.05, c + 0.05, z - 0.02), (b - 0.05, c + 0.05, z - 0.02), (b - 0.05, d - 0.05, z - 0.02), (a + 0.05, d - 0.05, z - 0.02), "pane")
    M.along = old


def windows(M, side, holes):
    """The openings of one wall, with x to the right as seen from outside."""
    m = {"south": M.turn(0, 0, 0, WZ + LOG), "north": M.turn(180, 0, 0, -WZ - LOG), "west": M.turn(-90, -WX - LOG, 0, 0), "east": M.turn(90, WX + LOG, 0, 0)}[side]
    for a, b, c, d in holes:
        if side == "north":
            a, b = -b, -a
        elif side == "east":
            a, b = -b, -a
        with M.at(m):
            if M.level == 2:
                M.picture((a, c, 0.02), (b, c, 0.02), (b, d, 0.02), (a, d, 0.02), "window")
            else:
                opening(M, a, b, c, d, door=c <= FLOOR + 0.01, panes=(2, 2) if b - a < 1 else (3, 2))


def gable(M, x, out):
    """Upright boards with cover strips above the logs; `out` is −1 to the west, 1 to the east."""
    under = lambda z: RIDGE - 0.30 - abs(z)  # noqa: E731
    step = 0.205 if M.level == 0 else 0.6
    edges = np.arange(-3.08, 3.09, step)
    M.along = 1
    for k, (a, b) in enumerate(zip(edges, edges[1:])):
        tone = f"plank@{M.dice.uniform(0.82, 1.1):.2f}"
        y0 = PLATE - 0.04 + (0.02 * M.dice.uniform(-1, 1) if M.level == 0 else 0)
        hole = out < 0 and a > -0.45 and b < 0.45
        mid = [0.0] if a < 0 < b else []
        for lo, hi in ((y0, 4.25), (4.95, None)) if hole else ((y0, None),):
            zs = [a, *mid, b]
            v = [(x, lo, z) for z in zs] + [(x, hi or under(z), z) for z in zs]
            n = len(zs)
            f1 = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
            M.add(v, f1 if out < 0 else [q[::-1] for q in f1], tone, [(out, 0, 0)] * len(v))
            if M.level == 0:
                w = [(x - out * 0.04, *q[1:]) for q in v]
                M.add(w, f1 if out > 0 else [q[::-1] for q in f1], "plank-warm@0.8", [(-out, 0, 0)] * len(v))
                if lo == y0:
                    M.add([(x, y0, a), (x, y0, b), (x - out * 0.04, y0, b), (x - out * 0.04, y0, a)], [(0, 3, 2, 1) if out < 0 else (0, 1, 2, 3)], tone)
        if M.level == 0 and under(a) > y0 + 0.15 and not (hole and abs(a) < 0.4):
            M.board(min(x, x + out * 0.016), max(x, x + out * 0.016), y0 + 0.01, under(a), a - 0.024, a + 0.024, f"plank@{M.dice.uniform(0.9, 1.15):.2f}", 1, "bt")
    M.along = None


def slope(M, south):
    """The frame of one side of the roof: x along the ridge, y out of the roof, z down the slope."""
    return M.at((M.turn(0, 0, RIDGE, 0) if south else M.turn(180, 0, RIDGE, 0)) @ M.tilt(45))


def roof(M):
    r2 = math.sqrt(2)
    long = EAVE * r2
    for south in (True, False):
        x0, x1 = VERGE if south else (-VERGE[1], -VERGE[0])
        with slope(M, south):
            # Sheets of 0.42 m with upright seams, laid down the slope; a lap halfway.
            M.along = 2
            xs = np.linspace(x0, x1, 25 if M.level == 0 else 7 if M.level == 1 else 2)
            for i, (a, b) in enumerate(zip(xs, xs[1:])):
                for s0, s1, lift in ((0, 2.62, 0.004), (2.6, long, 0.0)) if M.level == 0 else ((0, long, 0.0),):
                    n = 3 if M.level == 0 else 1
                    zs = np.linspace(s0, s1, n + 1)
                    v = [(x, lift, z) for z in zs for x in (a, b)]
                    M.add(v, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(n)], f"roof@{M.dice.uniform(0.93, 1.05):.2f}", [(0, 1, 0)] * len(v))
                if M.level < 2 and i:
                    M.box(a - 0.011, a + 0.011, 0, 0.032, 0.02, long, "roof@1.06", "bn")
            # Boards below, rafters that show under the eaves, boards at the edges.
            if M.level == 2:
                M.along = 0
                M.add([(x0, -0.03, 0), (x1, -0.03, 0), (x1, -0.03, long), (x0, -0.03, long)], [(0, 1, 2, 3)], "plank@0.82", [(0, -1, 0)] * 4)
            else:
                M.along = 0
                for k in range(8 if M.level == 0 else 1):
                    n = 8 if M.level == 0 else 1
                    a, b = long * k / n, long * (k + 1) / n
                    M.add([(x0, -0.03, a), (x1, -0.03, a), (x1, -0.03, b), (x0, -0.03, b)], [(0, 1, 2, 3)], f"plank@{M.dice.uniform(0.75, 0.95):.2f}", [(0, -1, 0)] * 4)
                M.along = 2
                for x in np.arange(x0 + 0.35, x1 - 0.2, 0.92):
                    M.box(x - 0.04, x + 0.04, -0.20, -0.03, 2.6, long - 0.06, "plank@0.82", "tn")
            M.along = 2
            for x, e in ((x0, 1), (x1, -1)):
                M.box(min(x, x + e * 0.035), max(x, x + e * 0.035), -0.20, 0.012, 0.0, long, "plank@1.02", "n")
            M.along = 0
            M.box(x0, x1, -0.13, -0.004, long - 0.03, long + 0.004, "plank@0.95", "n" if M.level == 0 else "nlr")
    # Cap of the ridge.
    M.along = 0
    for s in (1, -1):
        v = [(VERGE[0] - 0.01, RIDGE + 0.035, 0), (VERGE[1] + 0.01, RIDGE + 0.035, 0), (VERGE[1] + 0.01, RIDGE - 0.10, s * 0.15), (VERGE[0] - 0.01, RIDGE - 0.10, s * 0.15)]
        M.add(v, [(0, 3, 2, 1) if s > 0 else (0, 1, 2, 3)], "roof@1.1", [(0, 0.75, s * 0.66)] * 4)
    if M.level == 2:
        return
    # Purlins that carry the overhang at the gables.
    for z, y, r in ((0, RIDGE - 0.43, 0.11), (1.55, RIDGE - 1.55 - 0.40, 0.10), (-1.55, RIDGE - 1.55 - 0.40, 0.10), (WZ, PLATE + 0.14, 0.12), (-WZ, PLATE + 0.14, 0.12)):
        M.log((VERGE[0] + 0.12, y, z), (VERGE[1] - 0.08, y, z), r, sides=8 if M.level == 0 else 6)


def patches(M, south, seed, share, box):
    """What is left of the first snow on one side of the roof: rounded at the edge, some centimetres thick
    and a little wavy, with a wet rim."""
    import contourpy
    import shapely
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt

    x0, x1, z0, z1 = box
    step = 0.07
    X, Z = np.meshgrid(np.arange(x0 - step, x1 + step, step), np.arange(z0 - step, z1 + step, step))
    g = noise(X * 0.55, Z, 1.7, seed) + 0.24 * noise(X * 0.8, Z, 0.6, seed + 1) - share + 0.7 * smooth(z1 - 0.9, z1, Z)
    g = np.minimum(g, 4 * np.minimum.reduce([X - x0, x1 - X, Z - z0, z1 - Z]))
    shapes = []
    for line in contourpy.contour_generator(X[0], Z[:, 0], g).lines(0.0):
        if len(line) > 8:
            # Melting rounds the corners off.
            soft = shapely.Polygon(line).buffer(0).buffer(-0.07).buffer(0.16).buffer(-0.07)
            shapes += [q for q in shapely.get_parts(soft) if q.area > 0.06]
    near = south and M.level == 0  # the side that the tour sees from near by
    apart, inner = (0.08, 0.16) if near else (0.24, 0.5) if M.level == 0 else (0.42, 0.9)
    r = np.random.default_rng(seed)
    with slope(M, south):
        for p in shapes:
            thick = 0.05 + 0.02 * r.uniform() + 0.015 * min(1, p.area)

            def up(q):
                """Height over the sheets: steep at the rim, then level, lower where the hollows are."""
                rim = np.clip(shapely.distance(p.boundary, shapely.points(q)) / 0.15, 0, 1)
                wave = 1 + 0.22 * noise(q[:, 0], q[:, 1], 0.55, seed + 5) + 0.10 * noise(q[:, 0], q[:, 1], 0.2, seed + 6)
                return thick * (1 - (1 - rim) ** 2.4) ** (1 / 2.0) * wave

            def around(d):
                """Points on the line that runs `d` metres inside of the edge."""
                lines = [shapely.LineString(c.exterior) for c in shapely.get_parts(p.buffer(-d) if d else p) if not c.is_empty]
                return np.vstack([np.zeros((0, 2)), *[shapely.get_coordinates(c.interpolate(np.linspace(0, c.length, max(6, round(c.length / apart)) + 1)[:-1])) for c in lines]])

            edge = around(0)
            # The first rows follow the edge point by point, so that the light runs evenly along it.
            line = np.roll(edge, -1, 0) - np.roll(edge, 1, 0)
            inward = np.column_stack([-line[:, 1], line[:, 0]]) / np.linalg.norm(line, axis=1)[:, None]
            inward *= 1 if shapely.contains_xy(p, *(edge + 0.01 * inward).T).mean() > 0.5 else -1
            rows = [edge + inward * d for d in ((0.012, 0.035, 0.07) if near else (0.03,) if M.level == 0 else ())]
            rows = [q[shapely.contains_xy(p.buffer(0.004 - d), *q.T)] for q, d in zip(rows, (0.012, 0.035, 0.07))]
            rows.append(around(0.13 if near else 0.10))
            a, b, c, d = p.bounds
            fill = np.stack(np.meshgrid(np.arange(a, c, inner), np.arange(b, d, inner)), -1).reshape(-1, 2)
            fill = fill + r.uniform(-0.04, 0.04, fill.shape)
            fill = fill[shapely.contains_xy(p.buffer(-0.19), *fill.T)]
            co, _, faces, *_ = delaunay_2d_cdt([Vector(q) for q in np.vstack([edge, *rows, fill])], [(i, (i + 1) % len(edge)) for i in range(len(edge))], [], 1, 1e-5)
            q = np.array([k[:] for k in co])
            e = 0.006
            lean = np.column_stack([up(q + (e, 0)) - up(q - (e, 0)), up(q + (0, e)) - up(q - (0, e))]) / (2 * e)
            rim = shapely.distance(p.boundary, shapely.points(q))
            # At the edge itself the slope is that of a point a little further in.
            lean *= np.minimum(1, 2.2 / np.maximum(np.linalg.norm(lean, axis=1), 1e-6))[:, None]
            n = np.column_stack([-lean[:, 0], np.ones(len(q)), -lean[:, 1]])
            t = f.orient(np.array([k[:3] for k in faces if len(k) == 3]), q, -1)
            along_it = (q[:, 0] - a) + 0.6 * (q[:, 1] - b)
            uv = np.column_stack([0.02 + 0.96 * along_it / max(3.2, along_it.max()), np.clip(rim / 0.30, 0.02, 0.98)])
            M.add(np.column_stack([q[:, 0], np.where(rim < 1e-3, 0.002, up(q) + 0.004), q[:, 1]]), [tuple(k) for k in t], "snow", n / np.linalg.norm(n, axis=1)[:, None], uv=uv.tolist())


def base(M):
    """The dry wall on which the logs lie, and posts on stones under the porch."""
    if M.level == 2:
        for a, b in ((-4.02, 0), (0, 4.02)):
            M.box(a, b, -0.5, FLOOR + 0.02, -3.02, 3.02, "masonry", "btr" if a else "btl")
        M.board(-5.5, -4.0, 0.5, FLOOR - 0.04, -2.95, 2.95, "plank", 2)
        for z in (-2.82, 2.82):
            M.board(-5.43, -5.27, -0.2, PLATE + 0.04, z - 0.08, z + 0.08, "plank@0.95", 1, "tb")
        return
    step = 0.45 if M.level == 0 else 2.0
    for turned, half, out in ((0, 4.04, 3.06), (180, 4.04, 3.06), (90, 3.06, 4.04), (-90, 3.06, 4.04)):
        for lo, hi in ((-half, 0), (0, half)):
            xs = np.linspace(lo, hi, round(half / step) + 1)
            ys = [-0.6, 0.1, 0.45, FLOOR + 0.03] if M.level == 0 else [-0.6, FLOOR + 0.03]
            uneven = lambda i: M.dice.uniform(-0.022, 0.022) if 0 < i < len(xs) - 1 and M.level == 0 else 0  # noqa: E731
            v = [(x, y, out + 0.05 * (1 - j / (len(ys) - 1)) + uneven(i)) for j, y in enumerate(ys) for i, x in enumerate(xs)]
            n = len(xs)
            M.along = 0
            with M.at(M.turn(turned)):
                M.add(v, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(ys) - 1) for i in range(n - 1)], "masonry")
    M.along = None


def porch(M):
    deck = FLOOR - 0.06
    n = 11 if M.level == 0 else 1
    for k in range(n):
        a, b = -5.58 + 1.56 * k / n, -5.58 + 1.56 * (k + 1) / n
        M.board(a + 0.004 * (n > 1), b - 0.004 * (n > 1), deck - 0.045, deck, -3.02 + M.dice.uniform(-0.03, 0.03) * (n > 1), 3.02 + M.dice.uniform(-0.03, 0.03) * (n > 1), f"plank@{M.dice.uniform(0.86, 1.12):.2f}", 2, "" if M.level == 0 else "b")
    for z in (-2.85, 0, 2.85):
        M.log((-5.5, deck - 0.14, z), (-4.0, deck - 0.14, z), 0.09, sides=8)
        M.log((-5.35, -0.15, z), (-5.35, deck - 0.2, z), 0.09, sides=8, caps=False)
        if M.level == 0:
            stone_block(M, (-5.35, 0.02, z), (0.42, 0.26, 0.4), int(abs(z) * 10) + 3)
    for z in (-2.82, 2.82):
        M.log((-5.35, deck, z), (-5.35, PLATE + 0.04, z), 0.085, sides=8, caps=False)
        M.log((-5.35, 2.45, z), (-4.75, PLATE + 0.06, z), 0.05, sides=6, caps=False)
    M.log((-5.35, PLATE - 0.06, -3.0), (-5.35, PLATE - 0.06, 3.0), 0.09, sides=8)
    # Railing of thin poles, open at the steps.
    for z0, z1 in ((-2.82, 0.75),):
        for y, r in ((deck + 0.92, 0.045), (deck + 0.18, 0.035)):
            M.log((-5.35, y, z0), (-5.35, y, z1), r, sides=6)
        for z in np.arange(z0 + 0.22, z1, 0.24):
            M.log((-5.35, deck + 0.18, z), (-5.35, deck + 0.9, z), 0.018, sides=5, caps=False)
    M.log((-5.35, deck, 0.75), (-5.35, deck + 0.98, 0.75), 0.055, sides=8)
    for z in (-2.82,):
        for y, r in ((deck + 0.92, 0.04), (deck + 0.18, 0.035)):
            M.log((-5.35, y, z), (-4.0, y, z), r, sides=6)
        for x in np.arange(-5.12, -4.1, 0.24):
            M.log((x, deck + 0.18, z), (x, deck + 0.9, z), 0.018, sides=5, caps=False)
    # Steps: two flat stones and a board.
    for k, (x, y) in enumerate(((-5.82, 0.50), (-6.12, 0.27))):
        M.board(x - 0.17, x + 0.15, y - 0.05, y, 1.0, 2.2, "plank@1.05", 2)
    for z in (1.08, 2.12):
        M.add([(-5.58, 0.72, z - 0.03), (-5.58, 0.44, z - 0.03), (-6.36, -0.1, z - 0.03), (-6.36, 0.12, z - 0.03), (-5.58, 0.72, z + 0.03), (-5.58, 0.44, z + 0.03), (-6.36, -0.1, z + 0.03), (-6.36, 0.12, z + 0.03)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 3, 7, 4)], "plank@0.85")
    if M.level == 0:
        stone_block(M, (-6.72, -0.02, 1.62), (0.62, 0.16, 1.1), 77)


def stone_block(M, at, size, seed):
    """A block of stone in the colours of the dry wall."""
    P = boulder(size, seed, 14)
    for v, n in zip(P.v, P.n):
        M.add(v + at, [(0, 1, 2)], f"ash@{M.dice.uniform(1.0, 1.2):.2f}", n)


def door(M):
    """Boards on three ledges, a latch, long hinges, and a stop behind the leaf."""
    with M.at(M.turn(-90, -WX - LOG, 0, 0)):
        a, b, _, d = OPEN["west"][1]
        n = 6 if M.level == 0 else 1
        for k in range(n):
            u, v = a + 0.02 + (b - a - 0.04) * k / n, a + 0.02 + (b - a - 0.04) * (k + 1) / n
            M.board(u + 0.003, v - 0.003, FLOOR + 0.01, d - 0.02, -0.11, -0.07, f"plank-warm@{M.dice.uniform(0.66, 0.8):.2f}", 1, "n")
        M.board(a + 0.03, b - 0.03, FLOOR + 0.02, d - 0.03, -0.095, -0.085, "plank-warm@0.45", 1, "lrtb")  # the tongues
        for u, v in ((a, a + 0.045), (b - 0.045, b)):
            M.board(u, v, FLOOR, d, -0.135, -0.111, "plank-warm@0.8", 1, "b")
        M.board(a, b, d - 0.045, d, -0.135, -0.111, "plank-warm@0.8", 0, "lr")
        for y in (1.05, 1.8, 2.5):
            M.board(a + 0.04, b - 0.04, y - 0.07, y + 0.07, -0.07, -0.045, "plank-warm@0.62", 0, "n")
        if M.level:
            return
        M.box(b - 0.16, b - 0.12, 1.72, 1.92, -0.045, -0.02, "iron", "n")
        M.tube([(b - 0.14, 1.88, -0.02), (b - 0.14, 1.87, 0.03), (b - 0.14, 1.75, 0.03), (b - 0.14, 1.74, -0.02)], 0.007, "iron", 5)
        for y in (1.05, 2.5):
            M.box(a + 0.0, a + 0.42, y - 0.018, y + 0.018, -0.045, -0.038, "iron", "n")


def panels(M):
    """Two solar panels on the south wall under the eaves, with the box where their cables end."""
    for x0 in (-3.78, -2.02):
        x1, top, low = x0 + 1.70, (2.93, 3.10), (1.84, 3.26)
        c = [(x0, low[0], low[1]), (x1, low[0], low[1]), (x1, top[0], top[1]), (x0, top[0], top[1])]
        M.picture(*c, "solar")
        if M.level == 2:
            continue
        back = [(x, y - 0.006, z - 0.035) for x, y, z in c]
        v = c + back
        M.add(v, [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (4, 7, 6, 5)], "steel")
        for x in (x0 + 0.3, x1 - 0.3):
            M.tube([(x, 1.95, 3.0), (x, 1.95, 3.22)], 0.014, "galvanised", 5)
            M.tube([(x, 2.85, 2.98), (x, 2.85, 3.08)], 0.014, "galvanised", 5)
    if M.level == 2:
        return
    M.box(-0.22, 0.0, 1.95, 2.27, 3.02, 3.12, "grey", "n", c=0.01)
    if M.level == 0:
        M.tube([(-0.32, 2.2, 3.16), (-0.27, 2.12, 3.12), (-0.22, 2.1, 3.07)], 0.007, "black", 5)
        M.tube([(-0.11, 1.95, 3.07), (-0.11, 1.5, 3.05), (-0.11, 1.42, 2.98)], 0.009, "grey", 5)


def woodpile(M, x0=-3.72, x1=-0.55, y0=0.06, y1=1.52, z=3.52):
    """Split wood under the eaves, its ends to the south."""
    if M.level:
        M.picture((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), "split")
        M.along = 2
        for x, n in ((x0, 1), (x1, -1)):
            q = [(x, y0, 3.08), (x, y0, z), (x, y1, z), (x, y1, 3.08)]
            M.quad(*(q if n > 0 else q[::-1]), "plank@0.8")
        M.quad((x0, y1, z), (x1, y1, z), (x1, y1 + 0.02, 3.08), (x0, y1 + 0.02, 3.08), "plank@0.9")
        M.along = None
        return
    r = np.random.default_rng(9)
    M.box(x0 + 0.02, x1 - 0.02, y0, y1 - 0.12, 3.08, z - 0.12, "dark", "bn")
    pitch = 0.134
    rows = int((y1 - y0) / (pitch * 0.88))
    for j in range(rows):
        y = y0 + pitch * (0.5 + 0.88 * j)
        for x in np.arange(x0 + pitch * (0.55 + 0.45 * (j % 2)), x1 - pitch * 0.4, pitch):
            q = pitch * 0.55 * r.uniform(0.86, 1.08)
            n, a0 = int(r.integers(4, 8)), r.uniform(0, 6.28)
            a = a0 + np.sort(np.arange(n) * 2 * np.pi / n + r.uniform(-0.35, 0.35, n))
            cx, cy, cz = x + r.uniform(-0.012, 0.012), y + r.uniform(-0.01, 0.01), z + r.uniform(-0.05, 0.03)
            ring = np.column_stack([cx + q * np.cos(a), cy + q * np.sin(a)])
            front = [(u, w, cz) for u, w in ring]
            tone = r.uniform(0.82, 1.12)
            o, s = r.uniform(0.3, 0.7, 2), r.uniform(0.16, 0.28)
            M.add(front, [tuple(range(n))], f"ends@{tone:.2f}", uv=[(o[0] + s * math.cos(b), o[1] + s * math.sin(b)) for b in a])
            v = front + [(u, w, cz - 0.13) for u, w in ring]
            away = [(math.cos(b), math.sin(b), 0.0) for b in a]
            at = r.uniform(0, 3.8)
            M.add(v, [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], f"log-b@{tone:.2f}", away * 2, uv=[(at + d, (i + 0.5) / n) for d in (0, 0.13) for i in range(n)])
    for x in (x0 - 0.06, x1 + 0.06):
        M.log((x, -0.1, z - 0.06), (x, y1 + 0.22, z - 0.06), 0.035, sides=6)
    M.board(x0 - 0.1, (x0 + x1) / 2, y1 + 0.03, y1 + 0.055, 3.06, z + 0.07, "plank@1.02", 0)
    M.board((x0 + x1) / 2 - 0.03, x1 + 0.1, y1 + 0.05, y1 + 0.075, 3.06, z + 0.05, "plank@0.92", 0)


def chimney(M):
    x, z = -2.0, -1.0
    y = RIDGE - abs(z)
    s = 14 if M.level == 0 else 6
    M.lathe([(0.24, y - 0.30), (0.12, y + 0.22), (0.105, y + 0.23), (0.105, y + 1.36)], (x, 0, z), "pipe", s)
    M.lathe([(0.10, y + 1.40), (0.21, y + 1.40), (0.20, y + 1.43), (0.0, y + 1.53)], (x, 0, z), "pipe", s)
    if M.level == 0:
        for k in range(3):
            a = 2.1 * k
            M.box(x + 0.1 * math.cos(a) - 0.01, x + 0.1 * math.cos(a) + 0.01, y + 1.3, y + 1.42, z + 0.1 * math.sin(a) - 0.01, z + 0.1 * math.sin(a) + 0.01, "pipe", "bt")
        M.tube([(x, y + 0.95, z), (x + 0.75, y + 0.9 - 0.62, 0.02)], 0.009, "galvanised", 5)


def gutter(M):
    """Along the south eave and down into the barrel."""
    y, z = RIDGE - EAVE - 0.06, EAVE + 0.055
    a = np.linspace(0.05, np.pi - 0.05, 6 if M.level == 0 else 4)
    ring = np.column_stack([np.cos(a), -np.sin(a)]) * 0.058
    xs = np.linspace(VERGE[0] + 0.02, VERGE[1] - 0.02, 8 if M.level == 0 else 2)
    v = [(x, y + q[1], z + q[0]) for x in xs for q in ring]
    m = len(ring)
    faces = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(xs) - 1) for k in range(m - 1)]
    M.along = 0
    M.add(v, faces, "galvanised", both=True)
    M.along = None
    M.tube([(4.12, y - 0.04, z), (4.12, y - 0.2, z - 0.02), (4.12, y - 0.42, z - 0.38), (4.12, 1.35, z - 0.40), (4.20, 1.22, z - 0.30), (4.22, 1.12, z - 0.24)], 0.034, "galvanised", 8 if M.level == 0 else 5)


def barrel(M, at=(4.28, 0.1, 3.46)):
    s = 20 if M.level == 0 else 8
    M.along = 1
    M.lathe([(0.25, 0.0), (0.285, 0.12), (0.305, 0.3), (0.31, 0.45), (0.305, 0.6), (0.285, 0.78), (0.265, 0.9), (0.245, 0.9), (0.25, 0.8), (0.0, 0.79)], at, "barrel", s)
    if M.level == 0:
        for y, r in ((0.14, 0.292), (0.30, 0.309), (0.60, 0.309), (0.76, 0.291)):
            M.lathe([(r, y - 0.02), (r + 0.006, y - 0.015), (r + 0.006, y + 0.015), (r, y + 0.02)], at, "iron", s)
        stone_block(M, (at[0], 0.0, at[2]), (0.8, 0.24, 0.75), 55)
    M.along = None


def beside(M):
    """Things that show that somebody lives here."""
    if M.level == 2:
        return
    deck = FLOOR - 0.06
    # A bench under the window of the porch.
    M.board(-4.50, -4.14, deck + 0.42, deck + 0.46, -2.35, -0.35, "plank@1.1", 2)
    for z in (-2.15, -0.55):
        M.board(-4.46, -4.18, deck, deck + 0.42, z - 0.03, z + 0.03, "plank@0.9", 1)
    # A block for splitting wood, with the axe in it, beside the path.
    M.log((-10.3, -0.1, 5.6), (-10.3, 0.42, 5.6), 0.24, sides=14 if M.level == 0 else 7)
    if M.level:
        return
    M.tube([(-10.28, 0.46, 5.62), (-10.02, 0.86, 5.74), (-9.86, 1.06, 5.82)], 0.016, "oak", 6)
    with M.at(M.turn(25, -10.3, 0.45, 5.61)):
        M.add([(-0.10, -0.03, 0.012), (0.10, -0.05, 0.002), (0.10, 0.09, 0.002), (-0.10, 0.05, 0.012), (-0.10, -0.03, -0.012), (0.10, -0.05, -0.002), (0.10, 0.09, -0.002), (-0.10, 0.05, -0.012)], [(0, 1, 2, 3), (5, 4, 7, 6), (3, 2, 6, 7), (1, 0, 4, 5), (0, 3, 7, 4), (2, 1, 5, 6)], "iron")
    r = np.random.default_rng(4)
    for _ in range(13):
        a, d = r.uniform(0, 6.28), r.uniform(0.45, 1.3)
        x, z, t = -10.3 + d * math.cos(a), 5.6 + d * math.sin(a), r.uniform(0, 3.1)
        e = np.array([math.cos(t), 0, math.sin(t)]) * 0.17
        M.log(np.array([x, 0.06, z]) - e, np.array([x, 0.06, z]) + e, r.uniform(0.045, 0.07), "log-c@1.15", sides=5)
    # Boots, a snow shovel, a broom and a coat by the door.
    for z in (0.62, 0.76):
        M.box(-4.40, -4.14, deck, deck + 0.06, z - 0.045, z + 0.045, "leather", c=0.012)
        M.box(-4.25, -4.14, deck + 0.06, deck + 0.24, z - 0.04, z + 0.04, "leather", c=0.015)
    M.tube([(-4.16, deck + 0.35, 2.42), (-4.08, deck + 1.45, 2.40)], 0.016, "oak", 6)
    M.add([(-4.20, deck + 0.02, 2.24), (-4.20, deck + 0.02, 2.62), (-4.13, deck + 0.42, 2.60), (-4.13, deck + 0.42, 2.26)], [(0, 1, 2, 3)], "graphite", both=True)
    M.tube([(-4.12, deck + 0.3, 2.74), (-4.06, deck + 1.5, 2.70)], 0.012, "oak", 6)
    M.lathe([(0.10, 0.0), (0.05, 0.28), (0.02, 0.33)], (-4.14, deck + 0.02, 2.75), "rope", 7)
    M.board(-4.07, -4.03, 2.28, 2.36, -0.45, 0.85, "plank-warm@0.8", 2)
    for z in (-0.25, 0.1, 0.45, 0.7):
        M.tube([(-4.07, 2.33, z), (-4.13, 2.32, z), (-4.14, 2.36, z)], 0.005, "iron", 5)
    # A waxed jacket: shoulders, body and sleeves as folded cloth.
    n = 9
    v, nn = [], []
    for j, (y, w, deep) in enumerate(((2.33, 0.05, 0.05), (2.25, 0.19, 0.10), (2.0, 0.235, 0.13), (1.75, 0.24, 0.12), (1.5, 0.27, 0.13))):
        for k in range(n):
            a = np.pi * k / (n - 1)
            fold = 1 + 0.14 * math.sin(k * 2.4 + j * 0.8) * (j > 1)
            v.append((-4.05 - deep * math.sin(a) * fold, y, 0.1 - w * math.cos(a)))
            nn.append((-math.sin(a), 0.1, -math.cos(a)))
    M.add(v, [(j * n + k, (j + 1) * n + k, (j + 1) * n + k + 1, j * n + k + 1) for j in range(4) for k in range(n - 1)], "canvas", nn, both=True)
    # A lantern above the steps.
    M.tube([(-5.35, PLATE - 0.15, 1.6), (-5.35, PLATE - 0.27, 1.6)], 0.004, "iron", 4)
    M.lathe([(0.05, 0.0), (0.055, 0.02), (0.045, 0.03), (0.045, 0.13), (0.06, 0.14), (0.02, 0.18), (0.0, 0.18)], (-5.35, PLATE - 0.45, 1.6), "iron", 8)


def shed(M, x=-13.6, z=-15.6):
    """A small shed of boards with a roof that leans to the north."""
    with M.at(M.turn(14, x, 0, z)):
        y0 = -0.5
        for turned, half, out, tall in ((0, 1.25, 1.0, (2.35, 2.35)), (180, 1.25, 1.0, (1.85, 1.85)), (90, 1.0, 1.25, (2.35, 1.85)), (-90, 1.0, 1.25, (1.85, 2.35))):
            with M.at(M.turn(turned)):
                n = round(2 * half / 0.2) if M.level == 0 else 1
                M.along = 1
                for k in range(n):
                    a, b = -half + 2 * half * k / n, -half + 2 * half * (k + 1) / n
                    if turned == 0 and -0.42 < (a + b) / 2 < 0.38 and n > 1:
                        continue
                    t = lambda q: tall[0] + (tall[1] - tall[0]) * (q + half) / (2 * half)  # noqa: E731
                    M.add([(a, y0, out), (b, y0, out), (b, t(b), out), (a, t(a), out)], [(0, 1, 2, 3)], f"plank@{M.dice.uniform(0.8, 1.08):.2f}")
                if turned == 0 and M.level == 0:
                    for k in range(4):
                        M.board(-0.40 + 0.2 * k + 0.004, -0.2 + 0.2 * k - 0.004, 0.12, 1.95, out - 0.06, out - 0.03, f"plank@{M.dice.uniform(0.95, 1.15):.2f}", 1, "n")
                    M.board(-0.42, 0.42, 1.95, 2.35, out - 0.02, out, "plank@0.9", 0, "n")
        M.along = 2
        v = [(-1.5, 2.46, 1.35), (1.5, 2.46, 1.35), (1.5, 1.79, -1.3), (-1.5, 1.79, -1.3)]
        M.add(v + [(a, b - 0.06, c) for a, b, c in v], [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], "roof@0.95")
        M.along = None


def cabin(M):
    base(M)
    if M.level == 2:
        # Walls as strips of the picture of the logs.
        for side, half, out in (("south", WX + LOG, WZ + LOG), ("north", WX + LOG, WZ + LOG), ("east", WZ + LOG, WX + LOG), ("west", WZ + LOG, WX + LOG)):
            m = {"south": 0, "north": 180, "west": -90, "east": 90}[side]
            with M.at(M.turn(m)):
                for k in range(8):
                    a, b = FLOOR + 0.3 * k, FLOOR + 0.3 * (k + 1)
                    M.along = 0
                    hi = CUT if side == "south" else half
                    M.add([(-half, a, out), (hi, a, out), (hi, b, out), (-half, b, out)], [(0, 1, 2, 3)], ("log-a", "log-b", "log-c")[k % 3])
                    M.along = None
            windows(M, side, [q for q in OPEN[side] if side != "south" or q[1] < CUT])
    else:
        wall(M, "x", WZ, -WX, CUT - 0.08, OPEN["south"][:1], ends=(0.34, 0))
        wall(M, "x", -WZ, -WX, WX, OPEN["north"])
        wall(M, "z", -WX, -WZ, WZ, OPEN["west"], 0.5)
        wall(M, "z", WX, -WZ, WZ, OPEN["east"], 0.5)
        M.board(CUT - 0.09, CUT + 0.02, FLOOR, PLATE + 0.03, WZ - 0.13, WZ + 0.14, "plank@0.95", 1, "bt")
        for side in ("south", "west", "north"):
            windows(M, side, [q for q in OPEN[side] if side != "south" or q[1] < CUT])
        door(M)
        # The small window of the loft.
        with M.at(M.turn(-90, -WX - 0.13, 0, 0)):
            opening(M, -0.33, 0.33, 4.3, 4.9, panes=(2, 1))
        porch(M)
    gable(M, -WX - 0.13, -1)
    gable(M, WX + 0.13, 1)
    roof(M)
    if M.level == 0:
        patches(M, False, 301, 0.4, (-VERGE[1] + 0.1, -VERGE[0] - 0.1, 1.4, 5.05))
    if M.level < 2:  # in both versions, or the snow would appear while the camera comes down
        patches(M, True, 305, 1.25, (VERGE[0] + 0.1, VERGE[1] - 0.1, 3.9, 5.06))
    chimney(M)
    panels(M)
    woodpile(M)
    if M.level < 2:
        gutter(M)
    barrel(M)
    beside(M)
    shed(M)


def cut_south(M):
    """The corner of the south wall with the window before the table: one piece that comes off."""
    if M.level == 2:
        M.along = 0
        for k in range(8):
            a, b = FLOOR + 0.3 * k, FLOOR + 0.3 * (k + 1)
            M.add([(CUT, a, WZ + LOG), (WX + LOG, a, WZ + LOG), (WX + LOG, b, WZ + LOG), (CUT, b, WZ + LOG)], [(0, 1, 2, 3)], ("log-a", "log-b", "log-c")[k % 3])
        M.along = None
    else:
        wall(M, "x", WZ, CUT + 0.02, WX, OPEN["south"][1:], ends=(0, 0.34))
    windows(M, "south", OPEN["south"][1:])


def inside(M):
    """The room as far as it can be seen through the window and the open corner."""
    x0, x1, z0, z1 = -WX + 0.1, WX - 0.1, -WZ + 0.1, WZ - 0.1
    M.along = 0
    rows = 40 if M.level == 0 else 13
    for k in range(rows):  # the floor runs on to the line where the lowest log touches it
        a, b = -WZ + 2 * WZ * k / rows, -WZ + 2 * WZ * (k + 1) / rows
        joints = [-WX, *np.arange(-WX + INDOOR_SPAN * M.indoors.uniform(0.2, 0.95), WX - 0.02, INDOOR_SPAN), WX]
        for c, d in zip(joints, joints[1:]):
            xs = np.linspace(c, d, 1 + max(1, round((d - c) / 0.8)) if M.level == 0 else 2)
            n = len(xs)
            at, flip = M.indoors.uniform(0, max(0, 1 - (d - c) / INDOOR_SPAN)), k % 2
            uv = [(min(1, at + (x - c) / INDOOR_SPAN), abs(w - flip)) for w in (0.0, 1.0) for x in xs]
            M.add([(x, FLOOR, z) for z in (b, a) for x in xs], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], f"floor@{M.indoors.uniform(0.84, 1.04):.2f}", [(0, 1, 0)] * 2 * n, uv=uv)
    M.quad((x0, PLATE + 0.10, z0), (x1, PLATE + 0.10, z0), (x1, PLATE + 0.10, z1), (x0, PLATE + 0.10, z1), "plank-warm@0.72")
    M.along = None
    for x in (-3.2, -2.1, -0.9, 0.3, 1.4, 2.5):
        M.log((x, PLATE + 0.0, z0), (x, PLATE + 0.0, z1), 0.085, "log-b@1.05", sides=8 if M.level == 0 else 5, caps=False)
    if M.level == 0:  # a board along the foot of the walls
        M.board(WX - LOG - 0.022, WX - LOG + 0.002, FLOOR, FLOOR + 0.085, z0, z1, "wood-in@0.9", 2, "b")
        M.board(x0, x1, FLOOR, FLOOR + 0.085, -WZ + LOG - 0.002, -WZ + LOG + 0.022, "wood-in@0.9", 0, "b")
    # Stove and its pipe, bunk along the north wall.
    M.box(-2.32, -1.68, FLOOR + 0.16, FLOOR + 0.86, -1.3, -0.7, "iron", c=0.02)
    M.lathe([(0.075, FLOOR + 0.86), (0.075, PLATE + 0.1)], (-2.0, 0, -1.0), "iron", 10)
    M.board(1.1, 3.15, FLOOR + 0.28, FLOOR + 0.42, z0 + 0.08, z0 + 1.0, "wood-in@0.9", 0)
    M.box(1.14, 3.11, FLOOR + 0.42, FLOOR + 0.55, z0 + 0.1, z0 + 0.98, "cloth", "b", c=0.03)
    M.box(1.5, 3.12, FLOOR + 0.53, FLOOR + 0.585, z0 + 0.09, z0 + 1.02, "wool-red", "b", c=0.02)
    M.box(1.16, 1.5, FLOOR + 0.55, FLOOR + 0.66, z0 + 0.18, z0 + 0.86, "paper", "b", c=0.045)
    for x in (1.1, 3.11):
        M.board(x - 0.03, x + 0.03, FLOOR, FLOOR + 0.8, z0 + 0.94, z0 + 1.0, "wood-in@0.85", 1)
    table(M)
    if M.level == 2:
        return
    if M.level == 1:
        M.board(3.52, x1 + 0.02, 2.28, 2.31, 0.02, 1.22, "wood-in@0.95", 0)
        M.box(3.60, 3.75, 2.31, 2.52, 0.08, 0.28, "spine-b", "b")
        M.box(1.35, 2.95, FLOOR, FLOOR + 0.012, -0.35, 1.9, "wool-red@0.95", "b")
        return
    # A shelf above the table, with jars and books.
    M.board(3.52, x1 + 0.02, 2.28, 2.31, 0.02, 1.22, "wood-in@0.95", 2)
    for z in (0.18, 1.06):
        M.board(3.62, x1 + 0.02, 2.14, 2.28, z - 0.012, z + 0.012, "wood-in@0.85", 0)
    z = 0.08
    for k, (w, h, c) in enumerate(((0.035, 0.22, "spine-a"), (0.028, 0.2, "spine-b"), (0.04, 0.235, "spine-c"), (0.03, 0.19, "wool"), (0.036, 0.215, "green"), (0.03, 0.2, "paper"))):
        M.box(3.60, 3.75, 2.31, 2.31 + h, z, z + w, c, "b")
        z += w + 0.002
    for k, (r, h, c) in enumerate(((0.045, 0.13, "enamel"), (0.04, 0.10, "clay"), (0.05, 0.15, "enamel"), (0.035, 0.09, "green"))):
        M.lathe([(r, 0), (r, h), (r * 0.82, h + 0.012), (r * 0.82, h + 0.03), (0, h + 0.03)], (3.67, 2.31, 0.55 + 0.145 * k), c, 12)
    # Rug, and wool socks' place by the wall: a basket.
    M.box(1.35, 2.95, FLOOR, FLOOR + 0.012, -0.35, 1.9, "wool", "b")
    M.box(1.42, 2.88, FLOOR + 0.012, FLOOR + 0.014, -0.28, 1.83, "wool-red@0.9", "b")
    M.box(1.56, 2.74, FLOOR + 0.014, FLOOR + 0.016, -0.14, 1.69, "wool", "b")


def table(M):
    """Table, chair, laptop, router, lamp and what else lies there. The table is painted."""
    X0, X1, Z0, Z1, top = 3.02, 3.76, 0.08, 1.72, 1.54
    M.box(X0, X1, top - 0.03, top, Z0, Z1, "paint", c=0.004) if M.level else M.ring_top(X0, X1, Z0, Z1, top, 0.03, "paint")
    for z in (Z0 + 0.06, Z1 - 0.085):
        M.box(X0 + 0.06, X1 - 0.06, top - 0.115, top - 0.03, z, z + 0.025, "paint@0.9", "t")
    M.box(X0 + 0.05, X0 + 0.075, top - 0.115, top - 0.03, Z0 + 0.06, Z1 - 0.06, "paint@0.9", "t")
    for x in (X0 + 0.085, X1 - 0.085):
        for z in (Z0 + 0.09, Z1 - 0.09):
            M.box(x - 0.028, x + 0.028, FLOOR, top - 0.03, z - 0.028, z + 0.028, "paint@0.92", "t", c=0.004)
    if M.level == 2:
        return
    chair(M, 2.62, 0.82, 78)
    laptop(M)
    router(M)
    # Lamp: foot, bent stem, shade with its light inside.
    x, y, z = LAMP
    M.lathe([(0.075, 0.0), (0.075, 0.012), (0.02, 0.02), (0.0, 0.02)], (x, y, z), "green@0.8", 18)
    M.tube([(x, y + 0.015, z), (x, y + 0.30, z), (x - 0.012, y + 0.36, z + 0.015), (x - 0.06, y + 0.405, z + 0.06), (x - 0.10, y + 0.40, z + 0.10)], 0.006, "iron", 6)
    with M.at(M.turn(-45, x - 0.115, y + 0.395, z + 0.115) @ M.tilt(22)):
        M.lathe([(0.078, -0.10), (0.03, 0.0), (0.016, 0.02), (0.0, 0.022)], (0, 0, 0), "green@0.8", 18)
        M.lathe([(0.0, -0.035), (0.026, -0.03), (0.0765, -0.0995)][::-1], (0, 0, 0), "lamp", 18)
        M.lathe([(0.0, -0.085), (0.022, -0.07), (0.026, -0.05), (0.014, -0.025)], (0, 0, 0), "lamp", 10)
    # Cup, notebook with a pencil, glasses' case, and the supply of the terminal under the table.
    M.lathe([(0.036, 0.0), (0.041, 0.01), (0.041, 0.085), (0.037, 0.085), (0.036, 0.02), (0.0, 0.016)], (3.18, top, 1.22), "enamel", 18)
    M.tube([(3.18, top + 0.068, 1.26), (3.18, top + 0.062, 1.285), (3.18, top + 0.035, 1.29), (3.18, top + 0.02, 1.26)], 0.005, "enamel", 6)
    with M.at(M.turn(-74, 3.22, top, 0.30)):
        M.box(-0.10, 0.10, 0, 0.012, -0.075, 0.075, "spine-a@0.8", "b", c=0.002)
        M.box(-0.096, 0.096, 0.012, 0.014, -0.072, 0.072, "paper", "b")
        M.tube([(-0.06, 0.019, 0.02), (0.08, 0.019, -0.03)], 0.0036, "oak", 6)
    M.box(3.60, 3.76, FLOOR + 0.02, FLOOR + 0.056, 1.28, 1.453, "graphite", c=0.006)
    M.tube([(3.70, FLOOR + 0.04, 1.30), (3.74, FLOOR + 0.06, 1.20), (3.769, 1.3, 1.16), (3.768, 1.53, 1.18), (3.74, 1.556, 1.22), (3.66, 1.545, 1.33), (3.585, 1.556, 1.396)], 0.0028, "graphite", 5)


def chair(M, x, z, deg):
    """A plain wooden chair; it looks to +z before it is turned."""
    with M.at(M.turn(deg, x, FLOOR, z)):
        M.board(-0.20, 0.20, 0.43, 0.455, -0.20, 0.21, "wood-in@0.95", 0)
        for sx in (-1, 1):
            M.log((sx * 0.17, 0, 0.17), (sx * 0.165, 0.43, 0.165), 0.018, "wood-in@0.85", sides=8, caps=False)
            M.log((sx * 0.175, 0, -0.20), (sx * 0.165, 0.90, -0.23), 0.018, "wood-in@0.85", sides=8)
            M.log((sx * 0.172, 0.18, 0.17), (sx * 0.172, 0.18, -0.2), 0.011, "wood-in@0.85", sides=6, caps=False)
        for y in (0.60, 0.72, 0.84):
            M.board(-0.16, 0.16, y - 0.035, y + 0.03, -0.232, -0.215, "wood-in@0.95", 0)


def laptop(M):
    """An open portable computer of 0.31 × 0.22 m without a maker."""
    x, y, z, deg = LAPTOP
    with M.at(M.turn(deg, x, y, z)):
        M.slab(-0.156, 0.156, -0.11, 0.11, 0.003, 0.016, 0.012, "steel", 0.002)
        M.box(-0.135, 0.135, 0.0155, 0.0168, -0.085, 0.015, "black", "b")
        for j in range(5):
            for k in range(13):
                M.box(-0.131 + 0.0202 * k, -0.114 + 0.0202 * k, 0.0166, 0.0182, -0.081 + 0.0188 * j, -0.065 + 0.0188 * j, "key", "b")
        M.box(-0.05, 0.05, 0.0158, 0.0166, 0.03, 0.095, "grey", "b")
        with M.at(M.tilt(-18, 0, 0.014, -0.108)):
            M.box(-0.156, 0.156, 0.0, 0.212, -0.005, 0.0, "steel", c=0.0015)
            M.box(-0.152, 0.152, 0.006, 0.208, 0.0, 0.0008, "black", "n")
            M.picture((-0.146, 0.014, 0.0014), (0.146, 0.014, 0.0014), (0.146, 0.202, 0.0014), (-0.146, 0.202, 0.0014), "screen")


def router(M):
    """A white box of 0.20 × 0.08 × 0.03 m that stands on its long side."""
    x, y, z, deg = ROUTER
    with M.at(M.turn(deg, x, y, z)):
        w, h, d = ROUTER_SIZE
        # A pillow: the outline has round corners, the front is slightly domed.
        pts, c = [], 0.014
        for cx, cy, a0 in ((w / 2 - c, h - c, 0), (-w / 2 + c, h - c, 90), (-w / 2 + c, c + 0.003, 180), (w / 2 - c, c + 0.003, 270)):
            for k in range(6):
                a = math.radians(a0 + 18 * k)
                pts.append((cx + c * math.cos(a), cy + c * math.sin(a), math.cos(a), math.sin(a)))
        pts = np.array(pts)
        n = len(pts)
        mid = np.array([0, h / 2])
        rings = ((1.0, 0.0, 0.15), (1.0, d * 0.62, 0.25), (0.985, d * 0.86, 0.9), (0.95, d * 0.97, 3.0), (0.90, d, 30.0))
        v, nn = [], []
        for s, depth, lean in rings:
            q = mid + (pts[:, :2] - mid) * s
            v += [(a, b, depth - d / 2) for a, b in q]
            u = np.column_stack([pts[:, 2], pts[:, 3], np.full(n, lean)])
            nn += list(u / np.linalg.norm(u, axis=1)[:, None])
        faces = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(rings) - 1) for k in range(n)]
        faces.append(tuple((len(rings) - 1) * n + k for k in range(n)))
        M.add(v, faces, "white", nn)
        M.add([(a, b, -d / 2) for a, b in pts[:, :2]], [tuple(range(n))[::-1]], "white-edge")
        M.box(-w / 2 + 0.02, w / 2 - 0.02, 0.0, 0.005, -d / 2 + 0.004, d / 2 - 0.004, "grey", "t")
        M.box(-0.003, 0.003, 0.012, 0.0135, d / 2 - 0.0005, d / 2 + 0.0006, "led", "n")
        for k in range(3):
            M.box(-0.033 + 0.02 * k, -0.022 + 0.02 * k, 0.02, 0.0295, -d / 2 - 0.001, -d / 2 + 0.002, "black", "f")


def mast(M):
    """A galvanised tube on two brackets at the east gable, with clips for the cable."""
    x, z = MAST
    s = 16 if M.level == 0 else 6
    M.lathe([(0.0, 4.28), (0.025, 4.28), (0.025, MAST_TOP), (0.0, MAST_TOP)], (x, 0, z), "galvanised", s)
    face = WX + 0.13
    for y in (4.48, 5.08):
        if M.level == 2:
            break
        M.box(face, face + 0.008, y - 0.09, y + 0.09, z - 0.06, z + 0.06, "galvanised", "l")
        for dz in (-0.035, 0.035):
            M.tube([(face, y, z + dz), (x - 0.02, y, z + dz * 0.75)], 0.011, "galvanised", 6)
        M.tube([(face, y - 0.075, z), (x - 0.02, y, z)], 0.009, "galvanised", 6)
        M.lathe([(0.027, y - 0.025), (0.034, y - 0.025), (0.034, y + 0.025), (0.027, y + 0.025)], (x, 0, z), "steel", s)
        if M.level == 0:
            for dz in (-0.05, 0.05):
                M.lathe([(0.008, 0.0), (0.008, 0.008), (0, 0.008)], (face + 0.016, y, z + dz), "steel", 6, axis="z")
    if M.level:
        return
    for y in np.arange(4.5, 7.4, 0.42):
        M.lathe([(0.0262, y - 0.006), (0.0285, y - 0.006), (0.0285, y + 0.006), (0.0262, y + 0.006)], (x, 0, z), "black", 12)
        M.box(x - 0.006, x + 0.006, y - 0.006, y + 0.006, z + 0.026, z + 0.039, "black", "n")


def curve_of(points, bend=0.05, corner=4):
    import travel

    return travel.rounded(points, bend, corner)


def cable(M):
    """From the terminal to the router as one line."""
    M.tube(curve_of(CABLE), 0.003, "cable", 6 if M.level == 0 else 4)
    if M.level == 0:
        # A sleeve and a dab of sealing where it goes through the wall.
        M.box(4.018, 4.03, 2.455, 2.515, 1.59, 1.65, "graphite", "l", c=0.004)


def terminal(M):
    """The flat antenna with its mounting; the origin is the top of the mast."""
    a = math.radians(TILT)
    M.lathe([(0.030, -0.085), (0.030, 0.012), (0.024, 0.02), (0.0, 0.02)], (0, 0, 0), "steel", 18 if M.level == 0 else 6)
    with M.at(M.tilt(-TILT, 0, 0.045, 0)):
        M.box(-0.028, 0.028, -0.05, 0.052, -0.02, 0.02, "steel", c=0.004)
        M.box(-0.11, 0.11, 0.05, 0.060, -0.07, 0.07, "steel", c=0.003)
        y0 = 0.060
        # Back: a shallow housing that holds the electronics; then the flat panel itself.
        w, d = 0.594 / 2, 0.383 / 2
        if M.level == 2:
            M.box(-w, w, y0, y0 + 0.0397, -d, d, "white")
        else:
            M.slab(-0.235, 0.235, -0.135, 0.135, y0, y0 + 0.016, 0.03, "white-edge", 0.002)
            rim = []
            for cx, cz, a0 in ((w - 0.03, d - 0.03, 0), (-w + 0.03, d - 0.03, 90), (-w + 0.03, -d + 0.03, 180), (w - 0.03, -d + 0.03, 270)):
                for k in range(7 if M.level == 0 else 3):
                    b = math.radians(a0 + 90 * k / (6 if M.level == 0 else 2))
                    rim.append((cx + 0.03 * math.cos(b), cz + 0.03 * math.sin(b), math.cos(b), math.sin(b)))
            rim = np.array(rim)
            n = len(rim)
            v, nn = [], []
            for inset, y, lean in ((0.055, 0.014, -2.5), (0.010, 0.020, -1.2), (0.0, 0.026, -0.1), (0.0, 0.0355, 0.15), (0.0018, 0.0388, 1.0), (0.0045, 0.0397, 6.0)):
                v += [(p - c * inset, y0 + y, q - s * inset) for p, q, c, s in rim]
                u = np.column_stack([rim[:, 2], np.full(n, lean), rim[:, 3]])
                nn += list(u / np.linalg.norm(u, axis=1)[:, None])
            faces = [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(5) for k in range(n)]
            M.add(v, faces, "white", nn)
            M.add(v[-n:], [tuple(range(n))[::-1]], "white", [(0, 1, 0)] * n)
            M.add(v[:n], [tuple(range(n))], "white-edge", [(0, -1, 0)] * n)
            if M.level == 0:
                M.box(0.02, 0.05, y0 - 0.012, y0, 0.055, 0.085, "graphite", c=0.003)
                for x in (-0.09, 0.09):
                    for z in (-0.05, 0.05):
                        M.lathe([(0.0065, y0 - 0.018), (0.0065, y0 - 0.009)], (x, 0, z), "steel", 6)


HOUSE = {"cabin": cabin, "cabin-inside": inside, "cut-south": cut_south, "mast": mast, "cable": cable, "terminal": terminal}


def face_of_terminal():
    """Middle of the radiating face and its direction, in the frame of the cabin."""
    a = math.radians(TILT)
    up = np.array([0, math.cos(a), -math.sin(a)])
    return np.array([MAST[0], MAST_TOP + 0.045, MAST[1]]) + up * (0.060 + 0.0397), up


# ── Places ───────────────────────────────────────────────────────────────────
TURN = 137.508  # degrees from one place of a list to the next
#: Groups of trees that frame the cabin in the near views: x, z, radius, number.
#: Where the camera of the tour comes down and crosses the plateau (x, z), and where it stands at some moments.
WAY = np.array([(-265, 530), (-172, 345), (-118, 235), (-73, 145), (-49, 92), (-30, 43), (-17, 23), (-4, 10)], float)
TOUR = np.array([(-400, 276, 800), (-172, 85, 345), (-73, 29, 145), (-39, 13, 65), (-17.5, 5.7, 23.3)], float)


def in_sight(m, q, lift):
    """How large a thing at q is seen by the camera of the tour on the plateau; 0 if not at all."""
    fx, fz = q.T
    fy = m.at("h", fx, fz) - curve(fx, fz)
    out = np.zeros(len(q))
    for eye in TOUR[1:]:
        d = np.linalg.norm(np.column_stack([fx, fy, fz]) - eye, axis=1)
        ahead = ((fx - eye[0]) * 0.48 + (fz - eye[2]) * -0.87) / d > 0.80
        out = np.maximum(out, visible(m, fx, fz, fy, eye, lift) * ahead * 1000 / d)
    return out


GROVES = [(-20, -23, 6.5, 10), (12.5, -16, 4.5, 7), (20, 5, 4.0, 5), (-37, 4, 5.5, 8), (33, -24, 7, 10), (-30, 34, 4, 4), (24, 34, 5, 6)]
FULL, MID = 95, 420  # metres from the cabin up to which trees are drawn in full and in the middle version


def scatter(m, points):
    """Where trees, rocks and plants stand: for every part x, y, z and size, nearest first."""
    from scipy.interpolate import LinearNDInterpolator
    from scipy.spatial import Delaunay, cKDTree

    r = np.random.default_rng(77)
    out, far_trees = {}, {}
    # They stand on the surface that is drawn, which is simpler than the map of heights.
    surface = land_mesh(points, len(points))[0]
    drawn = LinearNDInterpolator(Delaunay(surface[:, [0, 2]]), surface[:, 1])

    simple = land_mesh(points, VERSIONS[1][0])[0]
    middle = LinearNDInterpolator(Delaunay(simple[:, [0, 2]]), simple[:, 1])

    def gap(p):
        """How far the middle version of the land lies from the full one: nothing may hang over either."""
        return np.abs(drawn(p[:, 0], p[:, 1]) - middle(p[:, 0], p[:, 1]))

    def ground(p, sink):
        return drawn(p[:, 0], p[:, 1]) - sink

    def note(name, p, up, size):
        order = np.argsort(np.hypot(*p.T))
        rows = np.column_stack([p[order, 0] * 10, up[order] * 10, p[order, 1] * 10, size[order] * 100])
        out[name] = np.round(rows).astype(int)

    def grid(half, pitch, cx=0.0, cz=0.0):
        g = np.arange(-half, half, pitch)
        a, b = np.meshgrid(g, g)
        p = np.column_stack([a.ravel() + cx, b.ravel() + cz])
        return p + r.uniform(-0.45, 0.45, p.shape) * pitch

    def clear(p):
        """Not in the house, on the path or in the sight of the near cameras."""
        x, z = p.T
        ok = (house(x, z) > 9) & (np.minimum(along(PATH, x, z), along(SIDE_PATH, x, z)) > 2.2)
        ok &= ~((x > -14) & (x < 11) & (z > 2) & (z < 34))
        for eye in CAMERAS[1:3]:
            t = np.clip((x * eye[0] + z * eye[2]) / (eye[0] ** 2 + eye[2] ** 2), 0, 1.15)
            ok &= np.hypot(x - t * eye[0], z - t * eye[2]) > 5 + 4 * t
        return ok & (m.at("lake", x, z) < 0.02) & (m.at("ice", x, z) < 0.1)

    # Trees of the open ground, in groups: tall ones inside, young ones at the edge.
    p = grid(900, 3.4)
    x, z = p.T
    steep = m.at("steep", x, z)
    up = ground(p, 0.12)
    chance = thicket(x, z, up + SEA, steep) * (1 - 0.8 * outcrop(x, z))
    bearing = np.degrees(np.arctan2(x, -z))
    chance *= np.where((np.abs(bearing - 30) < 32) & (np.hypot(x, z) < 260), 0.25, 1)
    chance = np.maximum(chance * 0.8, smooth(0.35, 0.8, m.at("wood", x, z)) * 0.5)
    keep = (r.uniform(0, 1, len(p)) < chance) & clear(p) & (gap(p) < 0.6)
    inner = chance[keep]
    p = p[keep]
    extra, depth = [], []
    for gx, gz, radius, count in GROVES:
        for _ in range(count):
            a, d = r.uniform(0, 6.28), 0.75 * radius * math.sqrt(r.uniform(0.02, 1))
            extra.append((gx + d * math.cos(a), gz + d * 0.8 * math.sin(a)))
            depth.append(1.05 - 0.55 * d / radius)
    extra, depth = np.array(extra), np.array(depth)
    apart = cKDTree(extra).query(p)[0] > 2.5
    p, inner = np.vstack([extra, p[apart]]), np.r_[depth, inner[apart]]
    far = np.hypot(*p.T)
    # Not every tree of a thicket can be drawn: so many in each ring, whole groups first.
    chosen = []
    for a, b, most in ((0, FULL, 88), (FULL, 230, 120), (230, MID, 130), (MID, 900, 330)):
        ring = np.flatnonzero((far >= a) & (far < b))
        value = inner[ring] + 0.5 * r.uniform(0, 1, len(ring)) + 5 * (ring < len(extra))
        chosen.append(ring[np.argsort(-value)][:most])
    chosen = np.concatenate(chosen)
    p, inner = p[chosen], inner[chosen]
    tall = np.clip(3.2 + 7.2 * inner ** 1.2 * r.uniform(0.6, 1.2, len(p)), 1.6, 12.5)
    # Young trees stand at the edge of the groups, not between the old ones.
    old = p[np.hypot(*p.T) < 130]
    turn = r.uniform(0, 2 * np.pi, len(old) * 3)
    young = np.repeat(old, 3, axis=0) + r.uniform(1.8, 4.5, len(turn))[:, None] * np.column_stack([np.cos(turn), np.sin(turn)])
    young = young[clear(young) & (cKDTree(old).query(young)[0] > 1.7)]
    young = young[r.permutation(len(young))][:34]
    p, tall = np.vstack([p, young]), np.r_[tall, r.uniform(1.1, 3.2, len(young))]
    up = ground(p, 0.15) - 0.03 * tall
    kind = r.choice(2, len(p), p=(0.61, 0.39))
    kind[tall < 3.6] = 2
    for i, (name, size) in enumerate((("fir-a", 8.0), ("fir-b", 9.0), ("fir-c", 2.6))):
        own = kind == i
        note(name, p[own], up[own], tall[own] / size)

    # The nearest forest that the tour looks down on: single crowns. What lies further away is a layer of
    # the land, see turf_part().
    r = np.random.default_rng(78)
    q = grid(1500, 11, 600, -900)
    q = q[(np.hypot(*q.T) > 450) & (np.hypot(*q.T) < 1700)]
    sight = in_sight(m, q, 10) * smooth(0.5, 0.85, m.at("wood", *q.T)) * (gap(q) < 3)
    pick = np.argsort(-sight * r.uniform(0.6, 1, len(q)))[:700]
    pick = pick[sight[pick] > 0]
    q = q[pick]
    tall = r.uniform(8, 17, len(q))
    up = ground(q, 0.8)
    kind = r.uniform(size=len(q)) < 0.6
    for name, own, size in (("fir-a", kind, 8.0), ("fir-b", ~kind, 9.0)):
        far_trees[name] = np.column_stack([q[own, 0] * 10, up[own] * 10, q[own, 1] * 10, tall[own] / size * 100]).round().astype(int)
        out[name] = np.vstack([out[name], far_trees[name]])

    # Rocks: where stone comes through, along the path and at random; small ones are many.
    r = np.random.default_rng(79)
    p = np.vstack([grid(330, 4.5), grid(70, 2.1), grid(120, 3.0, -50, 150)])
    x, z = p.T
    worn = np.minimum(along(PATH, x, z), along(SIDE_PATH, x, z))
    share = 0.02 + 0.22 * outcrop(x, z) + 0.05 * smooth(0.5, 1.5, noise(x, z, 38, 190)) + 0.10 * smooth(3.5, 1.0, worn)
    share *= np.where(np.hypot(x, z) > 80, 0.55, 1) * np.where(along(WAY, x, z) < 60, 1.5, 1)
    ok = (r.uniform(0, 1, len(p)) < share) & (house(x, z) > 3) & (worn > 0.9) & (m.at("lake", x, z) < 0.02)
    p = p[ok]
    order = np.argsort(np.minimum(np.hypot(*p.T), 12 + along(WAY, *p.T)) * r.uniform(0.6, 1.4, len(p)))
    p = p[order][:420]
    size = np.clip(0.26 + 0.14 * r.pareto(1.9, len(p)) + 0.35 * outcrop(*p.T) * r.uniform(0, 1, len(p)), 0.22, 1.7)
    up = ground(p, 0) + 0.02 * size
    kind = r.choice(3, len(p), p=(0.42, 0.33, 0.25))
    for i, name in enumerate(("rock-a", "rock-b", "rock-c")):
        note(name, p[kind == i], up[kind == i], size[kind == i])
    rocks = cKDTree(p)

    # Low plants, only where a camera comes near: around the cabin and along the way to it.
    def low_plants(name, seed, count, pitch, reach, chance, size, sink):
        nonlocal r
        r = np.random.default_rng(seed)
        more = grid(120, pitch * 1.5, -60, 170)
        p = np.vstack([grid(46, pitch, -4, 8), more[np.abs(more - (-4, 8)).max(1) > 46]])
        x, z = p.T
        far = np.minimum(np.hypot(x + 4, z - 8), 14 + 0.9 * along(WAY, x, z) + 0.06 * np.hypot(x, z))
        worn = np.minimum(along(PATH, x, z), along(SIDE_PATH, x, z))
        ok = (far < reach) & (house(x, z) > 0.9 + r.uniform(0, 1.2, len(p))) & (worn > 0.8) & (np.hypot(x + 13, z + 12.5) > 2.2) & (np.hypot(x + 10.3, z - 5.6) > 1.0)
        ok &= (r.uniform(0, 1, len(p)) < chance(x, z) * (1 - 0.85 * outcrop(x, z))) & (rocks.query(p)[0] > 0.5)
        p, far = p[ok], far[ok]
        p = p[np.argsort(far * r.uniform(0.45, 1.55, len(p)))][:count]
        note(name, p, ground(p, sink), np.clip(r.normal(size, size * 0.24, len(p)), size * 0.5, size * 1.7))

    grass = lambda x, z: smooth(0.0, 0.9, noise(x, z, 5, 401) + 0.5 * noise(x, z, 1.7, 404))  # noqa: E731
    low_plants("tuft", 81, 2500, 0.5, 46, lambda x, z: 0.06 + 0.8 * grass(x, z), 0.85, 0.02)
    low_plants("tuft-b", 82, 900, 0.9, 70, lambda x, z: 0.04 + 0.5 * smooth(0.4, -0.6, noise(x, z, 9, 405)), 1.0, 0.04)
    low_plants("shrub-a", 83, 620, 0.9, 60, lambda x, z: 0.8 * smooth(0.2, 1.1, noise(x, z, 11, 402)), 1.1, 0.03)
    low_plants("shrub-b", 84, 260, 1.8, 80, lambda x, z: 0.7 * smooth(0.5, 1.3, noise(x, z, 19, 403)), 1.0, 0.04)
    return out


def lakes(m, reach=1700):
    """The surfaces of the small lakes near the cabin."""
    import shapely
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector

    v, t = [], []
    for outer, _ in outlines("lakes"):
        ring = np.array(outer)
        if np.hypot(*ring.mean(0)) > reach:
            continue
        poly = f.smooth(ring[:-1], 2).simplify(0.8).buffer(1.5)
        inner = m.raster([(outer, [])]) > 0.5
        level = float(np.median(m.maps["h"][inner])) + 0.6 if inner.any() else 0
        c = np.asarray(poly.exterior.coords)[:-1]
        co, _, faces, *_ = delaunay_2d_cdt([Vector(q) for q in c], [(i, (i + 1) % len(c)) for i in range(len(c))], [], 1, 1e-4)
        q = np.array([a[:] for a in co])
        at = len(v)
        v += np.column_stack([q[:, 0], level - curve(q[:, 0], q[:, 1]), q[:, 1]]).tolist()
        t += (f.orient(np.array([a[:3] for a in faces if len(a) == 3]), q, -1) + at).tolist()
    return np.array(v), np.array(t)


# ── Layout ───────────────────────────────────────────────────────────────────
def write_layout(m, places, counts=None):
    """What others build against: places, pivots, courses, views, heights of the ground."""
    at, up = face_of_terminal()

    def grid(half, step, fine):
        g = np.arange(-half, half + 1, step)
        a = np.arange(-step / 2, step / 2 + 0.1, fine)
        rows = []
        for z in g:
            x, dz = np.meshgrid((g[:, None] + a).ravel(), a)
            h = height(m, x, z + dz, max(1.0, fine / 4)).reshape(len(a), len(g), len(a)).max((0, 2))
            rows.append([math.ceil(q) for q in h])
        return rows

    r1 = lambda p: [round(float(q), 3) + 0.0 for q in p]  # noqa: E731
    levels = {k: [int((np.hypot(a[:, 0], a[:, 2]) < 10 * d).sum()) for d in (FULL, MID)] for k, a in places.items() if k.startswith("fir")}
    out = {
        "about": "Invented cabin in real terrain of the northern Selkirk Mountains, Canada. Written by scripts/assets/build_mountain.py; do not edit by hand. Sizes: data/raw/remote/homes.json. Why and how: research/part-06/modelling-mountain.md.",
        "credit": "Elevation: Terrain Tiles (Mapzen), from the Canadian Digital Elevation Model. Contains information licensed under the Open Government Licence – Canada and the Open Government Licence – British Columbia. Rocks, plants and the cabin are invented.",
        "frame": {"axes": "x east, y up, z south, metres, true height", "origin": "on the ground in the middle of the cabin", "turn": "Degrees about y as in Matrix4.makeRotationY"},
        "position": {"lat": LAT, "lon": LON, "up": SEA, "rule": "The origin stands at this place, up is its height above the sea. SITES.home in src/lib/remote/places.ts needs these three numbers. The curve of the Earth is in the land."},
        "season": "early October, a clear day after the first light snow",
        "sun": {**SUN, "sky": AMBIENT, "direct": DIRECT, "rule": "Compass bearing and height in degrees. Shadows that mountains throw on each other and the relief of the detail are baked into the colour of the land for this sun and for this ratio between the light of the sky and of the sun. Up to about 15 degrees away it still looks right. Shadows of cabin, mast and trees are not baked."},
        "land": {
            "rings": {"land-near": 320, "land": 3700, "land-far": 13000, "land-rim": 50000},
            "lowest": round(float(m.maps["h"].min())),
            "highest": round(float(m.maps["h"].max())),
            "dissolve": [26000, 46000],
            "rule": "Half widths in metres. The outer edge is a square of 100 km: between the two distances of dissolve the land has to be gone in haze or paper. Highest and lowest are metres above the origin within 10 km.",
        },
        "parts": {
            "fixed": ["land-near", "land", "land-far", "land-rim", "land-turf", "land-crowns", "water", "cabin", "cabin-inside", "mast", "cable"],
            "cuts": {"cut-south": {"x": [CUT, 4.25], "y": [FLOOR, PLATE], "z": [WZ - LOG, WZ + LOG], "move": [0, 0, 2.2], "rule": "The corner of the south wall with the window before the table. Comes off to the south or dissolves; behind it the room is modelled."}},
            "pivots": {"terminal": {"at": [MAST[0], MAST_TOP, MAST[1]], "rule": "origin on the top of the mast; tilted already, nothing in it moves"}},
            "inside": ["cabin-inside"],
            "materials": "land-near and land-far (colour only, rough), land-turf (alpha test at 0.5; grass a few centimetres above the ground, its picture comes again every 7.5 m), plants (alpha test at 0.5, two-sided; trees and rocks), brush (the same picture, one-sided; low plants and the trees that are seen from afar), house (colour, roughness and metalness), house-glass (alpha 0.25), water (smooth).",
        },
        "cabin": {
            "x": [-4.02, 4.02], "z": [-3.02, 3.02], "floor": FLOOR, "plate": PLATE, "ridge": RIDGE, "eaves": [-EAVE, EAVE], "verge": list(VERGE),
            "roof": "two slopes of 45 degrees, ridge along x at z = 0: outer surface y = 6.6 − |z|",
            "porch": {"x": [-5.58, -4.02], "floor": FLOOR - 0.06, "door": [-4.02, FLOOR, 1.55]},
            "chimney": [-2.0, 7.12, -1.0],
        },
        "terminal": {"at": r1(at), "normal": [round(float(q), 4) + 0.0 for q in up], "tilt": TILT, "size": [0.594, 0.0397, 0.383], "field": 110, "rule": "at is the middle of the radiating face, from which the signal leaves. Long side east-west, the face leans to the north. Satellites within field / 2 of the normal can be reached."},
        "cable": {"points": [list(p) for p in CABLE], "diameter": 0.006, "bend": 0.05, "wall": 7, "rule": "From the terminal to the router as in src/lib/travel/layout, corners rounded by bend: down the mast and the gable, drip loop, through the wall between point 7 and 8 (counted from 0), to the back of the router."},
        "room": {
            "x": [-3.78, 3.78], "z": [-2.78, 2.78], "floor": FLOOR, "ceiling": round(PLATE + 0.1, 2),
            "window": {"x": list(OPEN["south"][1][:2]), "y": list(OPEN["south"][1][2:]), "z": WZ + LOG},
            "table": {"x": [3.02, 3.76], "z": [0.08, 1.72], "top": 1.54},
            "router": {"at": list(ROUTER[:3]), "turn": ROUTER[3], "size": list(ROUTER_SIZE), "middle": [ROUTER[0], round(ROUTER[1] + ROUTER_SIZE[1] / 2, 3), ROUTER[2]]},
            "laptop": {"at": list(LAPTOP[:3]), "turn": LAPTOP[3], "screen": r1(laptop_screen()), "rule": "looks to the south-west, towards the window"},
            "lamp": r1((LAMP[0] - 0.115, LAMP[1] + 0.34, LAMP[2] + 0.115)),
            "chair": [2.62, FLOOR, 0.82],
        },
        "wifi": {"from": [ROUTER[0], round(ROUTER[1] + ROUTER_SIZE[1] / 2, 3), ROUTER[2]], "to": r1(laptop_screen()), "rule": "router to laptop, through the air of the room"},
        "views": {
            "region": {"eye": [-9000, 21000, 22000], "target": [1500, 0, -3000], "fov": 35},
            "peaks": {"eye": [-3300, 1750, 4300], "target": [1500, -100, -1500], "fov": 35},
            "plateau": {"eye": [-165, 112, 365], "target": [190, 22, -420], "fov": 35},
            "cabin": {"eye": [-24, 7.5, 31], "target": [3.4, 5.2, -3], "fov": 35},
            "terminal": {"eye": [1.75, 9.0, 3.1], "target": [4.45, 7.62, 0.45], "fov": 35},
            "terminalFace": {"eye": [7.4, 9.1, -2.0], "target": [4.45, 7.6, 0.5], "fov": 35},
            "window": {"eye": [1.2, 2.4, 4.9], "target": [3.3, 1.75, 0.9], "fov": 35},
            "router": {"eye": [2.2, 2.1, 2.3], "target": [3.5, 1.6, 1.05], "fov": 35},
            "rule": "From far to near, tested with the model; fov is upright, in degrees, for a wide picture. Most look to the north and north-east: behind the cabin the ground falls to a valley, beyond it stands the highest massif of the range.",
        },
        "ground": {
            "rule": "A camera stays above height(x, z) + margin; near trees stand up to 12 m above the ground. Rows from north to south, columns from west to east, steps of `step` metres from −half to half; the highest ground of each cell in metres above the origin.",
            "margin": 3,
            "near": {"half": 320, "step": 40, "rows": grid(320, 40, 8)},
            "far": {"half": 12000, "step": 1000, "rows": grid(12000, 1000, 50)},
        },
        "places": {
            "rule": "lists: for each part whole numbers in fours: x, y, z in decimetres and size in percent. Number i is turned by i × 137.508 degrees. Nearest to the cabin first, so that fewer can be drawn. levels: up to which number the full and the middle version is meant in the best quality; the rest is -low. For the next lower quality take one version less.",
            "turn": TURN,
            "levels": levels,
            "lists": {k: a.ravel().tolist() for k, a in places.items()},
        },
    }  # fmt: skip
    if counts:
        out["triangles"] = counts

    def lines(v, depth=0):
        tab = "\t" * depth
        if isinstance(v, dict):
            return "{\n" + ",\n".join(f"{tab}\t{json.dumps(k, ensure_ascii=False)}: {lines(q, depth + 1)}" for k, q in v.items()) + f"\n{tab}}}"
        if isinstance(v, list) and v and isinstance(v[0], list):
            return "[\n" + ",\n".join(f"{tab}\t{lines(q, depth + 1)}" for q in v) + f"\n{tab}]"
        return json.dumps(v, ensure_ascii=False)

    LAYOUT.write_text(lines(out) + "\n")
    subprocess.run([f.ROOT / "node_modules/.bin/prettier", "--write", LAYOUT], check=True, stdout=subprocess.DEVNULL)
    print(f"{LAYOUT.name}: {LAYOUT.stat().st_size / 1024:.0f} kB; places {({k: len(a) for k, a in places.items()})}")


def laptop_screen():
    """Middle of the screen of the laptop."""
    x, y, z, deg = LAPTOP
    a, b = math.radians(deg), math.radians(18)
    up, back = 0.014 + 0.108 * math.cos(b), -0.108 - 0.108 * math.sin(b)
    return np.array([x + math.sin(a) * back, y + up, z + math.cos(a) * back])


# ── Everything ───────────────────────────────────────────────────────────────
def settle(path):
    """Rounds what the eye cannot see, so that it packs better: normals by a quarter of
    a degree at most, and places in the pictures by half a pixel at most."""
    import struct

    data = bytearray(path.read_bytes())
    size = struct.unpack("<I", data[12:16])[0]
    head = json.loads(data[20 : 20 + size])

    def rounded(i, steps):
        a = head["accessors"][i]
        view = head["bufferViews"][a["bufferView"]]
        assert a["componentType"] == 5126 and "byteStride" not in view
        k = len(steps)
        n = np.frombuffer(data, "<f4", a["count"] * k, 28 + size + view.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
        steps = np.array(steps)
        most = np.floor(1 / steps)
        n[:] = np.clip(np.round(n / steps), -most, most) * steps  # never above 1

    done = set()
    for mesh in head["meshes"]:
        land = mesh["name"].startswith("land")
        for p in mesh["primitives"]:
            normal, uv = p["attributes"]["NORMAL"], p["attributes"].get("TEXCOORD_0")
            if normal not in done:
                rounded(normal, [4 / 511] * 3)
            # The picture of the turf comes again and again: its places are no fractions, and rounded already.
            if uv is not None and uv not in done and not mesh["name"].startswith(("land-turf", "land-crowns")):  # the pictures of the land are 4096 wide and 1024 high
                rounded(uv, (1 / 8191, 4 / 8191) if land else (4 / 8191, 4 / 8191) if mesh["name"].startswith(("cabin", "cut")) else (8 / 8191, 8 / 8191))
            done |= {normal, uv}
    path.write_bytes(data)


def main():
    import bpy

    import travel as t
    from build_home import measure
    from PIL import Image

    draft = "--draft" in sys.argv
    m, points = land()
    sheets = unused(land_textures(m, points, []), points, [n for n, _ in VERSIONS])
    places = scatter(m, points)
    Timber = house_kit()
    f.reset()
    turf = turf_picture()
    to = lambda v: np.asarray(v, float)[:, [0, 2, 1]] * (1, -1, 1)  # noqa: E731

    def simple(name, picture, rough, orm=None, **more):
        mat = f.material(name, rough=rough, base=f.image(f"{name}-base", picture), orm=f.image(f"{name}-orm", orm) if orm is not None else None, **more)
        mat.use_backface_culling = True
        return mat

    materials = {
        "near": simple("land-near", sheets["near"], 0.96),
        "far": simple("land-far", sheets["far"], 0.96),
        "plants": simple("plants", plant_picture(), 0.92),
        "turf": simple("land-turf", turf, 0.96),
        "house": simple("house", *(lambda a, b: (a, 1.0, b))(*house_picture())),
    }
    same = next(n.image for n in materials["plants"].node_tree.nodes if n.type == "TEX_IMAGE")
    materials["brush"] = f.material("brush", rough=0.95, base=same)
    # Leaves: cut out where the picture is clear. Boughs are seen from both sides, low plants from one.
    for name in ("plants", "brush", "turf"):
        nodes, links = materials[name].node_tree.nodes, materials[name].node_tree.links
        step = nodes.new("ShaderNodeMath")
        step.operation = "ROUND"
        picture = next(n for n in nodes if n.type == "TEX_IMAGE")
        body = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
        links.new(picture.outputs["Alpha"], step.inputs[0])
        links.new(step.outputs[0], body.inputs["Alpha"])
        materials[name].use_backface_culling = name != "plants"
    glass = f.material("house-glass", color=(0.42, 0.50, 0.52), rough=0.06)
    next(n for n in glass.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Alpha"].default_value = 0.25
    glass.surface_render_method = "BLENDED"
    glass.use_backface_culling = False
    materials["glass"] = glass
    water = f.material("water", color=tuple(linear((44, 62, 64))), rough=0.1)
    water.use_backface_culling = True

    out = []
    for count, suffix in VERSIONS:
        for name, (v, tris, uv, n, texture) in land_parts(points, count, suffix).items():
            out.append(f.mesh_object(name, to(v), tris, materials[texture], uv, to(n)))
    for count, suffix in VERSIONS[:2]:
        # Two parts: the steps of the compressed file are a fraction of the size of a part, and near by they have to be centimetres.
        for name, (v, tris, uv, n, c) in turf_part(m, sheets, points, count).items():
            ob = f.mesh_object(name + suffix, to(v), tris, materials["turf"], uv, to(n))
            layer = ob.data.color_attributes.new("shade", "BYTE_COLOR", "POINT")
            layer.data.foreach_set("color", np.column_stack([c, np.ones(len(c))]).astype(np.float32).ravel())
            ob.data.color_attributes.active_color = layer
            ob.data.color_attributes.render_color_index = 0
            out.append(ob)
    v, tris = lakes(m)
    out.append(f.mesh_object("water", to(v), tris, water, np.zeros((len(v), 2)), np.tile((0.0, 0, 1), (len(v), 1))))
    for name, P in plants().items():
        ob = f.mesh_object(name, to(np.vstack(P.v)), P.f, materials["brush" if name in LOW or name.endswith("-low") and name.startswith("fir") else "plants"], np.vstack(P.uv), to(np.vstack(P.n)))
        layer = ob.data.color_attributes.new("shade", "BYTE_COLOR", "POINT")
        shade = np.clip(np.vstack(P.shade), 0, 1)
        layer.data.foreach_set("color", np.column_stack([shade, np.ones(len(shade))]).astype(np.float32).ravel())
        ob.data.color_attributes.active_color = layer
        ob.data.color_attributes.render_color_index = 0
        out.append(ob)

    # The house, with the shade that its parts throw on each other.
    models = {}
    for name, draw in HOUSE.items():
        # A version that saves little is left out: the engine then takes the next finer one.
        for level in {"cable": (0,), "cabin-inside": (0, 2), "cut-south": (0, 2), "terminal": (0, 2)}.get(name, (0, 1, 2)):
            M = Timber(name, level)
            draw(M)
            models[name, level] = M
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    floor = bpy.context.object
    for level in (0, 1, 2):
        solid = {}
        for name in HOUSE:
            M = models.get((name, level))
            if M:
                # One corner of the coarse roof under the snow would darken a third of it: there snow takes no light.
                finish = M.finish
                M.finish = [q if level == 0 or q != "snow" else "pane" for q in finish]
                solid[name] = M.build("-solid", glass=False)
                M.finish = finish
        at = (MAST[0], -MAST[1], MAST_TOP)
        if "terminal" in solid:
            solid["terminal"].location = at
        everything = [floor, *solid.values()]
        samples = 6 if draft else 48
        for name in solid:
            M = models[name, level]
            if name == "terminal":
                rest = [solid[name]]
                solid[name].location = (0, 0, 0)
                light = 1 - 0.55 * (1 - measure(M, rest, 0.4, samples))
                solid[name].location = at
            elif name == "cabin-inside":
                light = 1 - 0.60 * (1 - measure(M, [o for k, o in solid.items() if k != "cut-south"], 4.0, samples))
            else:
                light = 1 - 0.68 * (1 - measure(M, everything, 1.6, samples))
                if name in ("cabin", "cut-south"):
                    # The inner faces of the walls belong to the room, which is measured with the corner open.
                    dark = 1 - 0.60 * (1 - measure(M, [o for k, o in solid.items() if k != "cut-south" or name == k], 4.0, samples))
                    p = np.vstack(M.v)
                    within = []
                    for q, n, finish in zip(M.f, M.n, M.finish):
                        if finish == "pane":
                            continue
                        c = p[list(q)].mean(0)
                        ahead = c + np.mean(n, 0) * 0.25
                        within += [finish.partition("@")[0] in INDOOR or abs(ahead[0]) < 3.85 and abs(ahead[2]) < 2.85 and 0.5 < c[1] < RIDGE - 0.1 - abs(c[2])] * len(q)
                    light = np.where(within, dark, light)
            light = np.round(light * 24) / 24
            out.append(M.dress(M.build(("", "-mid", "-low")[level]), materials, light))
        for ob in solid.values():
            bpy.data.objects.remove(ob)
    bpy.data.objects.remove(floor)
    for ob in out:
        ob.hide_render = False
    t.export("mountain", out)
    settle(f.ROOT / ".work/assets/mountain.glb")

    size = {o.name: sum(len(q.vertices) - 2 for q in o.data.polygons) for o in out}
    total = []
    for level in range(3):
        n = 0
        for name in {k.removesuffix("-mid").removesuffix("-low") for k in size}:
            pick = lambda q: next(size[name + e] for e in ("", "-mid", "-low")[q::-1] if name + e in size)  # noqa: E731
            if name in places:
                full, mid = (*_levels(places, name), 0)[:2]
                k = len(places[name])
                share = (1, 0.6, 0.3)[level] if name in LOW else 1
                if name.startswith("fir"):
                    n += full * pick(level) + (mid - full) * pick(min(2, level + 1)) + int((k - mid) * (1, 0.6, 0.25)[level]) * pick(2)
                else:
                    n += int(k * share) * pick(level)
            else:
                n += pick(level)
        total.append(n)
    print(f"triangles with everything on show: {total}")
    write_layout(m, places, {"full": total[0], "mid": total[1], "low": total[2], "rule": "Everything at once. In the middle version 60 % and in the low one 25 % of the far trees, and 60 % and 30 % of the low plants."})


def _levels(places, name):
    a = places[name]
    return tuple(int((np.hypot(a[:, 0], a[:, 2]) < 10 * d).sum()) for d in (FULL, MID)) if name.startswith("fir") else (len(a), len(a))


if __name__ == "__main__" and "--land" in sys.argv:
    import time

    from PIL import Image

    start = time.time()
    M, POINTS = land()
    print(f"land {time.time() - start:.0f} s")
    only = sys.argv[sys.argv.index("--land") + 1 :]
    for name, picture in land_textures(M, POINTS, only or None).items():
        Image.fromarray(picture).save(BASE / f"cache/mountain-{name}.png")
    print(f"sheets {time.time() - start:.0f} s")
elif __name__ == "__main__" and "--layout" in sys.argv:
    M, POINTS = land()
    write_layout(M, scatter(M, POINTS), json.loads(LAYOUT.read_text()).get("triangles"))
elif __name__ == "__main__":
    main()
