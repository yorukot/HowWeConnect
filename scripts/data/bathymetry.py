"""Heights of land and sea floor from two open models.

GEBCO_2026 has a grid of 15 arc-seconds and is in the public domain
(https://www.gebco.net/data-products/gridded-bathymetry-data). The whole grid is 7 GB, so only blocks
of 4° × 4° are read from its OPeNDAP service at CEDA, one after the other, and kept, each in a directory
of its own, under .work/part-05/bathymetry, which is not committed. The second grid, TID, says where
the depth of each cell comes from (`SOURCES`).

ETOPO 2022 of NOAA is in the public domain too. The file with 60 arc-seconds is fetched by
fetch_terrain.py for the globe; it serves here for what is far away or coarse.
"""

import functools
import math
import pathlib
import time
import urllib.request

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / ".work/part-05/bathymetry/gebco-2026"
BASE = "https://dap.ceda.ac.uk/thredds/dodsC/bodc/gebco/global/gebco_2026"
FILES = {
    "elevation": ("ice_surface_elevation/netcdf/GEBCO_2026.nc", "elevation"),
    "tid": ("type_identifier_grid/netcdf/gebco_2026_tid.nc", "tid"),
}
PER_DEGREE = 240
TRIES = 20
BLOCK = 4
BASE_LAT = -92  # blocks begin at multiples of four degrees
# Codes of the TID grid, after https://www.gebco.net/data-products-gridded-bathymetry-data/gebco2026-grid
SOURCES = {0: "land", 10: "single beam", 11: "multibeam", 12: "seismic", 13: "isolated sounding", 14: "chart sounding",
           15: "lidar", 16: "optical", 17: "several direct measurements", 40: "predicted from satellite gravity",
           41: "interpolated", 42: "contours of charts", 43: "contours of electronic charts", 44: "grid of mixed sources",
           45: "predicted from airborne gravity", 46: "grounded icebergs", 47: "grounded floats", 48: "animal-borne loggers",
           70: "grid of mixed sources", 71: "unknown", 72: "steering points"}
MEASURED = (10, 11, 12, 13, 14, 15, 16, 17)


def block(layer, south, west):
    """One block as an array with the south-west cell first. Longitudes may lie beyond ±180°."""
    west = (west + 180) % 360 - 180
    name = f"{'N' if south >= 0 else 'S'}{abs(south):02d}{'E' if west >= 0 else 'W'}{abs(west):03d}"
    path = CACHE / layer / name / f"{layer}.npz"
    if not path.exists():
        file, variable = FILES[layer]
        n = BLOCK * PER_DEGREE
        row, col = (south + 90) * PER_DEGREE, (west + 180) * PER_DEGREE
        query = f"{variable}.{variable}%5B{row}:{row + n - 1}%5D%5B{col}:{col + n - 1}%5D"
        request = urllib.request.Request(f"{BASE}/{file}.dods?{query}", headers={"User-Agent": "internet-research/1.0"})
        for attempt in range(TRIES):
            try:
                with urllib.request.urlopen(request, timeout=90) as r:
                    body = r.read()
                break
            except OSError:  # the service is often overloaded (500, 503) and answers some seconds later
                if attempt == TRIES - 1:
                    raise
                time.sleep(15)
        # DAP2: a description, "Data:", the length twice, then the values. Int16 travels as four bytes, Byte as one.
        data = body[body.index(b"\nData:\n") + 7 :]
        assert int.from_bytes(data[:4], "big") == n * n
        size = 4 if b"Int16" in body[:400] else 1
        values = np.frombuffer(data, ">i4" if size == 4 else "i1", n * n, 8).astype(np.int16).reshape(n, n)
        path.parent.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(path, values=values)
        print(f"  fetched {layer} {name}", flush=True)
        time.sleep(2)
    with np.load(path) as f:
        return f["values"]


def grid(box, layer="elevation"):
    """Values in a box (west, south, east, north, on the edges of blocks), northern row first."""
    west, south, east, north = box
    rows = [np.hstack([block(layer, s, w) for w in range(west, east, BLOCK)]) for s in range(south, north, BLOCK)]
    return np.vstack(rows)[::-1]


def sample(lat, lon, layer="elevation"):
    """Values of GEBCO at points; heights in between are interpolated, codes are those of the cell."""
    lat, lon = np.atleast_1d(lat).astype(float), np.atleast_1d(lon).astype(float)
    # Centres of cells lie half a cell inside.
    y, x = (lat + 90) * PER_DEGREE - 0.5, (lon + 180) * PER_DEGREE - 0.5
    n = BLOCK * PER_DEGREE
    kept = {}

    def cell(r, c):
        r, c = r + (BASE_LAT + 90) * -PER_DEGREE, c % (360 * PER_DEGREE)
        out = np.empty(r.shape)
        for key in set(zip((r // n).tolist(), (c // n).tolist())):
            if key not in kept:
                kept[key] = block(layer, key[0] * BLOCK + BASE_LAT, key[1] * BLOCK - 180)
            at = (r // n == key[0]) & (c // n == key[1])
            out[at] = kept[key][r[at] % n, c[at] % n]
        return out

    if layer == "tid":
        return cell(np.round(y).astype(int), np.round(x).astype(int)).astype(int)
    r, c = np.floor(y).astype(int), np.floor(x).astype(int)
    v, u = y - r, x - c
    return (1 - v) * ((1 - u) * cell(r, c) + u * cell(r, c + 1)) + v * ((1 - u) * cell(r + 1, c) + u * cell(r + 1, c + 1))


@functools.lru_cache(1)
def etopo():
    """ETOPO 2022 as an array, one arc-minute per cell, northern row first, from 180° W."""
    Image.MAX_IMAGE_PIXELS = None
    return np.asarray(Image.open(ROOT / "data/raw/cache/etopo2022_60s_surface.tif"), np.float32)


def sample_etopo(lat, lon):
    lat, lon = np.atleast_1d(lat).astype(float), np.atleast_1d(lon).astype(float)
    at = [(90 - lat) * 60 - 0.5, ((lon + 180) % 360) * 60 - 0.5]
    return map_coordinates(etopo(), at, order=1, mode="grid-wrap")
