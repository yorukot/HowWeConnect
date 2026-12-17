"""Country-level fixed and mobile Internet performance for Part 08, from Ookla's open data.

Source: "Speedtest by Ookla Global Fixed and Mobile Network Performance Maps" on the AWS open data
registry, one quarter (2026 Q3, 1 July to 30 September 2026). Licence CC BY-NC-SA 4.0. Every tile of
about 610 m (web mercator zoom 16) holds the mean download, upload and latency of the tests in it, the
number of tests and the number of devices. Only tests from the Speedtest apps for Android and iOS with
a GPS-quality location are in the data. "Fixed" means tests over Wi-Fi or Ethernet, "mobile" tests over
a cellular connection.

Countries: Natural Earth 1:10m admin-0 countries (public domain). A tile belongs to the country whose
polygon contains its centre; a centre outside every polygon goes to the nearest country within
COAST_MAX_DEG degrees, else it stays unassigned (sea, ships, aircraft). Units of Natural Earth without
an ISO code are joined to an ISO country where ISO 3166 does so (NE_EXTRA); the others are left out.

Two statistics per country, both written:
- mean_of_tests: sum(tile mean x tests) / sum(tests). Because a tile mean is the mean of its tests,
  this is exactly the mean of all tests in the country (apart from rounding to whole kbps).
- test_weighted_median_of_tile_means: the tile mean at which half of the country's tests lie in
  tiles with a lower mean. It is not the median of the tests, which the tiles cannot give.

Inputs, downloaded with --fetch into .work/part-08/performance/ (git-ignored, about 560 MB):
  ookla-2026q3-fixed/2026-07-01_performance_fixed_tiles.zip
  ookla-2026q3-mobile/2026-07-01_performance_mobile_tiles.zip
  natural-earth/ne_10m_admin_0_countries.geojson
Outputs:
  data/processed/part-08/performance/countries.csv      one row per country, metric and statistic
  data/processed/part-08/performance/global.json        all tests of the quarter, coverage of the join
  data/processed/part-08/performance/download-100gb.csv the idealised 100 GB experiment

Run:  .venv/bin/python -I scripts/part-08/prepare_performance.py --fetch   download what is missing
      .venv/bin/python -I scripts/part-08/prepare_performance.py           aggregate
"""

import argparse
import csv
import datetime
import hashlib
import json
import pathlib
import struct
import sys
import urllib.request
import zipfile

import numpy as np
import shapely

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-08/performance"
OUT = ROOT / "data/processed/part-08/performance"
AGENT = "internet-research/1.0"

YEAR, QUARTER, START = 2026, 3, "2026-07-01"
PERIOD = "2026-Q3"
S3 = "https://ookla-open-data.s3.amazonaws.com/shapefiles/performance/type={t}/year={y}/quarter={q}/{d}_performance_{t}_tiles.zip"
NE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson"

KINDS = ("fixed", "mobile")
SOURCE = {"fixed": "ookla-open-data-2026q3-fixed", "mobile": "ookla-open-data-2026q3-mobile"}
FILES = {
    **{
        kind: (
            WORK / f"ookla-{YEAR}q{QUARTER}-{kind}" / f"{START}_performance_{kind}_tiles.zip",
            S3.format(t=kind, y=YEAR, q=QUARTER, d=START),
        )
        for kind in KINDS
    },
    "countries": (WORK / "natural-earth/ne_10m_admin_0_countries.geojson", NE_URL),
}

COAST_MAX_DEG = 0.05  # about 5 km at the equator: tiles on piers, beaches and small islets
LOW_SAMPLE_TESTS = 1000  # fewer tests in the quarter: value kept, marked low_sample
# Countries that the release does not cover. Each has fewer than 75 fixed tests per million inhabitants
# (median of all countries: about 16,000), and all of its tests (mobile in Russia: 97 percent) lie in
# tiles within 0.1 degree of another country, so they are tests of border tiles, not of the country. Ookla's README says that
# "supported regions have been updated" on 2026-04-16 and names no country. Value left empty.
NOT_COVERED = {"CUB", "PRK", "IRN", "RUS", "BLR", "SYR"}
# Natural Earth units without an ISO 3166 alpha-3 code, joined as ISO 3166 counts them.
# Kosovo has no ISO code; XKX is the user-assigned code used by the World Bank and the EU.
NE_EXTRA = {"SOL": "SOM", "CYN": "CYP", "CNM": "CYP", "KOS": "XKX"}

