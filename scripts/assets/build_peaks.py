"""The land around the model of the mountains, from above: real heights, coloured by the rules of the model.

The model `mountain` ends 46 km from the cabin. A camera that comes down from space, or goes up again, sees
far more. These two pictures hold what lies around and below the model, so that it can go over into them
without a rim: 850 km in every direction, with the coast of the Pacific in the west.

  peaks.webp         colour of the land with the light of the sun of the story on it, relative to level ground
  peaks-height.webp  height above the sea, 0 to 4,000 m

Both are drawn around the cabin and reach further the further they are from it: at the cabin a pixel of the
first is 100 m wide, 50 km away 260 m, at the edge 2.8 km. `place_of` says where a pixel lies; the shader in
src/lib/engine/actors/remote-land.ts uses the same rule.

Real: heights (Terrain Tiles within about 90 km, ETOPO 2022 beyond), large lakes and the coast. By rule, as in
the model: woods, meadows, rock and snow follow height and slope. Nobody surveyed them here.

Input: what build_mountain.py reads, and data/raw/cache/etopo2022_60s_surface.tif and ne_50m_lakes.geojson,
which scripts/data/fetch_terrain.py downloads.
Run:   .venv/bin/python scripts/assets/build_peaks.py
"""

import functools
import json
import math

import build_mountain as land
import numpy as np
from build_mountain import KX, KZ, LAT, LON, SEA, Field, mix, smooth
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates

Image.MAX_IMAGE_PIXELS = None
ROOT = land.f.ROOT
RAW = ROOT / "data/raw/cache"
OUT = ROOT / "static/assets/textures"
R = land.R

#: Metres from the cabin to the edge, and the distance at which a pixel is twice as wide as at the cabin.
EDGE, EVEN = 850_000.0, 30_000.0
COLOURS, HEIGHTS, TALLEST = 2048, 512, 4000.0
#: Width of a cell, and half of the width of the square, for each of the plans from which pixels are taken.
PLANS = [(90 * 2**i, 54_000 * 2**i) for i in range(5)]
#: Up to the first distance places are counted as in the model, beyond the second as on the globe.
AS_MODEL = (48_000.0, 140_000.0)
SEA_TONE = (42, 59, 70)


def place_of(size):
    """Metres east and south of the cabin, and the width of a pixel there, for a picture of this size."""
    s = (np.arange(size) + 0.5) / size * 2 - 1
    u, v = np.meshgrid(s, s)
    out = np.hypot(u, v)
    k = math.log(1 + EDGE / EVEN)
    far = EVEN * np.expm1(np.minimum(out, 1.0) * k)
    stretch = far / np.maximum(out, 1e-9)
    return u * stretch, v * stretch, (EVEN + far) * k * 2 / size


def on_globe(x, z):
    """Latitude and longitude. The model counts degrees as evenly wide, which only holds close to the cabin."""
    far = np.hypot(x, z)
    arc, way = far / R, np.arctan2(x, -z)
    a = math.radians(LAT)
    lat = np.arcsin(np.sin(a) * np.cos(arc) + np.cos(a) * np.sin(arc) * np.cos(way))
    lon = np.arctan2(np.sin(way) * np.sin(arc) * np.cos(a), np.cos(arc) - np.sin(a) * np.sin(lat))
    t = smooth(*AS_MODEL, far)
    return mix(LAT - z / KZ, np.degrees(lat), t), mix(LON + x / KX, LON + np.degrees(lon), t)


@functools.cache
def etopo():
    """Heights above the sea of the whole Earth in cells of one minute."""
    return np.asarray(Image.open(RAW / "etopo2022_60s_surface.tif"), np.float32)


@functools.cache
def tiled():
    """West, east, north and south end of the finer heights, in metres from the cabin as the model counts them."""
    zoom = 9
    h = np.load(land.BASE / f"dem/z{zoom}.npy")
    left, top = map(int, (land.BASE / f"dem/z{zoom}.txt").read_text().split())
    lon = lambda i: i / 2**zoom * 360 - 180  # noqa: E731
    lat = lambda j: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * j / 2**zoom))))  # noqa: E731
    right, bottom = left + h.shape[1] / 256, top + h.shape[0] / 256
    return (lon(left) - LON) * KX, (lon(right) - LON) * KX, (LAT - lat(top)) * KZ, (LAT - lat(bottom)) * KZ


def heights(x, z):
    """Metres above the sea."""
    lat, lon = on_globe(x, z)
    h = map_coordinates(etopo(), [(90 - lat) * 60 - 0.5, (lon + 180) * 60 - 0.5], order=1, mode="nearest", output=np.float32)
    px, pz = (lon - LON) * KX, (LAT - lat) * KZ
    west, east, north, south = tiled()
    share = smooth(500, 9000, np.minimum.reduce([px - west, east - px, pz - north, south - pz]))
    if (share > 0).any():
        h = mix(h, land.tiles(px.astype(np.float32), pz.astype(np.float32), 9) + SEA, share)
    return h


