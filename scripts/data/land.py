"""The world's coastline from OpenStreetMap's simplified land polygons, rasterised on demand.

Download (24 MB, ODbL 1.0, © OpenStreetMap contributors), unpack into data/raw/cache/osm-land:
https://osmdata.openstreetmap.de/download/simplified-land-polygons-complete-3857.zip
"""

import functools
import pathlib

import numpy as np
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache"
WEB = 20037508.342789244


@functools.lru_cache(1)
def rings():
    """Every polygon ring as (longitudes and latitudes, is_hole), with bounding boxes."""
    import shapefile

    path = next((CACHE / "osm-land").rglob("*.shp"))
    out, boxes = [], []
    for shape in shapefile.Reader(str(path)).iterShapes():
        xy = np.asarray(shape.points, float)
        lon = xy[:, 0] / WEB * 180
        lat = np.degrees(np.arctan(np.sinh(xy[:, 1] / WEB * np.pi)))
        ll = np.stack([lon, lat], 1)
        for a, b in zip(shape.parts, [*shape.parts[1:], len(ll)]):
            r = ll[a:b]
            # Outer rings run clockwise in shapefiles.
            area = np.sum(r[:-1, 0] * r[1:, 1] - r[1:, 0] * r[:-1, 1])
            out.append((r, area > 0))
            boxes.append([*r.min(0), *r.max(0)])
    return out, np.array(boxes)


def clip(ring, axis, limit, below):
    """The part of a ring on one side of a line. Continents are long; a small map needs little of them."""
    v = ring[:, axis]
    inside = v <= limit if below else v >= limit
    if inside.all():
        return ring
    after = np.roll(ring, -1, 0)
    crosses = inside != np.roll(inside, -1)
    step = after[:, axis] - v
    t = np.where(crosses, (limit - v) / np.where(step == 0, 1, step), 0)
    both = np.stack([ring, ring + (after - ring) * t[:, None]], 1).reshape(-1, 2)
    return both[np.stack([inside, crosses], 1).ravel()]


def mask(box, width, height):
    """True where a cell's centre is land. `box` is west, south, east, north in degrees."""
    west, south, east, north = box
    im = Image.new("L", (width, height), 0)
    d = ImageDraw.Draw(im)
    all_rings, b = rings()
    pad_x, pad_y = (east - west) / 10, (north - south) / 10
    for turn in (-360, 0, 360):
        hit = (b[:, 0] + turn < east) & (b[:, 2] + turn > west) & (b[:, 1] < north) & (b[:, 3] > south)
        for hole in (False, True):
            for i in np.flatnonzero(hit):
                r, is_hole = all_rings[i]
                if is_hole != hole:
                    continue
                # Cut off well outside the picture, so that nothing inside it changes.
                for axis, limit, below in ((0, east - turn + pad_x, True), (0, west - turn - pad_x, False), (1, north + pad_y, True), (1, south - pad_y, False)):
                    r = clip(r, axis, limit, below)
                if len(r) < 3:
                    continue
                x = (r[:, 0] + turn - west) / (east - west) * width - 0.5
                y = (north - r[:, 1]) / (north - south) * height - 0.5
                d.polygon(list(zip(x.tolist(), y.tolist())), fill=0 if hole else 255)
    return np.asarray(im) > 127
