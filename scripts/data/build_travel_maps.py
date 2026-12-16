"""Builds the maps of "How data travels": Taiwan, greater Taipei, and lines along their roads.

Input, downloaded once into .work/part-04/maps (not committed):
  OpenStreetMap as cut out by Geofabrik, state of 2026-12-09: roads, water, buildings, land use,
  places (ODbL 1.0, © OpenStreetMap contributors), and the project's OSM land polygons;
  elevation from the AWS Terrain Tiles that the relief of the globe is made of.

Output in static/assets/maps, loaded with Part 04 only:
  taiwan-relief.webp, taiwan-coast.webp, taiwan-height.webp   the three layers of build_geo.py,
      finer, for the island alone
  taiwan-built.webp   built-up area (a soft mask: 0.5 on its edge)
  taipei-water.webp   rivers and lakes of greater Taipei (signed distance, 0.5 on the bank)
  taipei-built.webp   built-up area of greater Taipei
  lines.bin           rivers and roads as polylines in three levels of detail
and src/lib/data/travel-routes.json: the illustrative networks, laid along main roads.

Run:  .venv/bin/python -I scripts/data/build_travel_maps.py [download|rasters|lines|routes …]
"""

import json
import math
import pathlib
import subprocess
import sys
import urllib.request

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom as resample

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import build_geo as geo  # noqa: E402
import land  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-04/maps"
OUT = ROOT / "static/assets/maps"
DATA = ROOT / "src/lib/data"

OSM = "https://download.geofabrik.de/asia/taiwan/taiwan-261209-free.shp.zip"
TILES = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium"
AGENT = {"User-Agent": "internet-research/1.0"}

# west, south, east, north in degrees; src/lib/engine/actors/webmap.ts has the same boxes.
TAIWAN = (119.2, 21.7, 122.3, 25.5)
TAIPEI = (121.2, 24.86, 121.8, 25.24)
QUARTER = (25.0405, 121.5455)
M = 111_194.93
# What kind of thing a shape is, in the tables of the extract.
KIND = "fclass"


class Layer:
    """A shapefile, read in bulk: half a million shapes in a second or two."""

    def __init__(self, name):
        path = WORK / f"osm-taiwan/gis_osm_{name}_free_1.shp"
        self.raw = np.fromfile(path, np.uint8)
        index = np.fromfile(path.with_suffix(".shx"), ">i4", offset=100).reshape(-1, 2)
        self.at = index[:, 0].astype(np.int64) * 2 + 8
        table = path.with_suffix(".dbf")
        with open(table, "rb") as f:
            head = f.read(32 * 64)
        rows, start, width = (int.from_bytes(head[a:b], "little") for a, b in ((4, 8), (8, 10), (10, 12)))
        self.fields, offset, i = {}, 1, 32
        while head[i] != 13:
            self.fields[head[i : i + 11].split(b"\0")[0].decode()] = (offset, head[i + 16])
            offset += head[i + 16]
            i += 32
        self.table = np.memmap(table, np.uint8, "r", start, (rows, width))
        point = self.raw[self.at[0]] == 1
        numbers = [self._doubles(4 + 8 * k) for k in range(2 if point else 4)]
        self.box = np.stack(numbers * (2 if point else 1), 1)

    def _doubles(self, offset):
        return np.stack([self.raw[self.at + offset + j] for j in range(8)], 1).copy().view("<f8").ravel()

    def column(self, name):
        offset, size = self.fields[name]
        return np.char.strip(np.ascontiguousarray(self.table[:, offset : offset + size]).view(f"S{size}").ravel())

    def inside(self, box, margin=0.0):
        west, south, east, north = box
        b = self.box
        return (b[:, 0] < east + margin) & (b[:, 2] > west - margin) & (b[:, 1] < north + margin) & (b[:, 3] > south - margin)

    def parts(self, i):
        o = self.at[i]
        parts, points = np.frombuffer(self.raw[o + 36 : o + 44].tobytes(), "<i4")
        first = np.frombuffer(self.raw[o + 44 : o + 44 + 4 * parts].tobytes(), "<i4")
        xy = np.frombuffer(self.raw[o + 44 + 4 * parts : o + 44 + 4 * parts + 16 * points].tobytes(), "<f8").reshape(-1, 2)
        return [xy[a:b] for a, b in zip(first, [*first[1:], points])]


