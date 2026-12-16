"""Ground of the landing at Toucheng, and the relief from there to the deep place.

- `landing`: 18.5 × 10 km around the coast at Toucheng: hills, plain, beach, shallow water and Turtle
  Island. Land from the 20 m elevation model of Taiwan's Ministry of the Interior, sea floor from
  GEBCO_2026. Between the shore and the first full cell of GEBCO there is no open measurement: there
  the ground follows the usual form of a sandy beach (depth grows with the distance to the power of
  two thirds). Land and sea meet at height 0, without a step.
- `coast`: GEBCO as it is (15 arc-seconds) from the mountains to the Okinawa Trough.
- `region`: ETOPO 2022 (one arc-minute), from Taiwan over the Ryukyu Arc to the deep place.

The land model has to be there first; `fetch_land` reads it from the open data portal. Everything goes
into directories of its own under .work/part-05.

Writes  data/processed/ocean/{landing,coast,region}.npz and .json
Run:    .venv/bin/python -I scripts/data/build_ocean_terrain.py
"""

import csv
import io
import json
import math
import pathlib
import struct
import sys
import urllib.parse
import urllib.request
import zipfile

import numpy as np
from scipy.interpolate import CloughTocher2DInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bathymetry  # noqa: E402

ROOT = HERE.parents[1]
OUT = ROOT / "data/processed/ocean"
LAND = ROOT / ".work/part-05/bathymetry/taiwan-20m"
AGENT = {"User-Agent": "internet-research/1.0"}
PORTAL = "https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset"
# Datasets 176927 (2025, by map sheet) and 138563 (2020, with Turtle Island) of data.gov.tw.
SHEETS = f"{PORTAL}/A964612F-0D64-4C81-BFE5-6C1F2BA61DED/resource/A0B94F67-8ADF-48A1-8DF0-C60719AD2B28/download"
ISLANDS = f"{PORTAL}/FB3A0002-2651-4490-97AF-DA0918B0F0E3/resource/BE1AD315-99F3-4A8F-91D6-33C7F208A49F/download"

LAT, LON = 24.86, 121.83  # origin of the frame, as in src/lib/ocean/way.ts; a town, not a station
WEST, EAST, NORTH, SOUTH, CELL = -4000, 14500, -5000, 5000, 20  # metres, x east and z south
R = 6_371_008.8
SEAWARD = 77  # bearing of the way out to sea, as in src/lib/ocean/way.ts

# Turtle Island in the 2020 model: eastings and northings of TWD97 zone 121.
TURTLE = (342_000, 2_744_000, 350_000, 2_753_000)


# ── Land ─────────────────────────────────────────────────────────────────────


def open_url(url, **headers):
    p = urllib.parse.urlsplit(url)
    url = urllib.parse.urlunsplit(p._replace(path=urllib.parse.quote(urllib.parse.unquote(p.path))))
    return urllib.request.urlopen(urllib.request.Request(url, headers={**AGENT, **headers}), timeout=120)


def listed(index, name):
    rows = csv.DictReader(io.StringIO(open_url(index).read().decode("utf-8-sig")))
    return next(r["連結網址"] for r in rows if r["圖資名稱"].startswith(name))


class Remote(io.RawIOBase):
    """A file on a server of which only the parts that are read are transferred."""

    BLOCK = 1 << 20

    def __init__(self, url):
        self.url, self.at, self.kept = url, 0, (None, b"")
        with open_url(url, Range="bytes=0-0") as r:
            self.size = int(r.headers["Content-Range"].split("/")[1])

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.at

    def seek(self, offset, whence=0):
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def readinto(self, out):
        k = self.at // self.BLOCK
        if self.at >= self.size:
            return 0
        if self.kept[0] != k:
            with open_url(self.url, Range=f"bytes={k * self.BLOCK}-{min(self.size, (k + 1) * self.BLOCK) - 1}") as r:
                self.kept = k, r.read()
        part = self.kept[1][self.at - k * self.BLOCK :][: len(out)]
        out[: len(part)] = part
        self.at += len(part)
        return len(part)