# The 100 GB experiment of SPEC section 9.4 (decimal units)
FILE_BYTES = 100 * 10**9
# Rule and reasons in research/part-08/internet-performance.md. Alternates are written too.
EXPERIMENT = {"TWN": "primary", "USA": "primary", "BRA": "primary", "IND": "primary", "NGA": "primary",
              "DEU": "alternate", "JPN": "alternate", "IDN": "alternate", "EGY": "alternate", "PAK": "alternate"}
SPEC_TABLE = {  # Mbps: idealised duration in SPEC section 9.4
    1000: "13 minutes 20 seconds",
    500: "26 minutes 40 seconds",
    100: "2 hours 13 minutes 20 seconds",
    10: "22 hours 13 minutes 20 seconds",
    1: "9 days 6 hours 13 minutes 20 seconds",
}


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def fetch():
    """Downloads each missing file once and records it in WORK/manifest.json."""
    manifest_path = WORK / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    for key, (path, url) in FILES.items():
        if path.exists() and key in manifest:
            continue
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            print("download", url, file=sys.stderr)
            request = urllib.request.Request(url, headers={"User-Agent": AGENT})
            with urllib.request.urlopen(request, timeout=120) as response, open(path, "wb") as f:
                if response.status != 200:
                    sys.exit(f"stopped: {url} answered {response.status}")
                while block := response.read(1 << 20):
                    f.write(block)
        modified = datetime.datetime.fromtimestamp(path.stat().st_mtime, datetime.timezone.utc)
        manifest[key] = {
            "url": url,
            "file": str(path.relative_to(ROOT)),
            "retrieved": modified.isoformat(timespec="seconds"),
            "bytes": path.stat().st_size,
            "sha256": sha256(path),
        }
        manifest_path.write_text(json.dumps(manifest, indent=1) + "\n")


def read_tiles(kind):
    """Reads the dBase table of the shapefile straight from the zip, in blocks; the geometry is not
    needed because the table holds the tile centre (tile_x, tile_y)."""
    path = FILES[kind][0]
    with zipfile.ZipFile(path) as archive:
        name = next(n for n in archive.namelist() if n.endswith(".dbf"))
        with archive.open(name) as f:
            head = f.read(32)
            count = struct.unpack("<I", head[4:8])[0]
            header_length, record_length = struct.unpack("<HH", head[8:12])
            descriptors = f.read(header_length - 32)
            fields = [("deleted", "S1")]
            for i in range(0, len(descriptors) - 1, 32):
                d = descriptors[i : i + 32]
                if d[0] == 0x0D:
                    break
                fields.append((d[:11].split(b"\0")[0].decode(), f"S{d[16]}"))
            dtype = np.dtype(fields)
            assert dtype.itemsize == record_length, (dtype.itemsize, record_length)
            wanted = {"tile_x": float, "tile_y": float, "avg_d_kbps": float, "avg_u_kbps": float,
                      "avg_lat_ms": float, "tests": float, "devices": float}
            columns = {k: [] for k in wanted}
            remaining = count
            while remaining:
                n = min(remaining, 500_000)
                block = np.frombuffer(f.read(n * record_length), dtype=dtype)
                assert len(block) == n
                keep = block["deleted"] == b" "
                for k in wanted:
                    raw = np.char.strip(block[k][keep])
                    raw = np.where(raw == b"", b"nan", raw)
                    columns[k].append(raw.astype(np.float64))
                remaining -= n
    tiles = {k: np.concatenate(v) for k, v in columns.items()}
    tiles["records"] = count
    return tiles


def load_countries():
    data = json.loads(FILES["countries"][0].read_text())
    units = []
    for feature in data["features"]:
        p = feature["properties"]
        code = p["ISO_A3_EH"] if p["ISO_A3_EH"] != "-99" else NE_EXTRA.get(p["ADM0_A3"])
        if code is None:
            continue
        units.append((code, p["ADM0_A3"], p["NAME_LONG"], shapely.geometry.shape(feature["geometry"])))
    return units


