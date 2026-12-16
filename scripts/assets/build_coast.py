"""The shore at which the land ends in "How data travels": a beach of Toucheng, Yilan.

Real terrain, simplified: hills, the plain, the beach and the island on the horizon, from the
Copernicus GLO-30 elevation model; fields, woods, roads and a part of the houses from
OpenStreetMap. Nothing is shown that has to do with networks, and around the place where the
line reaches the sea there is no building. The sea itself is drawn by the viewer.

Everything here is a surface over a plan, so the meshes are written directly, without Blender:
places and one colour per corner, which holds the tint of the ground and how open the sky is.
Directions of the surfaces follow from the triangles when the model is loaded.

Frame: metres, x east, y up, z south, origin at 24.86 N, 121.83 E at sea level, with the curve
of the Earth included. Parts: `beach` (the nearest 1.2 km),
`land` (up to 8 km), `houses`, `road` and `surf` (a strip along the waterline whose colour says
where a point is: red from the sea to the sand, green along it), each also as -mid and -low with
fewer triangles; `turtle`, the island offshore; `tree`, one crown, placed by the viewer.

Input, not committed:
  .work/part-04/maps/dem/n24e121.npy   Copernicus DEM GLO-30, cell N24 E121, as an array
  .work/part-04/maps/osm-taiwan        extract of OpenStreetMap by Geofabrik, 2026-12-09
Run:  .venv/bin/python scripts/assets/build_coast.py && node scripts/assets/optimize.mjs coast
"""

import json
import math
import pathlib
import struct
import sys

import numpy as np
import shapely
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import Delaunay, cKDTree

sys.path.insert(0, str(pathlib.Path(__file__).parent))
sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "data"))
import build_travel_maps as maps  # noqa: E402
import forge as f  # noqa: E402
import travel as t  # noqa: E402

ORIGIN = (24.86, 121.83)
R = 6_371_000.0
REACH = 8_000
NEAR = 1_200
CELL = 10
MY = math.radians(1) * R
MX = MY * math.cos(math.radians(ORIGIN[0]))
random = np.random.default_rng(24)


def to_plane(ll):
    """Longitude and latitude to metres east and north of the origin."""
    ll = np.asarray(ll, float)
    return np.column_stack([(ll[:, 0] - ORIGIN[1]) * MX, (ll[:, 1] - ORIGIN[0]) * MY])


SHORE = to_plane([maps.COAST[::-1]])[0]

# ── Height and water on a grid of 10 m, north at the top ─────────────────────
SIDE = 2 * (REACH + 400) // CELL
axis = (np.arange(SIDE) + 0.5) * CELL - REACH - 400
EAST, NORTH = np.meshgrid(axis, axis[::-1])
dem = np.load(maps.WORK / "dem/n24e121.npy")


def raw(east, north):
    lat, lon = ORIGIN[0] + north / MY, ORIGIN[1] + east / MX
    return map_coordinates(dem, [(25 - lat) * 3600 - 0.5, (lon - 121) * 3600 - 0.5], order=1, mode="nearest")


height = raw(EAST, NORTH)
# The model has the sea at exactly zero; its edge is made smooth before anything is measured from it.
wet = gaussian_filter((height < 0.35).astype(np.float32), 2.2) > 0.5
shore = (distance_transform_edt(~wet) - distance_transform_edt(wet)) * CELL
shore = gaussian_filter(shore, 1.6)  # metres inland, negative on the water
# Houses and trees are part of this elevation model. On flat land they would look like dunes.
steep = np.hypot(*np.gradient(gaussian_filter(height, 6), CELL))
flat = 1 - np.clip((steep - 0.06) / 0.12, 0, 1)
ground = height * (1 - flat) + gaussian_filter(np.maximum(height, 0.6), 7) * flat
ground = np.maximum(ground, 1.2)
# A limit for the first hundred metres only; behind them the hills are as high as they are.
beach = np.where(shore < 45, 0.05 * shore, 2.25 + (shore - 45) * 0.06 + np.maximum(shore - 110, 0) * 1.5)
land = np.where(shore > 0, np.minimum(ground, beach), np.maximum(0.03 * shore, -3))