def download():
    folder = WORK / "osm-taiwan"
    folder.mkdir(parents=True, exist_ok=True)
    archive = folder / OSM.rsplit("/", 1)[1]
    if not archive.exists():
        subprocess.run(["curl", "-sSL", "-A", AGENT["User-Agent"], "-o", archive, OSM], check=True)
    if not list(folder.glob("*.shp")):
        subprocess.run(["unzip", "-n", "-q", archive.name], cwd=folder, check=True)
    n = 2**10
    west, south, east, north = TAIWAN
    x = [int((lon + 180) / 360 * n) for lon in (west - 0.1, east + 0.1)]
    y = [int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n) for lat in (north + 0.1, south - 0.1)]
    for tx in range(x[0], x[1] + 1):
        for ty in range(y[0], y[1] + 1):
            path = WORK / f"terrarium/10/{tx}/{ty}.png"
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(urllib.request.urlopen(urllib.request.Request(f"{TILES}/10/{tx}/{ty}.png", headers=AGENT), timeout=60).read())


# ── Rasters ─────────────────────────────────────────────────────────────────


def save(name, field, quality):
    path = OUT / f"{name}.webp"
    Image.fromarray(np.uint8(np.clip(np.round(field * 255), 0, 255))).save(path, quality=quality, method=6)
    print(f"  {path.name} {field.shape[::-1]} {path.stat().st_size / 1024:.0f} kB")


def painter(box, width, height):
    west, south, east, north = box
    im = Image.new("L", (width, height), 0)
    return im, ImageDraw.Draw(im), lambda q: list(
        zip(((q[:, 0] - west) / (east - west) * width - 0.5).tolist(), ((north - q[:, 1]) / (north - south) * height - 0.5).tolist())
    )


def along(layer, chosen, step):
    """Points every `step` metres along some lines, to measure how much street there is."""
    out = []
    for i in np.flatnonzero(chosen):
        for q in layer.parts(i):
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(metres(q), axis=0).T))]
            n = max(1, round(d[-1] / step))
            s = (np.arange(n) + 0.5) * d[-1] / n
            out.append(np.column_stack([np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1])]))
    return np.vstack(out)


def built(box, width, height, size, layers):
    """Where streets and houses stand close together, as a mask that is 0.5 on the edge."""
    west, south, east, north = box
    roads, land_use, buildings = layers
    chosen = roads.inside(box) & np.isin(roads.column(KIND), (b"residential", b"living_street", b"pedestrian"))
    step = 20
    p = along(roads, chosen, step)
    streets = np.histogram2d(p[:, 1], p[:, 0], (height, width), ((south, north), (west, east)))[0][::-1]
    streets = gaussian_filter(streets.astype(np.float32) * step / size**2, 190 / size)  # metres of street per m²
    im, d, at = painter(box, width, height)
    use = land_use.column(KIND)
    for i in np.flatnonzero(land_use.inside(box) & np.isin(use, (b"residential", b"commercial", b"retail", b"industrial"))):
        d.polygon(at(land_use.parts(i)[0]), fill=255)
    zones = gaussian_filter(np.asarray(im, np.float32) / 255, 90 / size)
    centres = (buildings.box[:, :2] + buildings.box[:, 2:]) / 2
    areas = (buildings.box[:, 2] - buildings.box[:, 0]) * (buildings.box[:, 3] - buildings.box[:, 1]) * M * M * 0.91
    houses = np.histogram2d(centres[:, 1], centres[:, 0], (height, width), ((south, north), (west, east)), weights=np.minimum(areas, 4000))[0][::-1]
    houses = gaussian_filter(houses.astype(np.float32) / size**2, 130 / size)
    density = np.maximum.reduce([streets / 0.0085, zones / 0.62, houses / 0.2])
    return np.clip(gaussian_filter(np.clip(0.5 + (density - 1) * 1.1, 0, 1), 50 / size), 0, 1)