def assign(x, y, units):
    """Index into units for every tile centre, -1 where none. Second array: True where the tile was
    joined to the nearest country (outside every polygon)."""
    index = np.full(len(x), -1, dtype=np.int32)
    for i, (_, _, _, geometry) in enumerate(units):
        shapely.prepare(geometry)
        west, south, east, north = geometry.bounds
        candidates = np.flatnonzero((x >= west) & (x <= east) & (y >= south) & (y <= north) & (index < 0))
        if len(candidates):
            inside = shapely.contains_xy(geometry, x[candidates], y[candidates])
            index[candidates[inside]] = i
    outside = np.flatnonzero(index < 0)
    tree = shapely.STRtree([u[3] for u in units])
    points = shapely.points(x[outside], y[outside])
    pairs = tree.query_nearest(points, max_distance=COAST_MAX_DEG, all_matches=False)
    index[outside[pairs[0]]] = pairs[1]
    nearest = np.zeros(len(x), dtype=bool)
    nearest[outside[pairs[0]]] = True
    return index, nearest


def weighted_median(values, weights):
    order = np.argsort(values, kind="stable")
    cumulative = np.cumsum(weights[order])
    return float(values[order][np.searchsorted(cumulative, cumulative[-1] / 2)])


def aggregate(tiles, codes):
    """Per ISO code: tests, tiles and both statistics of download, upload and latency."""
    result = {}
    order = np.argsort(codes, kind="stable")
    sorted_codes = codes[order]
    starts = np.flatnonzero(np.r_[True, sorted_codes[1:] != sorted_codes[:-1]])
    ends = np.r_[starts[1:], len(order)]
    for start, end in zip(starts, ends):
        code = sorted_codes[start]
        if code == "":
            continue
        rows = order[start:end]
        tests = tiles["tests"][rows]
        entry = {"tests": int(tests.sum()), "tiles": int(len(rows))}
        for metric, column, scale in (("download", "avg_d_kbps", 1e-3), ("upload", "avg_u_kbps", 1e-3),
                                      ("latency", "avg_lat_ms", 1.0)):
            values = tiles[column][rows] * scale
            ok = np.isfinite(values)
            entry[metric] = {
                "mean_of_tests": float((values[ok] * tests[ok]).sum() / tests[ok].sum()),
                "test_weighted_median_of_tile_means": weighted_median(values[ok], tests[ok]),
            }
        result[code] = entry
    return result


def duration(mbps):
    """Idealised download time of FILE_BYTES at mbps (decimal units), in seconds."""
    return FILE_BYTES * 8 / (mbps * 10**6)


