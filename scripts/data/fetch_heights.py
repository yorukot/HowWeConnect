"""Downloads the heights of the land for the beach and for the mountains and turns them into arrays.

- Beach at Toucheng: Copernicus DEM GLO-30 Public, cell N24 E121, from the AWS Open Data registry (36.9 MB).
  Free of charge under the Copernicus licence, with the credit line in data/sources/travel-maps.json.
- Mountains around the cabin: AWS Open Data "Terrain Tiles" (terrarium encoding), 97 tiles of zoom 9, 11 and
  12. In Canada they use the Canadian Digital Elevation Model, Open Government Licence - Canada.

Downloads go to data/raw/cache, results to .work. Neither is committed. What is there already is not
downloaded again, and at most four requests run at the same time.
Writes: .work/part-04/maps/dem/n24e121.npy       read by scripts/assets/build_coast.py
        .work/part-06/mountain/dem/z9, z11, z12  .npy with heights and .txt with the first tile,
                                                 read by scripts/assets/build_mountain.py
Run:    .venv/bin/python scripts/data/fetch_heights.py [beach] [mountain]

The downloads have not been run in this form. From the files that earlier scripts had downloaded, this one
makes the same arrays, value for value (checked on 2026-12-17).
"""

import concurrent.futures as futures
import math
import pathlib
import sys
import urllib.request
import zlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache"
BEACH = ROOT / ".work/part-04/maps/dem"
MOUNTAIN = ROOT / ".work/part-06/mountain/dem"
AGENT = {"User-Agent": "internet-research/1.0"}

CELL = "Copernicus_DSM_COG_10_N24_00_E121_00_DEM"
COPERNICUS = f"https://copernicus-dem-30m.s3.amazonaws.com/{CELL}/{CELL}.tif"
TERRAIN = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium"
#: zoom: first and last column, first and last row of the tiles around the cabin
TILES = {12: (702, 709, 1357, 1363), 11: (351, 355, 678, 682), 9: (86, 89, 169, 172)}


def fetch(url, path):
    """Keeps a file only when all of it has arrived."""
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120) as r, part.open("wb") as out:
            while block := r.read(1 << 20):
                out.write(block)
        part.rename(path)
    return path


def geotiff(path):
    """Heights of a GeoTIFF of 32-bit numbers in deflated tiles.

    tifffile needs the package imagecodecs to undo the predictor for such numbers (PREDICTOR=3): in each row
    of a tile the four bytes of a number lie apart, the highest first, and each byte is a difference.
    """
    import tifffile

    with tifffile.TiffFile(path) as tif:
        page = tif.pages[0]
        assert (page.dtype, int(page.compression), int(page.predictor)) == (np.dtype("<f4"), 8, 3), "another kind of GeoTIFF"
        (height, width), across, down = page.shape, page.tilewidth, page.tilelength
        out = np.zeros((height, width), np.float32)
        for i, (offset, count) in enumerate(zip(page.dataoffsets, page.databytecounts)):
            if not count:
                continue
            tif.filehandle.seek(offset)
            raw = np.frombuffer(zlib.decompress(tif.filehandle.read(count)), np.uint8).reshape(down, across * 4)
            planes = np.cumsum(raw, 1, dtype=np.uint8).reshape(down, 4, across)
            tile = planes[:, ::-1].transpose(0, 2, 1).copy().view("<f4").reshape(down, across)
            row, column = divmod(i, math.ceil(width / across))
            y, x = row * down, column * across
            out[y : y + down, x : x + across] = tile[: height - y, : width - x]
    return out


def terrarium(path):
    """Heights in metres from the three colours of a tile."""
    p = np.asarray(Image.open(path).convert("RGB")).astype(float)
    return p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768


def beach():
    h = geotiff(fetch(COPERNICUS, CACHE / f"{CELL}.tif"))
    BEACH.mkdir(parents=True, exist_ok=True)
    np.save(BEACH / "n24e121.npy", h)
    print(f"beach: {h.shape}, {h.min():.0f} to {h.max():.0f} m")


def mountain():
    MOUNTAIN.mkdir(parents=True, exist_ok=True)
    for zoom, (west, east, north, south) in TILES.items():
        jobs = [(x, y) for x in range(west, east + 1) for y in range(north, south + 1)]
        with futures.ThreadPoolExecutor(4) as pool:
            paths = list(pool.map(lambda j: fetch(f"{TERRAIN}/{zoom}/{j[0]}/{j[1]}.png", CACHE / f"terrarium/{zoom}/{j[0]}/{j[1]}.png"), jobs))
        h = np.empty(((south - north + 1) * 256, (east - west + 1) * 256), np.float32)
        for (x, y), path in zip(jobs, paths):
            h[(y - north) * 256 :, (x - west) * 256 :][:256, :256] = terrarium(path)
        np.save(MOUNTAIN / f"z{zoom}.npy", h)
        (MOUNTAIN / f"z{zoom}.txt").write_text(f"{west} {north}")
        print(f"mountain, zoom {zoom}: {h.shape}, {h.min():.0f} to {h.max():.0f} m")


if __name__ == "__main__":
    for job in sys.argv[1:] or ["beach", "mountain"]:
        {"beach": beach, "mountain": mountain}[job]()
