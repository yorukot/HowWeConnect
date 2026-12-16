"""Downloads the open geographic data that build_geo.py turns into textures.

- Globe: NOAA ETOPO 2022, 60 arc-second surface elevation (public domain).
- East Asia and the Taipei basin: AWS Open Data "Terrain Tiles" (terrarium encoding),
  a composite of ETOPO1, GMTED2010, SRTM, GMRT and others.
- Coastlines and lakes: Natural Earth 1:10m and 1:50m (public domain).
- Moon: NASA SVS CGI Moon Kit (LROC colour, LOLA elevation).

Everything is cached in data/raw/cache, which is not committed.
Run:  python3 scripts/data/fetch_terrain.py
"""

import concurrent.futures as futures
import math
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache/terrarium"
BASE = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium"

NATURAL_EARTH = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson"
MOON = "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720"
FILES = {
    "etopo2022_60s_surface.tif": "https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/"
    "60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif",
    "ne_10m_land.geojson": f"{NATURAL_EARTH}/ne_10m_land.geojson",
    "ne_10m_minor_islands.geojson": f"{NATURAL_EARTH}/ne_10m_minor_islands.geojson",
    "ne_50m_lakes.geojson": f"{NATURAL_EARTH}/ne_50m_lakes.geojson",
    "lroc_color_2k.jpg": f"{MOON}/lroc_color_2k.jpg",
    "ldem_4_uint.tif": f"{MOON}/ldem_4_uint.tif",
}

# zoom level, (west, south, east, north) in degrees
LEVELS = {
    "region": (8, (110, 15, 134, 37)),
    "basin": (12, (120.95, 24.6, 122.15, 25.5)),
}


def tile_range(zoom, box):
    n = 2**zoom
    west, south, east, north = box

    def x(lon):
        return min(n - 1, max(0, int((lon + 180) / 360 * n)))

    def y(lat):
        r = math.radians(lat)
        return min(n - 1, max(0, int((1 - math.asinh(math.tan(r)) / math.pi) / 2 * n)))

    return x(west), y(north), x(east), y(south)


def fetch(job):
    zoom, x, y = job
    path = CACHE / f"{zoom}/{x}/{y}.png"
    if path.exists():
        return 0
    path.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(f"{BASE}/{zoom}/{x}/{y}.png", timeout=30) as r:
                path.write_bytes(r.read())
            return 1
        except OSError:
            if attempt == 3:
                raise
    return 0


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, url in FILES.items():
        path = CACHE.parent / name
        if not path.exists():
            print(f"downloading {name}")
            part = path.with_suffix(".part")
            urllib.request.urlretrieve(url, part)
            part.rename(path)
    for name, (zoom, box) in LEVELS.items():
        x0, y0, x1, y1 = tile_range(zoom, box)
        jobs = [(zoom, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
        with futures.ThreadPoolExecutor(24) as pool:
            fetched = sum(pool.map(fetch, jobs))
        print(f"{name}: {len(jobs)} tiles at zoom {zoom}, {fetched} downloaded")


if __name__ == "__main__":
    main()