def spoken(seconds):
    seconds = round(seconds)
    parts = []
    for unit, size in (("day", 86400), ("hour", 3600), ("minute", 60), ("second", 1)):
        amount, seconds = divmod(seconds, size)
        if amount:
            parts.append(f"{amount} {unit}{'s' if amount != 1 else ''}")
    return " ".join(parts) or "0 seconds"


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--fetch", action="store_true", help="download missing inputs, then stop")
    args = parser.parse_args()
    if args.fetch:
        fetch()
        return

    for mbps, text in SPEC_TABLE.items():
        assert spoken(duration(mbps)) == text, (mbps, spoken(duration(mbps)), text)

    units = load_countries()
    names = {}
    for code, _, name, _ in units:
        names.setdefault(code, name)
    for code, a3, name, _ in units:  # prefer the name of the unit whose own code is the ISO code
        if code == a3:
            names[code] = name

    stats, world = {}, {}
    for kind in KINDS:
        tiles = read_tiles(kind)
        index, nearest = assign(tiles["tile_x"], tiles["tile_y"], units)
        codes = np.array([u[0] for u in units] + [""], dtype=object)[index]  # index -1 gives ""
        stats[kind] = aggregate(tiles, codes.astype(str))
        tests = tiles["tests"]
        world[kind] = {
            "tiles": int(len(tests)),
            "tests": int(tests.sum()),
            "devices_summed_over_tiles": int(tiles["devices"].sum()),
            "tests_inside_a_country_polygon": int(tests[(index >= 0) & ~nearest].sum()),
            "tests_joined_to_nearest_country": int(tests[nearest].sum()),
            "tests_unassigned": int(tests[index < 0].sum()),
            **{
                metric: {
                    "mean_of_tests": float((tiles[column] * scale * tests).sum() / tests.sum()),
                    "test_weighted_median_of_tile_means": weighted_median(tiles[column] * scale, tests),
                }
                for metric, column, scale in (("download", "avg_d_kbps", 1e-3), ("upload", "avg_u_kbps", 1e-3),
                                              ("latency", "avg_lat_ms", 1.0))
            },
        }
        print(kind, world[kind]["tiles"], "tiles", world[kind]["tests"], "tests", file=sys.stderr)

    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for code in sorted(names):
        for kind in KINDS:
            entry = stats[kind].get(code)
            for metric, unit in (("download", "Mbps"), ("upload", "Mbps"), ("latency", "ms")):
                for statistic in ("mean_of_tests", "test_weighted_median_of_tile_means"):
                    if code in NOT_COVERED:
                        value, status = "", "not_covered"
                        tests, count = (entry["tests"], entry["tiles"]) if entry else (0, 0)
                    elif entry is None:
                        value, status, tests, count = "", "no_data", 0, 0
                    else:
                        value = round(entry[metric][statistic], 2 if unit == "Mbps" else 1)
                        tests, count = entry["tests"], entry["tiles"]
                        status = "low_sample" if tests < LOW_SAMPLE_TESTS else "measured"
                    rows.append({
                        "iso3": code, "name": names[code], "metric": f"{kind}_{metric}", "value": value,
                        "unit": unit, "statistic": statistic, "period": PERIOD, "tests": tests,
                        "tiles": count, "status": status, "source_id": SOURCE[kind],
                    })
    with open(OUT / "countries.csv", "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

    def country_median(kind, metric, statistic):
        values = [e[metric][statistic] for code, e in stats[kind].items()
                  if e["tests"] >= LOW_SAMPLE_TESTS and code not in NOT_COVERED]
        return {"value": float(np.median(values)), "countries": len(values)}

    summary = {
        "period": PERIOD,
        "period_dates": ["2026-07-01", "2026-09-30"],
        "sources": SOURCE,
        "countries_source": "natural-earth-countries",
        "licence": "CC BY-NC-SA 4.0 (derived from Ookla open data; keep the attribution and the licence)",
        "attribution": "Speedtest® by Ookla® Global Fixed and Mobile Network Performance Maps was accessed on "
        "17 December 2026 from AWS (https://registry.opendata.aws/speedtest-global-performance). Based on "
        "How We Connect's analysis of Speedtest® by Ookla® Global Fixed and Mobile Network Performance Maps "
        "for 2026 Q3. Ookla trademarks used under license and reprinted with permission.",
        "low_sample_tests": LOW_SAMPLE_TESTS,
        "coast_max_degrees": COAST_MAX_DEG,
        "world_all_tests": world,
        "median_of_country_values": {
            kind: {
                metric: {s: country_median(kind, metric, s)
                         for s in ("mean_of_tests", "test_weighted_median_of_tile_means")}
                for metric in ("download", "upload", "latency")
            }
            for kind in KINDS
        },
        "countries_with_tiles": {kind: len(stats[kind]) for kind in KINDS},
        "countries_by_status": {
            kind: {status: sum(1 for r in rows if r["metric"] == f"{kind}_download"
                               and r["statistic"] == "mean_of_tests" and r["status"] == status)
                   for status in ("measured", "low_sample", "not_covered", "no_data")}
            for kind in KINDS
        },
        "not_covered": sorted(NOT_COVERED),
        "check_spec_table_9_4": {str(mbps): spoken(duration(mbps)) for mbps in SPEC_TABLE},
        "countries_in_boundaries": len(names),
    }
    (OUT / "global.json").write_text(json.dumps(summary, indent=1) + "\n")

    experiment = []
    for code, role in EXPERIMENT.items():
        entry = stats["fixed"][code]
        for statistic in ("mean_of_tests", "test_weighted_median_of_tile_means"):
            mbps = round(entry["download"][statistic], 2)
            seconds = duration(mbps)
            experiment.append({
                "iso3": code, "name": names[code], "role": role, "statistic": statistic, "fixed_download_mbps": mbps,
                "file_bytes": FILE_BYTES, "seconds": round(seconds, 1), "duration": spoken(seconds),
                "tests": entry["tests"], "period": PERIOD, "source_id": SOURCE["fixed"], "kind": "calculated",
            })
    with open(OUT / "download-100gb.csv", "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(experiment[0]))
        writer.writeheader()
        writer.writerows(experiment)


if __name__ == "__main__":
    main()