# ── Cover ────────────────────────────────────────────────────────────────────
BOX = (ORIGIN[1] - 0.085, ORIGIN[0] - 0.08, ORIGIN[1] + 0.085, ORIGIN[0] + 0.08)


def raster(polygons):
    from PIL import Image, ImageDraw

    im = Image.new("L", (SIDE, SIDE), 0)
    d = ImageDraw.Draw(im)
    for p in polygons:
        d.polygon([((x - axis[0]) / CELL, (axis[-1] - y) / CELL) for x, y in p], fill=255)
    return np.asarray(im, np.float32) / 255


use = maps.Layer("landuse_a")
kind = use.column(maps.KIND)
inside = use.inside(BOX)


def areas(*names):
    chosen = inside & np.isin(kind, [n.encode() for n in names])
    return [to_plane(use.parts(i)[0]) for i in np.flatnonzero(chosen)]


woods = np.maximum(raster(areas("forest", "scrub")), np.clip((gaussian_filter(height, 8) - 22) / 20, 0, 1))
fields = raster(areas("farmland", "farmyard", "orchard", "meadow"))
town = raster(areas("residential", "commercial", "industrial", "retail"))
# A belt of trees stands behind the beaches of this coast.
belt = np.clip(1 - np.abs(shore - 105) / 34, 0, 1) * (gaussian_filter(height, 4) < 14) * (1 - town)
woods = np.maximum(woods, gaussian_filter(belt, 1.2))


def finish(key):
    return np.array(t.FINISHES[key][0], float) / 255


def tint(east, north):
    """Colour of the ground, in the finishes of the other models and lightened like the map."""
    at = [(axis[-1] - north) / CELL, (east - axis[0]) / CELL]
    pick = lambda a, soft=1.5: map_coordinates(gaussian_filter(a, soft), at, order=1, mode="nearest")[:, None]  # noqa: E731
    paper = np.array([0.965, 0.961, 0.945])
    c = np.tile(finish("leaf") * 0.35 + paper * 0.65, (len(east), 1))
    c += (finish("leaf") * 0.2 + finish("tile-ivory") * 0.8 - c) * pick(fields) * 0.7
    c += (finish("paving") - c) * pick(town) * 0.75
    c += (finish("leaf") * 0.66 + paper * 0.34 - c) * pick(woods)
    d = pick(shore, 0.1)
    # Sand lies along the open sea, not around ponds and river mouths.
    sand = np.clip(1 - (d - 62) / 22, 0, 1) * pick(open_shore, 1)
    c += (np.array([0.895, 0.872, 0.82]) - c) * sand
    damp = np.clip(1 - (d - 4) / 12, 0, 1)
    return c * (1 - 0.14 * damp)


# Near the open sea: water that has room for a circle of 260 m, and 110 m around it.
roomy = distance_transform_edt(wet) * CELL > 260
open_sea = distance_transform_edt(~roomy) * CELL < 300
open_shore = gaussian_filter((distance_transform_edt(~(open_sea & wet)) * CELL < 110).astype(float), 2)

# Light that the hills take from each other: how open the sky is, measured at three scales.
openness = np.ones_like(land)
for sigma, gain in ((3, 0.018), (9, 0.010), (26, 0.005)):
    openness -= np.clip((gaussian_filter(land, sigma) - land) * gain, -0.05, 0.2)

# ── Meshes ───────────────────────────────────────────────────────────────────


def sample(a, p, order=1):
    return map_coordinates(a, [(axis[-1] - p[:, 1]) / CELL, (p[:, 0] - axis[0]) / CELL], order=order, mode="nearest")


def curved(p, up):
    """Plan and height to x, y, z with the curve of the Earth."""
    return np.column_stack([p[:, 0], up - (p**2).sum(1) / (2 * R), -p[:, 1]])


