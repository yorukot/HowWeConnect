"""Builds the map textures for the Earth, East Asia, the Taipei basin and the Moon.

Each map level has three single-channel layers:
  coast   signed distance to the shoreline, 0.5 at the shore, land above
  relief  shaded relief, 0.5 neutral, light from the north-west
  height  elevation, square-root scaled, 0.5 at sea level

Distances rather than colours are stored, so shorelines stay crisp at any zoom and all
colour decisions live in the shader.
Run:  python3 scripts/data/fetch_terrain.py && .venv/bin/python scripts/data/build_geo.py
"""

import json
import math
import pathlib

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates

Image.MAX_IMAGE_PIXELS = None
ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache"
OUT = ROOT / "static/assets/textures"
M_PER_DEG = 111_194.93
LAND_TOP, SEA_FLOOR = 9000.0, 11000.0


def encode_height(h):
    return np.where(h >= 0, 0.5 + 0.5 * np.sqrt(np.clip(h, 0, None) / LAND_TOP), 0.5 - 0.5 * np.sqrt(np.clip(-h, 0, None) / SEA_FLOOR))


def save(name, field, quality):
    im = Image.fromarray(np.uint8(np.clip(np.round(field * 255), 0, 255)))
    path = OUT / f"{name}.webp"
    im.save(path, quality=quality, method=6)
    print(f"  {path.name} {im.size} {path.stat().st_size / 1024:.0f} kB")


def polygons(*names, min_scalerank=None):
    for name in names:
        for feature in json.loads((CACHE / name).read_text())["features"]:
            if min_scalerank is not None and feature["properties"].get("scalerank", 0) > min_scalerank:
                continue
            g = feature["geometry"]
            if g["type"] == "Polygon":
                yield g["coordinates"]
            elif g["type"] == "MultiPolygon":
                yield from g["coordinates"]


def land_mask(box, width, height):
    """Rasterises Natural Earth land minus large lakes."""
    west, south, east, north = box
    im = Image.new("L", (width, height), 0)
    d = ImageDraw.Draw(im)

    def ring(r):
        return [((x - west) / (east - west) * width, (north - y) / (north - south) * height) for x, y in (p[:2] for p in r)]

    for rings in polygons("ne_10m_land.geojson", "ne_10m_minor_islands.geojson"):
        d.polygon(ring(rings[0]), fill=255)
        for hole in rings[1:]:
            d.polygon(ring(hole), fill=0)
    for rings in polygons("ne_50m_lakes.geojson", min_scalerank=3):
        d.polygon(ring(rings[0]), fill=0)
    return np.asarray(im) > 127


def coast_distance(mask, spread, wrap):
    """Signed distance in source pixels, scaled so ±spread maps to 0…1."""
    if wrap:
        pad = mask.shape[1] // 32
        mask = np.pad(mask, ((0, 0), (pad, pad)), mode="wrap")
    d = distance_transform_edt(mask) - distance_transform_edt(~mask)
    d -= np.sign(d) * 0.5
    if wrap:
        d = d[:, pad:-pad]
    return np.clip(0.5 + d / (2 * spread), 0, 1)


def shade(h, metres_x, metres_y, exaggeration, scales):
    """Multi-scale hillshade plus a little local openness, as drawn by relief cartographers."""
    out = np.zeros_like(h)
    for sigma, weight in scales:
        s = gaussian_filter(h, sigma, mode=("nearest", "wrap")) if sigma else h
        dy, dx = np.gradient(s)
        gx, gy = dx / metres_x * exaggeration, dy / metres_y * exaggeration
        n = np.sqrt(1 + gx * gx + gy * gy)
        for az, share in ((315, 0.62), (260, 0.2), (10, 0.18)):
            a = math.radians(az)
            lx, ly, lz = math.sin(a) * 0.7071, -math.cos(a) * 0.7071, 0.7071
            out += weight * share * ((-gx * lx - gy * ly + lz) / n - lz)
    return out