def rasters():
    OUT.mkdir(parents=True, exist_ok=True)
    west, south, east, north = TAIWAN
    height = 2048
    width = round(height * (east - west) / (north - south) / 8) * 8
    print("Taiwan", width, height)
    geo.CACHE = WORK
    h = geo.mosaic(10, TAIWAN, width, height)
    mx = M * (east - west) / width * math.cos(math.radians((south + north) / 2))
    my = M * (north - south) / height
    big = land.mask(TAIWAN, width * 2, height * 2)
    mask = np.asarray(Image.fromarray(np.uint8(big) * 255).resize((width, height), Image.BOX)) > 127
    relief = np.where(
        mask,
        geo.shade(np.maximum(h, 0), mx, my, 2.4, ((0.6, 0.8), (3.0, 0.5))),
        0.8 * geo.shade(np.minimum(gaussian_filter(h, 3), 0), mx, my, 2.0, ((6.0, 0.6), (14.0, 0.6))),
    )
    save("taiwan-relief", 0.5 + 0.5 * np.tanh(relief * 1.25), 58)
    # Wide enough that the coarser coastline of the globe is covered everywhere.
    save("taiwan-coast", geo.box_mean(geo.coast_distance(big, 56, False), 2), 76)
    deep = geo.encode_height(np.where(mask, np.maximum(h, 1), np.minimum(gaussian_filter(h, 8), 0)))
    save("taiwan-height", geo.box_mean(deep, 4), 80)

    layers = Layer("roads"), Layer("landuse_a"), Layer("buildings_a")
    save("taiwan-built", geo.box_mean(built(TAIWAN, width, height, my, layers), 2), 55)

    west, south, east, north = TAIPEI
    width = 2048
    height = round(width * (north - south) / ((east - west) * math.cos(math.radians(25.05))) / 8) * 8
    size = M * (north - south) / height
    print("Taipei", width, height, f"{size:.1f} m per pixel")
    save("taipei-built", geo.box_mean(built(TAIPEI, width, height, size, layers), 2), 62)

    # Water: rivers, lakes and reservoirs, and everything that is not land.
    water = Layer("water_a")
    kind = water.column(KIND)
    im, d, at = painter(TAIPEI, width * 2, height * 2)
    inner = []
    for i in np.flatnonzero(water.inside(TAIPEI) & np.isin(kind, (b"water", b"river", b"riverbank", b"reservoir"))):
        rings = water.parts(i)
        if shapely.Polygon(metres(rings[0])).area < (9_000 if kind[i] != b"water" else 45_000):
            continue
        d.polygon(at(rings[0]), fill=255)
        for ring in rings[1:]:
            hole = np.sum(ring[:-1, 0] * ring[1:, 1] - ring[1:, 0] * ring[:-1, 1]) > 0
            inner.append(ring) if hole else d.polygon(at(ring), fill=255)
    for ring in inner:
        d.polygon(at(ring), fill=0)
    wet = (np.asarray(im) > 127) | ~land.mask(TAIPEI, width * 2, height * 2)
    wet = gaussian_filter(wet.astype(np.float32), 1.0) > 0.5
    save("taipei-water", geo.box_mean(geo.coast_distance(wet, 24, False), 2), 72)


# ── Lines ───────────────────────────────────────────────────────────────────


def varint(values):
    """Whole numbers, small ones in one byte: zigzag, then seven bits at a time."""
    out = bytearray()
    for v in values:
        v = int(v)
        v = v * 2 if v >= 0 else -v * 2 - 1
        while v > 127:
            out.append(v & 127 | 128)
            v >>= 7
        out.append(v)
    return bytes(out)


def metres(xy):
    """Degrees to metres on a plane at the latitude of the neighbourhood; only for measuring."""
    return np.column_stack([(xy[:, 0] - QUARTER[1]) * M * math.cos(math.radians(QUARTER[0])), (xy[:, 1] - QUARTER[0]) * M])


def degrees(p):
    return np.column_stack([p[:, 0] / (M * math.cos(math.radians(QUARTER[0]))) + QUARTER[1], p[:, 1] / M + QUARTER[0]])


def area_of(box):
    west, south, east, north = box
    return shapely.box(*metres(np.array([[west, south], [east, north]])).ravel())


def chains(layer, kinds, box, shortest, tolerance, radius=None, without=None):
    """Ways of some kinds joined into long lines, cut to a box or a circle, and simplified."""
    chosen = np.isin(layer.column(KIND), [k.encode() for k in kinds]) & layer.inside(box)
    if kinds == ["service"]:
        chosen &= layer.column("name") != b""
    area = area_of(box) if radius is None else shapely.Point(0, 0).buffer(radius, quad_segs=32)
    if without:
        area = area.difference(area_of(without))
    ways = [shapely.LineString(metres(q)) for i in np.flatnonzero(chosen) for q in layer.parts(i) if len(q) > 1]
    merged = shapely.line_merge(shapely.MultiLineString(ways))
    pieces = [p for g in getattr(merged, "geoms", [merged]) for p in shapely.get_parts(g.intersection(area))]
    return [
        shapely.get_coordinates(g.simplify(tolerance))
        for g in pieces
        if g.geom_type == "LineString" and g.length >= shortest
    ]