def fetch_land():
    """The sheets of Yilan County (37 MB), and the rows of the island model down to Turtle Island (about 40 MB)."""
    yilan, turtle = LAND / "yilan-2025/sheets.zip", LAND / "turtle-island-2020/heights.npy"
    if not yilan.exists():
        yilan.parent.mkdir(parents=True, exist_ok=True)
        yilan.write_bytes(open_url(listed(SHEETS, "分幅_宜蘭縣")).read())
    if not turtle.exists():
        turtle.parent.mkdir(parents=True, exist_ok=True)
        z = zipfile.ZipFile(io.BufferedReader(Remote(listed(ISLANDS, "不分幅_全台含4離島")), 1 << 20))
        world, image = sorted(z.namelist(), key=lambda n: z.getinfo(n).file_size)
        step, _, _, _, x0, y0 = map(float, z.read(world).split())
        west, south, east, north = TURTLE
        with z.open(image) as f:
            # One block of 32 bit numbers without compression, and the directory at the end.
            directory = struct.unpack("<I", f.read(8)[4:])[0]
            width = 10035
            assert (directory - 8) % (4 * width) == 0 and (directory - 8) // (4 * width) == 18852
            skip = round((y0 - north) / step) * width * 4
            while skip:
                skip -= len(f.read(min(skip, 1 << 20)))
            rows = round((north - south) / step)
            a = np.frombuffer(f.read(rows * width * 4), "<f4").reshape(rows, width)
        np.save(turtle, a[:, round((west - x0) / step) : round((east - x0) / step)])
    return yilan, turtle


def to_twd97(lat, lon):
    """Easting and northing in TWD97 / TM2 zone 121 (Krüger's series, GRS80)."""
    a, f, k0 = 6378137.0, 1 / 298.257222101, 0.9999
    n = f / (2 - f)
    A = a / (1 + n) * (1 + n**2 / 4 + n**4 / 64)
    alpha = (n / 2 - 2 * n**2 / 3 + 5 * n**3 / 16, 13 * n**2 / 48 - 3 * n**3 / 5, 61 * n**3 / 240)
    e = 2 * math.sqrt(n) / (1 + n)
    phi, lam = np.radians(lat), np.radians(lon - 121)
    t = np.sinh(np.arctanh(np.sin(phi)) - e * np.arctanh(e * np.sin(phi)))
    xi, eta = np.arctan2(t, np.cos(lam)), np.arctanh(np.sin(lam) / np.sqrt(1 + t**2))
    east = eta + sum(c * np.cos(2 * j * xi) * np.sinh(2 * j * eta) for j, c in enumerate(alpha, 1))
    north = xi + sum(c * np.sin(2 * j * xi) * np.cosh(2 * j * eta) for j, c in enumerate(alpha, 1))
    return 250_000 + k0 * A * east, k0 * A * north


def land_heights(east, north):
    """Heights of the land model at points, NaN where it has none."""
    yilan, turtle = fetch_land()
    x0, y0, step = 324_000, 2_740_000, 20
    sheet = np.full((1300, 1400), np.nan, np.float32)  # rows to the north, columns to the east
    with zipfile.ZipFile(yilan) as z:
        for name in z.namelist():
            # Sheets 97221001 to 97221100 cover the north-east of the county, 97224… the part south of it.
            if not (name.startswith("97221") and name.endswith(".grd")):
                continue
            p = np.array(z.read(name).split(), float).reshape(-1, 3)
            c, r = np.round((p[:, 0] - x0) / step).astype(int), np.round((p[:, 1] - y0) / step).astype(int)
            ok = (c >= 0) & (c < sheet.shape[1]) & (r >= 0) & (r < sheet.shape[0])
            sheet[r[ok], c[ok]] = p[ok, 2]
    a = np.load(turtle)[::-1]
    west, south, _, _ = TURTLE
    c, r = (west - x0) // step, (south - y0) // step
    a = np.where(a > -100, a, np.nan)
    part = sheet[r : r + a.shape[0], c : c + a.shape[1]]
    part[:] = np.where(np.isnan(part), a[: part.shape[0], : part.shape[1]], part)
    # The points of the raster of 2020 are the upper left corners of its cells.
    at = [(north - y0) / step, (east - x0) / step]
    known = ~np.isnan(sheet)
    weight = map_coordinates(known.astype(np.float32), at, order=1)
    height = map_coordinates(np.where(known, sheet, 0), at, order=1)
    return np.where(weight > 0.5, height / np.maximum(weight, 1e-6), np.nan)


# ── The landing ──────────────────────────────────────────────────────────────