def spread(step, least, most):
    """Points as even as raindrops are not, denser towards the place where the line ends."""
    out, grid = [], math.ceil((REACH + 200) / step)
    for i in range(-grid, grid + 1):
        for j in range(-grid, grid + 1):
            out.append(((i + (j % 2) * 0.5) * step, j * step * 0.866))
    p = np.array(out)
    p += random.uniform(-0.18, 0.18, p.shape) * step
    far = np.hypot(*(p - SHORE).T)
    keep = (far >= least) & (far < most) & (np.abs(p) < REACH).all(1)
    return p[keep]


def waterline(step, least, most):
    """Points exactly on the edge of the water."""
    import contourpy

    out = []
    for line in contourpy.contour_generator(axis, axis[::-1], shore).lines(0.0):
        s = shapely.LineString(line)
        if s.length > 300:
            out += [s.interpolate(d).coords[0] for d in np.arange(0, s.length, step)]
    p = np.array(out)
    far = np.hypot(*(p - SHORE).T)
    return p[(far >= least) & (far < most) & (np.abs(p) < REACH).all(1)]


def terrain(name, rings, hole=0.0):
    """Triangles over points whose spacing grows in rings: (spacing, from, to)."""
    parts = []
    for step, least, most in rings:
        edge = waterline(step * 0.8, least, most)
        p = spread(step, least, most)
        d = sample(shore, p)
        p = p[d > -max(40, step * 1.1)]
        if len(edge):
            p = p[cKDTree(edge).query(p)[0] > step * 0.45]
        parts += [edge, p]
    p = np.vstack(parts)
    p = p[np.unique(np.round(p).astype(int), axis=0, return_index=True)[1]]
    tris = f.orient(Delaunay(p).simplices, p)
    far = np.hypot(*(p - SHORE).T)
    longest = np.max([np.hypot(*(p[tris[:, i]] - p[tris[:, i - 1]]).T) for i in range(3)], axis=0)
    biggest = np.array([max(s for s, a, b in rings if a <= r < b or b == rings[-1][2]) for r in far[tris].mean(1)])
    keep = (longest < biggest * 4) & (sample(shore, p)[tris].max(1) > -1)
    if hole:
        keep &= far[tris].max(1) > hole
    tris = tris[keep]
    up = sample(land, p)
    if hole:
        # Where two meshes overlap the farther one lies lower.
        up -= 2.5 * np.clip((hole + 160 - far) / 160, 0, 1)
    used, tris = np.unique(tris, return_inverse=True)
    build(name, p[used], up[used], tris.reshape(-1, 3))


def build(name, p, up, tris):
    mesh(name, curved(p, up), tris, tint(p[:, 0], p[:, 1]) * np.clip(sample(openness, p), 0.62, 1.06)[:, None])


MESHES = {}


def mesh(name, xyz, tris, colours):
    """Colours are numbers for the eye, not for light; the viewer reads them as they are here."""
    shade = np.round(np.clip(colours, 0, 1) * 255).astype(np.uint8)
    MESHES[name] = (np.asarray(xyz, "<f4"), np.asarray(tris, "<u4"), np.column_stack([shade, np.full(len(shade), 255, np.uint8)]))