def lines():
    """One file: a JSON header, then every class as deltas in units of the grid of its level.

    The longest lines of a class come first, and within the small streets those nearest to the
    neighbourhood, so that a smaller device can stop early.
    """
    roads, rivers = Layer("roads"), Layer("waterways")
    near = (QUARTER[1] - 0.13, QUARTER[0] - 0.12, QUARTER[1] + 0.13, QUARTER[0] + 0.12)
    # name, grid in metres, box, classes: name, layer, kinds, shortest, tolerance, radius
    levels = [
        (
            "island",
            60,
            TAIWAN,
            [
                ("river", rivers, ["river"], 9000, 130, None),
                ("motorway", roads, ["motorway"], 3000, 120, None),
                ("main", roads, ["trunk", "primary"], 3000, 120, None),
            ],
        ),
        (
            "city",
            4,
            TAIPEI,
            [
                ("motorway", roads, ["motorway"], 400, 12, None),
                ("main", roads, ["trunk", "primary"], 300, 12, None),
                ("second", roads, ["secondary"], 250, 12, None),
            ],
        ),
        (
            "streets",
            2,
            near,
            [
                ("third", roads, ["tertiary"], 80, 5, 11_000),
                ("small", roads, ["residential", "unclassified", "living_street"], 60, 4, 6_000),
                # Named lanes and alleys; driveways and car parks have no name.
                ("lane", roads, ["service"], 40, 4, 3_600),
            ],
        ),
    ]
    header, blobs = {"origin": [QUARTER[1], QUARTER[0]], "levels": []}, []
    for name, grid, box, classes in levels:
        entry = {"name": name, "grid": grid, "classes": []}
        for label, layer, kinds, shortest, tolerance, radius in classes:
            found = chains(layer, kinds, box, shortest, tolerance, radius, TAIPEI if name == "island" else None)
            if radius:
                found.sort(key=lambda p: np.hypot(*p.T).min())
            else:
                found.sort(key=lambda p: -np.hypot(*np.diff(p, axis=0).T).sum())
            counts, steps, last = [], [], np.zeros(2, int)
            for p in found:
                q = np.round(p / grid).astype(int)
                q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, 1)]]
                if len(q) < 2:
                    continue
                counts.append(len(q))
                steps.append(np.diff(np.vstack([last, q]), axis=0).ravel())
                last = q[-1]
            a, b = varint(counts), varint(np.concatenate(steps))
            entry["classes"].append({"name": label, "lines": len(counts), "points": sum(counts), "bytes": [len(a), len(b)]})
            blobs += [a, b]
            print(f"  {name}/{label}: {len(counts)} lines, {sum(counts)} points, {(len(a) + len(b)) / 1024:.0f} kB")
        header["levels"].append(entry)
    head = json.dumps(header, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    path = OUT / "lines.bin"
    path.write_bytes(len(head).to_bytes(4, "little") + head + b"".join(blobs))
    print(f"  {path.name} {path.stat().st_size / 1024:.0f} kB")


# ── Lines of the illustrative networks, laid along main roads ───────────────

# Districts of greater Taipei that the metropolitan network reaches. The choice and the links are
# ours; no operator's network is meant. Their places are read from the extract of OpenStreetMap.
DISTRICTS = {
    "xinyi": ("信義區", "Xinyi"), "daan": ("大安區", "Da’an"), "songshan": ("松山區", "Songshan"),
    "zhongshan": ("中山區", "Zhongshan"), "zhongzheng": ("中正區", "Zhongzheng"), "datong": ("大同區", "Datong"),
    "wanhua": ("萬華區", "Wanhua"), "wenshan": ("文山區", "Wenshan"), "nangang": ("南港區", "Nangang"),
    "neihu": ("內湖區", "Neihu"), "shilin": ("士林區", "Shilin"), "beitou": ("北投區", "Beitou"),
    "banqiao": ("板橋區", "Banqiao"), "sanchong": ("三重區", "Sanchong"), "zhonghe": ("中和區", "Zhonghe"),
    "yonghe": ("永和區", "Yonghe"), "xinzhuang": ("新莊區", "Xinzhuang"), "xindian": ("新店區", "Xindian"),
    "tucheng": ("土城區", "Tucheng"), "luzhou": ("蘆洲區", "Luzhou"), "shulin": ("樹林區", "Shulin"),
    "xizhi": ("汐止區", "Xizhi"), "tamsui": ("淡水區", "Tamsui"), "wugu": ("五股區", "Wugu"),
    "taishan": ("泰山區", "Taishan"), "linkou": ("林口區", "Linkou"), "yingge": ("鶯歌區", "Yingge"),
    "sanxia": ("三峽區", "Sanxia"), "shenkeng": ("深坑區", "Shenkeng"), "guishan": ("龜山區", "Guishan"),
}
# The invented network of the visitor. Its access point is the exchange of the neighbourhood,
# where the cable leaves towards the west; its middle is put in a district across the city.
EXCHANGE = (-420.0, -5.4)
CORE = "neihu"
# A few links more than the shortest tree, because such networks are not trees only.
RINGS = [("banqiao", "xinzhuang"), ("neihu", "shilin"), ("xindian", "wenshan"), ("luzhou", "datong"), ("zhonghe", "tucheng")]
# Where the land ends: a beach of Toucheng, Yilan, where the story goes on into the sea. It has
# the precision of the town and is not the place of a landing station.
COAST = (24.853, 121.8311)
TOPOLOGY = ROOT / "research/network-interconnection/topology.json"


def districts():
    """Where the map writes the name of each district: latitude and longitude."""
    layer = Layer("places")
    names = layer.column("name")
    # Keelung, east of 121.7, has districts of the same names.
    here = layer.inside((121.2, 24.86, 121.7, 25.24)) & np.isin(layer.column(KIND), (b"suburb", b"town"))
    out = {}
    for key, (name, _) in DISTRICTS.items():
        found = np.flatnonzero(here & (names == name.encode()))
        if len(found) != 1:
            raise ValueError(f"{name}: {len(found)} places")
        out[key] = layer.box[found[0], 1::-1].tolist()
    return out


def road_graph():
    """Main roads of the island, and of greater Taipei the smaller ones too, as one network."""
    import networkx as nx

    roads = Layer("roads")
    kind = roads.column(KIND)
    near = roads.inside(TAIPEI)
    cost = {"motorway": 0.8, "trunk": 0.85, "primary": 1.0, "secondary": 1.15, "tertiary": 1.6}
    cost |= {f"{k}_link": v * 1.1 for k, v in cost.items()}
    graph, at = nx.Graph(), {}
    for k, factor in cost.items():
        chosen = kind == k.encode()
        for i in np.flatnonzero(chosen & near if "tertiary" in k else chosen):
            for q in roads.parts(i):
                p = metres(q)
                keys = [tuple(v) for v in np.round(q, 7).tolist()]
                lengths = np.hypot(*np.diff(p, axis=0).T) * factor
                at.update(zip(keys, p))
                graph.add_weighted_edges_from(zip(keys, keys[1:], lengths.tolist()))
    return graph.subgraph(max(nx.connected_components(graph), key=len)).copy(), at


def general(points, spread):
    """The lie of a way instead of the way itself: averaged over `spread` metres, ends kept."""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
    n = max(8, round(d[-1] / 400))
    s = np.linspace(0, d[-1], n)
    p = np.column_stack([np.interp(s, d, points[:, k]) for k in (0, 1)])
    sigma = min(spread, d[-1] / 6) / (d[-1] / (n - 1))
    # Mirrored through its ends, a line keeps them when it is smoothed.
    pad = min(n - 1, int(sigma * 3) + 1)
    p = np.vstack([2 * p[0] - p[pad:0:-1], p, 2 * p[-1] - p[-2 : -pad - 2 : -1]])
    return np.column_stack([gaussian_filter(p[:, k], sigma) for k in (0, 1)])[pad : pad + n]


def routes():
    import networkx as nx
    from scipy.spatial import cKDTree

    topology = json.loads(TOPOLOGY.read_text())
    places = districts()
    ll = {k: metres(np.array([[v[1], v[0]]]))[0] for k, v in places.items()}
    city = {n["id"]: metres(np.array([[n["lon"], n["lat"]]]))[0] for n in topology["nodes"]}

    graph, at = road_graph()
    nodes = list(graph)
    tree = cKDTree(np.array([at[n] for n in nodes]))

    def nearest(p):
        return nodes[tree.query(p)[1]]

    def way(a, b):
        return np.array([at[n] for n in nx.shortest_path(graph, a, b, weight="weight")])

    # Greater Taipei: the shortest tree that reaches every district from the exchange.
    stops = {"exchange": nearest(EXCHANGE), **{k: nearest(p) for k, p in ll.items()}}
    full = nx.Graph()
    for a, start in stops.items():
        far = nx.single_source_dijkstra_path_length(graph, start, cutoff=45_000, weight="weight")
        full.add_weighted_edges_from((a, b, far[end]) for b, end in stops.items() if a < b and end in far)
    least = nx.minimum_spanning_tree(full)
    order = list(nx.bfs_edges(least, "exchange"))
    below = {}
    for a, b in reversed(order):
        below[b] = 1 + sum(below[c] for d, c in order if d == b)
    metro, reach = [], {"exchange": 0.0}
    for a, b in order + [e for e in RINGS if not least.has_edge(*e)]:
        if reach[a] > reach.get(b, math.inf):
            a, b = b, a
        p = way(stops[a], stops[b])
        if a == "exchange":
            p = np.vstack([EXCHANGE, p])
        line = shapely.LineString(p).simplify(15)
        reach.setdefault(b, reach[a] + line.length)
        load = below[b] if (a, b) in order else 0
        metro.append({"from": a, "to": b, "load": load, "start": round(reach[a]), "points": encode(line, 5)})

    # Between cities: the general lie of the land, not the course of any road or railway.
    core = ll[CORE]
    ends = {n["id"]: core if n["id"] == "a-tpe-core" else city[n["id"]] for n in topology["nodes"]}
    island = {}
    for link in topology["links"]:
        a, b = link["from"], link["to"]
        if link["relation"] != "internal" or not a.startswith("a-") or "access" in a:
            continue
        p = np.vstack([ends[a], way(nearest(ends[a]), nearest(ends[b])), ends[b]])
        island[link["id"]] = encode(shapely.LineString(general(p, 5000)).simplify(90), 20)
    shore = metres(np.array([[COAST[1], COAST[0]]]))[0]
    p = np.vstack([core, way(nearest(core), nearest(shore)), shore])
    island["coast"] = encode(shapely.LineString(general(p, 4000)).simplify(60), 20)

    # A coarse outline of the main island, for checking that nothing crosses the open sea.
    rings, boxes = land.rings()
    main = max(
        (r for (r, hole), b in zip(rings, boxes) if not hole and b[0] > 119.9 and b[2] < 122.2 and b[1] > 21.8 and b[3] < 25.4),
        key=len,
    )
    outline = shapely.Polygon(metres(main)).simplify(900).exterior

    data = {
        "note": "Illustrative lines, built by scripts/data/build_travel_maps.py; those of greater Taipei follow "
        "main roads of OpenStreetMap (ODbL). Points are metres east and north of the origin on a plane at its "
        "latitude, written as steps in units of the grid.",
        "origin": list(QUARTER),
        "core": CORE,
        "coast": list(COAST),
        "districts": {k: [DISTRICTS[k][1], round(v[0], 4), round(v[1], 4)] for k, v in places.items()},
        "metro": {"grid": 5, "links": metro},
        "island": {"grid": 20, "links": island},
        "outline": {"grid": 100, "points": encode(outline, 100)},
    }
    keep = {
        "note": "From research/network-interconnection/topology.json, by scripts/data/build_travel_maps.py. "
        "Invented for illustration: no real provider, site, route or agreement. Only the cities are real.",
        "networks": [{k: n[k] for k in ("id", "label", "colour")} for n in topology["networks"]],
        "exchange": topology["exchange"],
        "nodes": [{k: n[k] for k in ("id", "kind", "network", "city", "lat", "lon", "drawingOffsetKm")} for n in topology["nodes"]],
        "links": [{k: n[k] for k in ("id", "from", "to", "relation")} for n in topology["links"]],
        "paths": [{k: v for k, v in p.items() if k in ("id", "nodes", "alternatives")} for p in topology["paths"]],
    }
    for name, value in (("travel-routes", data), ("travel-topology", keep)):
        path = DATA / f"{name}.json"
        path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n")
        print(f"  {path.name} {path.stat().st_size / 1024:.0f} kB")
    print(f"  {len(metro)} links in greater Taipei, {len(island)} between cities")


def encode(line, grid):
    q = np.round(shapely.get_coordinates(line) / grid).astype(int)
    q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, 1)]]
    return np.diff(np.vstack([[0, 0], q]), axis=0).ravel().tolist()


if __name__ == "__main__":
    jobs = sys.argv[1:] or ["download", "rasters", "lines", "routes"]
    for job in jobs:
        globals()[job]()