def box_mean(a, k):
    return a.reshape(a.shape[0] // k, k, a.shape[1] // k, k).mean((1, 3))


def globe():
    print("globe")
    src = np.asarray(Image.open(CACHE / "etopo2022_60s_surface.tif"), np.float32)  # 21600 × 10800
    h = np.asarray(Image.fromarray(src).resize((8192, 4096), Image.BOX))
    lat = np.radians(90 - (np.arange(4096) + 0.5) * 180 / 4096)
    mx = M_PER_DEG * 360 / 8192 * np.maximum(np.cos(lat), 0.12)[:, None]
    my = M_PER_DEG * 180 / 4096
    land = shade(np.maximum(h, 0), mx, my, 14, ((0.7, 0.75), (3.5, 0.55)))
    sea = shade(np.minimum(h, 0), mx, my, 7, ((1.6, 0.6), (5.0, 0.6)))
    mask = land_mask((-180, -90, 180, 90), 16384, 8192)
    soft = np.asarray(Image.fromarray(np.uint8(mask) * 255).resize((8192, 4096), Image.BOX), np.float32) / 255
    relief = land * soft + sea * 0.8 * (1 - soft)
    relief = 0.5 + 0.5 * np.tanh(relief * 1.25)
    coast = box_mean(coast_distance(mask, 64, True), 2)
    # Smoothed depth gives calm, generalised isobaths instead of noisy ones.
    depth = encode_height(gaussian_filter(h, 5.0, mode=("nearest", "wrap")))
    for size, q in ((4096, 82), (2048, 84)):
        k = 8192 // size
        tag = f"{size // 1024}k"
        save(f"globe-coast-{tag}", box_mean(coast, k), 92)
        save(f"globe-relief-{tag}", box_mean(relief, k), q)
        save(f"globe-height-{tag if size == 2048 else '2k'}", box_mean(depth, 4), 90) if size == 2048 else None
    thumb = box_mean(coast, 16)
    return thumb


def mosaic(zoom, box, width, height):
    """Resamples terrarium tiles (Web Mercator) onto a plain latitude–longitude grid."""
    n = 2**zoom
    west, south, east, north = box
    x = (np.linspace(west, east, width, endpoint=False) + (east - west) / width / 2 + 180) / 360 * n * 256 - 0.5
    lat = np.radians(north - (np.arange(height) + 0.5) * (north - south) / height)
    y = (1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n * 256 - 0.5
    tx0, tx1 = int(x.min() // 256), int(x.max() // 256 + 1)
    ty0, ty1 = int(y.min() // 256), int(y.max() // 256 + 1)
    sheet = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            path = CACHE / f"terrarium/{zoom}/{tx}/{ty}.png"
            if not path.exists():
                continue
            p = np.asarray(Image.open(path).convert("RGB"), np.float32)
            sheet[(ty - ty0) * 256 : (ty - ty0 + 1) * 256, (tx - tx0) * 256 : (tx - tx0 + 1) * 256] = p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768
    ratio = max(1.0, (x[1] - x[0]))
    if ratio > 1.2:
        sheet = gaussian_filter(sheet, ratio * 0.45)
    yy, xx = np.meshgrid(y - ty0 * 256, x - tx0 * 256, indexing="ij")
    return map_coordinates(sheet, [yy, xx], order=1, mode="nearest")


def inset(name, zoom, box, width, height, exaggeration, spread, from_terrain, height_quality):
    print(name)
    west, south, east, north = box
    h = mosaic(zoom, box, width, height)
    lat = math.radians((south + north) / 2)
    mx = M_PER_DEG * (east - west) / width * math.cos(lat)
    my = M_PER_DEG * (north - south) / height
    if from_terrain:
        # Shoreline from the elevation model: water is the part at or below sea level that
        # connects to the open sea, which keeps the tidal Tamsui and drops inland noise.
        wet, _ = label(gaussian_filter(h, 0.7) <= 0.6)
        counts = np.bincount(wet.ravel())
        counts[0] = 0
        mask = ~np.isin(wet, np.nonzero(counts > 1200)[0])
        big = np.asarray(Image.fromarray(np.uint8(mask) * 255).resize((width * 2, height * 2), Image.BICUBIC)) > 127
        big = gaussian_filter(big.astype(np.float32), 1.6) > 0.5
    else:
        big = land_mask(box, width * 2, height * 2)
        mask = np.asarray(Image.fromarray(np.uint8(big) * 255).resize((width, height), Image.BOX)) > 127
    land = shade(np.maximum(h, 0), mx, my, exaggeration, ((0.6, 0.8), (3.0, 0.5)))
    sea = shade(np.minimum(h, 0), mx, my, exaggeration * 0.6, ((2.5, 0.6), (6.0, 0.6)))
    relief = np.where(mask, land, sea * 0.8)
    save(f"{name}-coast", box_mean(coast_distance(big, spread * 2, False), 2), 92)
    save(f"{name}-relief", 0.5 + 0.5 * np.tanh(relief * 1.25), 82)
    save(f"{name}-height", box_mean(encode_height(np.where(mask, np.maximum(h, 1), np.minimum(gaussian_filter(h, 3), 0))), 2), height_quality)


def moon():
    print("moon")
    colour = np.asarray(Image.open(CACHE / "lroc_color_2k.jpg").convert("L").resize((1024, 512), Image.LANCZOS), np.float32) / 255
    h = np.asarray(Image.open(CACHE / "ldem_4_uint.tif"), np.float32) * 0.5  # half metres above a datum
    h = np.asarray(Image.fromarray(h).resize((1024, 512), Image.BOX))
    lat = np.radians(90 - (np.arange(512) + 0.5) * 180 / 512)
    mpd = 2 * math.pi * 1_737_400 / 360
    relief = shade(h, mpd * 360 / 1024 * np.maximum(np.cos(lat), 0.15)[:, None], mpd * 180 / 512, 3.0, ((0.5, 0.8), (2.0, 0.4)))
    lo, hi = np.percentile(colour, (1, 99.5))
    tone = np.clip((colour - lo) / (hi - lo), 0, 1)
    save("moon", np.clip(0.30 + 0.45 * tone + 0.42 * np.tanh(relief * 1.1), 0, 1), 86)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    globe()
    inset("region", 8, (110, 15, 134, 37), 2048, 1876, 6.0, 48, False, 88)
    inset("basin", 12, (121.0, 24.65, 122.1, 25.45), 2048, 1490, 1.6, 48, True, 94)
    moon()


if __name__ == "__main__":
    main()