def write(path):
    """The meshes as one binary glTF file."""
    chunks, views, accessors, meshes, nodes = [], [], [], [], []

    def add(array, kind, component, target, **more):
        data = array.tobytes()
        views.append({"buffer": 0, "byteOffset": sum(map(len, chunks)), "byteLength": len(data), "target": target})
        chunks.append(data + b"\0" * (-len(data) % 4))
        width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[kind]
        accessors.append({"bufferView": len(views) - 1, "componentType": component, "count": array.size // width, "type": kind, **more})
        return len(accessors) - 1

    for name, (xyz, tris, colours) in MESHES.items():
        place = add(xyz, "VEC3", 5126, 34962, min=xyz.min(0).tolist(), max=xyz.max(0).tolist())
        shade = add(colours, "VEC4", 5121, 34962, normalized=True)
        index = add(tris.ravel(), "SCALAR", 5125, 34963)
        meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": place, "COLOR_0": shade}, "indices": index, "material": 0}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1})
    blob = b"".join(chunks)
    head = {
        "asset": {"version": "2.0", "generator": "scripts/assets/build_coast.py"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [{"name": "coast", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.95}}],
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    size = 12 + 8 + len(text) + 8 + len(blob)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(
        struct.pack("<4sII", b"glTF", 2, size)
        + struct.pack("<I4s", len(text), b"JSON")
        + text
        + struct.pack("<I4s", len(blob), b"BIN\0")
        + blob
    )
    count = {name: len(tris) for name, (_, tris, _) in MESHES.items()}
    print(f"{path.name}: {count}, {size / 1e6:.2f} MB")


def houses(name, count):
    """Footprints of real houses as plain blocks; none near the place where the line ends."""
    layer = maps.Layer("buildings_a")
    blocks = []
    for i in np.flatnonzero(layer.inside(BOX)):
        box = shapely.Polygon(to_plane(layer.parts(i)[0])).minimum_rotated_rectangle
        if box.geom_type == "Polygon" and 45 < box.area < 4000:
            middle = np.array(box.centroid.coords[0])
            blocks.append((math.hypot(*(middle - SHORE)), box, middle))
    blocks = sorted((b for b in blocks if b[0] > 330), key=lambda b: b[0])[:count]
    xyz, colours, tris = [], [], []
    for far, box, middle in blocks:
        c = np.array(box.exterior.coords)[:4]
        if shapely.LinearRing(c).is_ccw is False:
            c = c[::-1]
        foot = float(sample(land, middle[None])[0])
        dice = np.random.default_rng(int(abs(middle).sum() * 10))
        top = foot + (3.4 * dice.integers(1, 4) + 0.8 if box.area < 900 else dice.uniform(6, 9))
        wall = finish(dice.choice(["tile-ivory", "tile-sand", "concrete", "plaster"])) * dice.uniform(0.96, 1.0)
        for k in range(4):
            a, b = c[k], c[(k + 1) % 4]
            at = len(xyz)
            for q, up in ((a, foot - 1.5), (b, foot - 1.5), (b, top), (a, top)):
                xyz.append((q, up))
                colours.append(wall * (0.86 if up < foot else 0.97))
            tris += [(at, at + 1, at + 2), (at, at + 2, at + 3)]
        at = len(xyz)
        roof = finish(dice.choice(["tile-grey", "concrete", "tile-clay"], p=[0.45, 0.4, 0.15]))
        for q in c:
            xyz.append((q, top))
            colours.append(roof)
        tris += [(at, at + 1, at + 2), (at, at + 2, at + 3)]
    p = np.array([q for q, _ in xyz])
    mesh(name, curved(p, np.array([u for _, u in xyz])), np.array(tris), np.array(colours))


def strip(name, lines, width, lift, tolerance):
    """A road laid over the ground."""
    xyz, tris = [], []
    for line in lines:
        line = line.simplify(tolerance)
        n = max(2, math.ceil(line.length / (tolerance * 14)) + 1)
        d = np.unique(np.r_[np.linspace(0, line.length, n), [line.project(shapely.Point(c)) for c in line.coords]])
        p = np.array([line.interpolate(x).coords[0] for x in d])
        if len(p) < 2 or line.length < 20:
            continue
        along = np.gradient(p, axis=0)
        along /= np.hypot(*along.T)[:, None] + 1e-9
        side = np.column_stack([-along[:, 1], along[:, 0]]) * width / 2
        at = len(xyz)
        for a, s in zip(p, side):
            xyz += [a + s, a - s]
        tris += [q for i in range(len(p) - 1) for k in [at + 2 * i] for q in ((k, k + 1, k + 2), (k + 1, k + 3, k + 2))]
    p = np.array(xyz)
    tris = f.orient(np.array(tris), p)
    grey = finish("asphalt") * 0.55 + finish("concrete") * 0.45
    mesh(name, curved(p, sample(land, p) + lift), tris, np.tile(grey, (len(p), 1)))


def roads(reach, kinds):
    layer = maps.Layer("roads")
    chosen = layer.inside(BOX) & np.isin(layer.column(maps.KIND), [k.encode() for k in kinds])
    ways = [shapely.LineString(to_plane(q)) for i in np.flatnonzero(chosen) for q in layer.parts(i)]
    area = shapely.Point(*SHORE).buffer(reach)
    merged = shapely.line_merge(shapely.MultiLineString(ways)).intersection(area)
    # Nothing leads to the place where the line ends.
    return [g for g in shapely.get_parts(merged) if g.distance(shapely.Point(*SHORE)) > 60]


def surf(name, step, reach):
    """A strip along the waterline; its colour says where a point is: red from sea to land."""
    import contourpy

    lines = contourpy.contour_generator(axis, axis[::-1], shore).lines(0.0)
    xyz, colours, tris = [], [], []
    for line in lines:
        s = shapely.LineString(line)
        s = s.intersection(shapely.Point(*SHORE).buffer(reach))
        for g in shapely.get_parts(s):
            if g.geom_type != "LineString" or g.length < 300:
                continue
            d = np.arange(0, g.length, step)
            p = np.array([g.interpolate(x).coords[0] for x in d])
            for k in (0, 1):
                p[:, k] = gaussian_filter(p[:, k], 30 / step, mode="nearest")
            along = np.gradient(p, axis=0)
            along /= np.hypot(*along.T)[:, None]
            out = np.column_stack([-along[:, 1], along[:, 0]])
            if sample(shore, p + out * 30).mean() > sample(shore, p - out * 30).mean():
                out = -out
            for across, r in ((-14, 1.0), (10, 0.75), (60, 0.4), (190, 0.0)):
                xyz.append(p + out * across)
                colours.append(np.column_stack([np.full(len(p), r), (d / 400) % 1, np.zeros(len(p))]))
            n, at = len(p), sum(len(x) for x in xyz[:-4])
            for row in range(3):
                i = at + row * n + np.arange(n - 1)
                tris += [np.column_stack([i, i + n, i + 1]), np.column_stack([i + 1, i + n, i + n + 1])]
    p = np.vstack(xyz)
    mesh(name, curved(p, np.full(len(p), 0.25)), f.orient(np.vstack(tris), p), np.vstack(colours))


def turtle():
    """The island offshore, the landmark of this coast."""
    east, north = np.meshgrid(np.arange(9_800, 13_800, 150.0), np.arange(-3_600, 200, 150.0))
    p = np.column_stack([east.ravel(), north.ravel()])
    up = raw(*p.T)
    tris = f.orient(Delaunay(p).simplices, p)
    tris = tris[up[tris].max(1) > 1]
    used, tris = np.unique(tris, return_inverse=True)
    p, up = p[used], up[used]
    green = np.tile(finish("leaf") * 0.6 + 0.38, (len(p), 1))
    mesh("turtle", curved(p, np.where(up < 0.5, -8, up)), tris.reshape(-1, 3), green)


def tree():
    """The crown of one tree, a metre wide: a ball that is not quite one."""
    g = (1 + 5**0.5) / 2
    v = np.array([(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)])  # fmt: skip
    v = v / np.linalg.norm(v, axis=1)[:, None]
    faces = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])  # fmt: skip
    size = np.random.default_rng(3).uniform(0.84, 1.12, 12)[:, None]
    xyz = v * size * (0.55, 0.62, 0.55) + (0, 0.34, 0)  # the lower third is in the ground
    mesh("tree", xyz, faces, np.clip(0.66 + 0.42 * xyz[:, 1:2], 0, 1.0) * np.ones((1, 3)))


def forest(count):
    """Where trees stand: x, y, z and how tall each is, nearest first, so that fewer can be drawn."""
    p = SHORE + random.uniform(-1500, 1500, (160_000, 2))
    far = np.hypot(*(p - SHORE).T)
    chance = sample(woods, p) * np.exp(-((far / 900) ** 2)) * 1.6
    p = p[(sample(shore, p) > 72) & (random.uniform(0, 1, len(p)) < chance) & (far > 60)]
    out = []
    grid = {}
    for q in p:
        key = tuple((q // 7).astype(int))
        if any((key[0] + i, key[1] + j) in grid for i in (-1, 0, 1) for j in (-1, 0, 1)):
            continue
        grid[key] = True
        out.append(q)
        if len(out) == count:
            break
    p = np.array(out)
    p = p[np.argsort(np.hypot(*(p - SHORE).T))]
    tall = random.uniform(5.5, 10.5, len(p))
    xyz = curved(p, sample(land, p) - 0.4)
    return np.column_stack([xyz, tall])


def last_miles():
    """The end of the line from the city, laid over this ground: x, y, z and metres to its end."""
    stored = json.loads((f.ROOT / "src/lib/data/travel-routes.json").read_text())
    steps = np.array(stored["island"]["links"]["coast"]).reshape(-1, 2).cumsum(0) * stored["island"]["grid"]
    lat0, lon0 = stored["origin"]
    ll = np.column_stack([lon0 + steps[:, 0] / (maps.M * math.cos(math.radians(lat0))), lat0 + steps[:, 1] / maps.M])
    line = shapely.LineString(np.vstack([to_plane(ll)[:-1], SHORE]))
    left = np.r_[np.arange(0, 600, 12), np.arange(600, 2000, 40), np.arange(2000, 9000, 100)]
    p = np.array([line.interpolate(line.length - d).coords[0] for d in left])
    inside = (np.abs(p) < REACH - 300).all(1)
    p, left = p[inside][::-1], left[inside][::-1]
    up = gaussian_filter(sample(land, p), 1.2) + 1.2
    return np.column_stack([curved(p, np.maximum(up, sample(land, p) + 0.8)), left])


def main():
    print(f"the place: {SHORE.round()} m, {sample(shore, SHORE[None])[0]:.0f} m inland, {sample(land, SHORE[None])[0]:.1f} m high")
    for end, (a, b, c, d) in {"": (15, 34, 96, 220), "-mid": (26, 62, 150, 330), "-low": (44, 110, 270, 560)}.items():
        terrain(f"beach{end}", [(a, 0, 420), (b, 420, NEAR + 120)])
        terrain(f"land{end}", [(b * 1.3, NEAR - 60, 2000), (c, 2000, 4200), (d, 4200, 12_000)], hole=NEAR - 40)
    houses("houses", 400)
    houses("houses-mid", 160)
    houses("houses-low", 50)
    main = ("motorway", "trunk", "primary", "secondary")
    strip("road", roads(5200, (*main, "tertiary")), 13, 0.6, 5)
    strip("road-mid", roads(3600, main), 14, 0.9, 12)
    strip("road-low", roads(2400, main), 16, 1.4, 20)
    surf("surf", 34, 4200)
    surf("surf-mid", 56, 3000)
    surf("surf-low", 80, 1900)
    turtle()
    tree()
    write(f.WORK / "coast.glb")
    trees = forest(1000)
    path = f.ROOT / "src/lib/data/travel-coast.json"
    data = {
        "note": "By scripts/assets/build_coast.py. Metres east, up and south of the origin. The shore is a beach "
        "of Toucheng with the precision of the town, not the place of a landing station.",
        "origin": list(ORIGIN),
        "shore": curved(SHORE[None], sample(land, SHORE[None]))[0].round(1).tolist(),
        "line": last_miles().round(1).ravel().tolist(),
        "trees": np.round(trees * [1, 10, 1, 10]).astype(int).ravel().tolist(),
    }
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"{path.name}: {len(trees)} trees, {path.stat().st_size / 1024:.0f} kB")


if __name__ == "__main__":
    main()