def lakes(x, z):
    """Share of every cell that a large lake covers. The map of the globe has the same ones."""
    lat, lon = on_globe(x, z)
    west, north, step = -135.0, 61.0, 1 / 120
    im = Image.new("L", (int(34 / step), int(19 / step)))
    d = ImageDraw.Draw(im)
    ring = lambda r: [((p[0] - west) / step, (north - p[1]) / step) for p in r]  # noqa: E731
    for feature in json.loads((RAW / "ne_50m_lakes.geojson").read_text())["features"]:
        g = feature["geometry"]
        if feature["properties"].get("scalerank", 0) > 3:
            continue
        for rings in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]:
            d.polygon(ring(rings[0]), fill=255)
            for hole in rings[1:]:
                d.polygon(ring(hole), fill=0)
    at = [(north - lat) / step - 0.5, (lon - west) / step - 0.5]
    return map_coordinates(np.asarray(im, np.float32) / 255, at, order=1, mode="nearest")


def plan(m, cell, half):
    """Colour under the light of the story, and height, of a square around the cabin."""
    fine = cell / 2 if cell < 200 else cell
    s = Field(-half, -half, 2 * half, 2 * half, fine)
    x, z = s.x, s.z
    tall = heights(x, z)
    close = np.maximum(np.abs(x), np.abs(z)) < 24_000
    if close.any():
        rows, cols = np.flatnonzero(close.any(1)), np.flatnonzero(close.any(0))
        cut = np.s_[rows[0] : rows[-1] + 1, cols[0] : cols[-1] + 1]
        own = MODEL_HEIGHT(m, x[cut], z[cut], fine) + MODEL_CURVE(x[cut], z[cut]) + SEA
        t = smooth(24_000, 20_000, np.maximum(np.abs(x[cut]), np.abs(z[cut])))
        tall[cut] = mix(tall[cut], own, t)

    # The painter of the model asks for heights itself. Over such distances the curve stays out of them.
    land.height = lambda *_: tall - SEA
    land.curve = lambda x, z: np.zeros_like(x)
    level = np.zeros((*x.shape, 3), np.float32)
    level[..., 1] = 1
    c = land.paint(m, x, z, fine, level)[0]
    # East of the mountains lie open plains, and no woods.
    lat, lon = on_globe(x, z)
    plains = smooth(0.0, 1.6, lon - np.interp(lat, [48, 49, 51, 53, 55, 57], [-112.8, -113.6, -114.6, -116.6, -119.2, -121.8]))
    plains = plains * smooth(1400, 1100, tall) * smooth(57.5, 54.5, lat)
    c = mix(c, mix(land.TONE["grass"], land.TONE["brush"], 0.45), plains * 0.8)
    flat = land.AMBIENT + land.DIRECT * math.sin(math.radians(land.SUN["height"]))
    water = np.maximum(smooth(2, -4, tall), lakes(x, z))
    c = mix(c, land.linear(SEA_TONE) * flat / 0.889, water)
    if fine < cell:
        half_ = lambda a: (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4  # noqa: E731
        c, tall = half_(c), half_(tall)
    print(f"  plan {cell} m: {c.shape[1]} cells, {tall.min():.0f} to {tall.max():.0f} m", flush=True)
    return c.astype(np.float32), np.maximum(tall, 0).astype(np.float32)


def drawn(plans, size, which):
    """The picture of this size, every pixel from the two plans whose cells are nearest to it in width."""
    x, z, wide = place_of(size)
    level = np.clip(np.log2(wide / PLANS[0][0]), 0, len(PLANS) - 1.001)
    out = 0.0
    for i, (cell, half) in enumerate(PLANS):
        share = np.clip(1 - np.abs(level - i), 0, 1)
        picture = plans[i][which]
        at = [(z + half) / cell - 0.5, (x + half) / cell - 0.5]
        read = lambda a: map_coordinates(a, at, order=1, mode="nearest")  # noqa: B023, E731
        out = out + (np.dstack([read(picture[..., k]) for k in range(3)]) * share[..., None] if picture.ndim == 3 else read(picture) * share)
    # What lies beyond the edge is the air at the horizon: there the picture only has its tone.
    s = (np.arange(size) + 0.5) / size * 2 - 1
    end = smooth(0.93, 1.0, np.hypot(*np.meshgrid(s, s)))
    soft = gaussian_filter(out, (size / 40, size / 40, 0)[: out.ndim], mode="nearest")
    return mix(out, soft, end)


MODEL_HEIGHT, MODEL_CURVE = land.height, land.curve


def main():
    m = land.master()
    # As `land()` in build_mountain.py gives it to the painter.
    m.maps["steep"] = land.slopes(gaussian_filter(m.maps["h"], 3), m.cell)[0].astype(np.float32)
    plans = [plan(m, *p) for p in PLANS]
    colour = land.display(drawn(plans, COLOURS, 0)) * 255
    colour = np.clip(land.answer(colour, 0.6), 0, 255)
    Image.fromarray(np.uint8(np.round(colour))).save(OUT / "peaks.webp", quality=78, method=6)
    tall = np.clip(drawn(plans, HEIGHTS, 1) / TALLEST, 0, 1)
    Image.fromarray(np.uint8(np.round(tall * 255))).save(OUT / "peaks-height.webp", quality=88, method=6)
    for name in ("peaks", "peaks-height"):
        print(f"  {name}.webp {(OUT / f'{name}.webp').stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