def to_geo(x, z):
    return LAT - np.degrees(z / R), LON + np.degrees(x / (R * math.cos(math.radians(LAT))))


def landing():
    x = np.arange(WEST, EAST + 1, CELL, dtype=float)
    z = np.arange(NORTH, SOUTH + 1, CELL, dtype=float)
    X, Z = np.meshgrid(x, z)
    lat, lon = to_geo(X, Z)
    height = land_heights(*to_twd97(lat, lon))

    # Dry land: where the model has ground above the sea. Loose cells in the surf do not count, holes are filled.
    dry = np.nan_to_num(height, nan=-1) > 0.25
    parts, _ = label(dry)
    dry = np.isin(parts, np.flatnonzero(np.bincount(parts.ravel())[1:] * CELL**2 > 60_000) + 1)
    wet, _ = label(~dry)
    sizes = np.bincount(wet.ravel())
    sizes[0] = 0
    dry = wet != sizes.argmax()
    inside = distance_transform_edt(dry) * CELL - CELL / 2
    outside = distance_transform_edt(~dry) * CELL - CELL / 2

    # A few cells without a value, ponds for example, take the nearest one.
    near = distance_transform_edt(np.isnan(height), return_distances=False, return_indices=True)
    filled = height[tuple(near)]
    ground = np.maximum(filled, 0.3) * np.clip(inside / 50, 0, 1) ** 0.8

    # The sea floor goes through the centres of the cells of GEBCO that lie clear of the land, through the
    # form of a beach next to the shore, and through 0 on the shore itself.
    w, s, e, n = lon.min() - 0.03, lat.min() - 0.03, lon.max() + 0.03, lat.max() + 0.03
    rows = (np.arange(math.ceil(s * 240), math.floor(n * 240)) + 0.5) / 240
    cols = (np.arange(math.ceil(w * 240), math.floor(e * 240)) + 0.5) / 240
    C, L = np.meshgrid(cols, rows)
    g = bathymetry.sample(L.ravel(), C.ravel()).reshape(L.shape)
    gx = np.radians(C - LON) * R * math.cos(math.radians(LAT))
    gz = -np.radians(L - LAT) * R
    off = map_coordinates(outside, [(gz - NORTH) / CELL, (gx - WEST) / CELL], order=1, mode="nearest")
    sea = (g < 0) & (off > CLEAR)
    weight = gaussian_filter(sea.astype(float), 0.6)
    smooth = gaussian_filter(np.where(sea, g, 0), 0.6) / np.maximum(weight, 1e-6)
    # Far inland the surface is 0, so that the whole box lies between known points; it is not used there.
    far_inland = (g >= 0) & (off <= 0) & (map_coordinates(inside, [(gz - NORTH) / CELL, (gx - WEST) / CELL], order=1, mode="nearest") > 1000)
    points = [np.stack([gx[sea], gz[sea], smooth[sea]], 1), np.stack([gx[far_inland], gz[far_inland], 0 * gx[far_inland]], 1)]
    for far in (0, 60, 140, 260):
        ring = np.abs(outside - max(far, CELL / 2)) < CELL / 2 if far else (outside > 0) & (outside < CELL)
        i = np.flatnonzero(ring)[:: 4 if far == 0 else 9]
        points.append(np.stack([X.ravel()[i], Z.ravel()[i], np.full(len(i), -BEACH * far ** (2 / 3))], 1))
    p = np.concatenate(points)
    floor = CloughTocher2DInterpolator(p[:, :2], p[:, 2])(X, Z)
    floor = np.minimum(gaussian_filter(np.where(dry, 0, floor), 2), -0.02 * np.minimum(outside, 20))
    out = np.where(dry, ground, floor)
    # Between the last cell of land and the first of water; the large ones are cliffs.
    steps = np.concatenate([np.abs(np.diff(out, axis=a))[np.diff(dry, axis=a)] for a in (0, 1)])
    report = {
        "highest": round(float(out.max()), 1),
        "turtleIsland": round(float(out[:, x > 8000].max()), 1),
        "deepest": round(float(out.min()), 1),
        "landShare": round(float(dry.mean()), 3),
        "landWithoutHeight": round(float(np.isnan(height[dry]).mean()), 4),
        "stepsAtShore": dict(zip(("median", "share90", "largest"), np.round(np.percentile(steps, (50, 90, 100)), 2).tolist())),
    }
    return x, z, out, dry, report


BEACH = 0.11  # of the form depth = BEACH * distance^(2/3) in metres, for fine sand (Dean)
CLEAR = 420  # metres between the shore and the first cell of GEBCO that is used: the width of one cell


def profile_inland(height):
    """Where the line out to sea crosses the waterline, and the heights behind it."""
    a = math.radians(SEAWARD)

    def at(d):
        x, z = d * math.sin(a), -d * math.cos(a)
        if WEST <= x <= EAST:
            return float(map_coordinates(height, [[(z - NORTH) / CELL], [(x - WEST) / CELL]], order=1)[0])
        return float(bathymetry.sample(*to_geo(x, z))[0])

    waterline = next(d for d in range(0, 3000, 5) if at(d) <= 0)
    return waterline, [[d, round(at(waterline - d), 1)] for d in (*range(0, 1000, 50), *range(1000, 5000, 100), *range(5000, 10001, 250))]


def write(name, height, scale, about):
    path = OUT / f"{name}.npz"
    np.savez_compressed(path, height=np.round(height / scale).astype(np.int16))
    about = {**about, "array": f"height, int16, times {scale} m; first row in the north, first column in the west",
             "shape": list(height.shape), "scale": scale, "bytes": path.stat().st_size,
             "lowest": round(float(height.min()), 1), "highest": round(float(height.max()), 1)}
    (OUT / f"{name}.json").write_text(json.dumps(about, indent="\t", ensure_ascii=False) + "\n")
    print(f"{name}: {height.shape}, {path.stat().st_size / 1e3:.0f} kB, {height.min():.0f} to {height.max():.0f} m")


GEBCO_CREDIT = "GEBCO Bathymetric Compilation Group 2026 (2026). The GEBCO_2026 Grid. doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa"
ETOPO_CREDIT = "NOAA National Centers for Environmental Information. 2022: ETOPO 2022 Global Relief Model. doi:10.25921/fd45-gt74"
LAND_CREDIT = "內政部 (Ministry of the Interior, Taiwan), 20 m DEM 2025 and 2020, Open Government Data License, version 1.0"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    x, z, height, dry, report = landing()
    waterline, inland = profile_inland(height)
    write("landing", height, 0.1, {
        "what": "Coast at Toucheng with Turtle Island, land and sea floor in one height field",
        "frame": {"lat": LAT, "lon": LON, "x": "east, m", "y": "up, m, 0 is mean sea level", "z": "south, m"},
        "x": [WEST, EAST], "z": [NORTH, SOUTH], "cell": CELL, "check": report,
        "waterline": {"what": "Metres from the origin along the bearing of the way out to sea, to the waterline", "bearing": SEAWARD, "at": waterline},
        "inland": {"what": "Metres inland from the waterline against that bearing, and height; beyond the box from GEBCO_2026", "points": inland},
        "measured": "land (lidar, 20 m)", "model": "sea floor from about 420 m off the shore (GEBCO, 15 arc-seconds, here mostly predicted from gravity)",
        "chosen": "sea floor between the shore and there (form of a sandy beach); the last 50 m of land run down to 0",
        "credits": [LAND_CREDIT, GEBCO_CREDIT]})
    print(report)

    for name, box, k, what, credit in (
        ("coast", (121.2, 24.2, 123.2, 25.7), 240, "From the mountains of Yilan to the Okinawa Trough", GEBCO_CREDIT),
        ("region", (120.5, 24.0, 136.0, 33.5), 60, "From Taiwan over the Ryukyu Arc to the deep place", ETOPO_CREDIT),
    ):
        w, s, e, n = box
        if k == 240:
            west, north = math.floor(w / 4) * 4, math.ceil(n / 4) * 4
            g = bathymetry.grid((west, math.floor(s / 4) * 4, math.ceil(e / 4) * 4, north))
        else:
            west, north, g = -180, 90, bathymetry.etopo()
        r, c = round((north - n) * k), round((w - west) * k)
        g = g[r : r + round((n - s) * k), c : c + round((e - w) * k)]
        write(name, g, 1, {"what": what, "west": w, "south": s, "east": e, "north": n, "cellArcSeconds": 3600 // k,
                           "registration": "values are those of cells; the first cell begins at the north-west corner", "credits": [credit]})


if __name__ == "__main__":
    main()
