"""The country map of Part 08 ("atlas") and the numbers of Scene 02, "How fast is your Internet?".

Reads only processed tables of the research (nothing is fetched, no number is typed in here):
  data/processed/part-08/geography/admin0-50m.geojson    Natural Earth 1:50m admin-0, public domain
  data/processed/part-08/performance/countries.csv       Ookla open data 2026 Q3, CC BY-NC-SA 4.0
  data/processed/part-08/performance/global.json         the same: totals, coverage, attribution
  data/processed/part-08/performance/download-100gb.csv  the idealised 100 GB experiment
  data/processed/part-08/performance/mlab-countries.csv  M-Lab NDT, CC0 (cross-check, notes only)

Writes:
  static/data/divide/atlas/regions-2048.webp, regions-4096.webp
      Which country each point of the Earth belongs to: an equirectangular raster (row 0 at 90°N,
      column 0 at 180°W) of 8-bit region numbers, 0 for the sea. Lossless WebP, grey.
  static/data/divide/atlas/regions.json
      Region number -> key (ISO 3166-1 alpha-3, or Natural Earth's code where there is none), the
      alpha-2 code where known (for the browser's names of countries), and Natural Earth's English name.
  static/data/divide/atlas/speed-<network>-<metric>.json
      One layer of the atlas each (src/lib/divide/atlas.ts says what a layer is). Derived from Ookla's
      open data, so under CC BY-NC-SA 4.0, with the attribution text: both in its header.
  src/lib/data/divide-speed.json
      Every number that the text of Scene 02 says, each with the ids of its sources.

Run:  .venv/bin/python -I scripts/part-08/build_speed_atlas.py
"""

import csv
import io
import json
import math
import pathlib
import statistics

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[2]
PERF = ROOT / "data/processed/part-08/performance"
GEO = ROOT / "data/processed/part-08/geography/admin0-50m.geojson"
OUT = ROOT / "static/data/divide/atlas"
SITE = ROOT / "src/lib/data/divide-speed.json"

FIXED, MOBILE = "ookla-open-data-2026q3-fixed", "ookla-open-data-2026q3-mobile"
MLAB = "mlab-monthly-stats-2026q3"
SHAPES = "natural-earth-admin0-50m"
LICENSE = "CC BY-NC-SA 4.0"
LICENSE_URL = "https://creativecommons.org/licenses/by-nc-sa/4.0/"

# The colour scale chosen for Scene 02: logarithmic, one class per doubling.
STOPS = [25, 50, 100, 200, 400]
LATENCY_STOPS = [5, 10, 20, 40, 80]
# Countries named in the text of the scene, besides the five of the experiment.
NAMED = ["TWN", "USA", "BRA", "IND", "NGA", "DEU", "JPN", "KOR", "SGP", "AFG"]
RACE_ORDER = ["USA", "BRA", "NGA", "IND", "TWN"]  # west to east, as they stand in the picture
FILE_BYTES = 100 * 10**9
SIZES = [(2048, 1024), (4096, 2048)]

# ── Colours ─────────────────────────────────────────────────────────────────
# Built from the colours of the site (src/lib/engine/palette.ts): paper, ink, the blue of data
# (#2454e6) and, for delays, the restrained orange (#eb693d). On paper more is darker; in the dark of
# space more is lighter. Every ramp is checked below: lightness rises in even steps in one direction,
# and neighbouring classes stay apart for people with any of the three kinds of colour blindness.
RAMPS = {
    "speed": {
        "paper": ["#d3dcf5", "#a9bbef", "#7e98e9", "#5176e6", "#2454e6", "#1b318f"],
        "night": ["#2a3566", "#3b4f9c", "#5170d0", "#7a95f4", "#a9bcff", "#dbe3ff"],
    },
    "latency": {
        "paper": ["#f6dccb", "#f2b896", "#ee9165", "#eb693d", "#b94a24", "#7a2e14"],
        "night": ["#5a2a17", "#8a3d1f", "#c0552b", "#eb693d", "#f39a74", "#f9cdb6"],
    },
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(h):
    return [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]


def lab(linear):
    """CIE L*a*b* (D65) of a linear sRGB colour."""
    r, g, b = linear
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 216 / 24389 else (24389 / 27 * t + 16) / 116
    fx, fy, fz = f(x), f(y), f(z)
    return 116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)


# Machado, Oliveira and Fernandes (2009), severity 1.0, on linear sRGB.
CVD = {
    "protan": [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    "deutan": [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
    "tritan": [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
}


def simulate(linear, m):
    return [max(0.0, min(1.0, sum(m[i][k] * linear[k] for k in range(3)))) for i in range(3)]


def check_ramp(name, colours, rising):
    """Lightness monotonic with steps of at least 7 L*, and at least 9 ΔE between neighbours for
    normal vision and each simulated deficiency. Returns what was measured, for the record."""
    linear = [[srgb_to_linear(c) for c in hex_rgb(h)] for h in colours]
    lightness = [lab(c)[0] for c in linear]
    steps = [b - a for a, b in zip(lightness, lightness[1:])]
    if not rising:
        steps = [-s for s in steps]
    assert min(steps) >= 7, (name, [round(x, 1) for x in lightness])
    worst = {}
    for vision, m in [("normal", None), *CVD.items()]:
        seen = [lab(c if m is None else simulate(c, m)) for c in linear]
        gaps = [math.dist(a, b) for a, b in zip(seen, seen[1:])]
        worst[vision] = round(min(gaps), 1)
        assert min(gaps) >= 9, (name, vision, gaps)
    return {"lightness": [round(x, 1) for x in lightness], "leastDeltaE": worst}


# ── Regions ─────────────────────────────────────────────────────────────────

#: Shapes that Natural Earth codes with ISO 3166-1 and that the speed tests count on their own.
OWN_CODE = {"ALD": "ALA", "NFK": "NFK"}
#: Alpha-2 codes of regions that M-Lab's table does not list (ISO 3166-1).
ISO2_MORE = {"PRK": "KP", "ESH": "EH", "ATF": "TF", "HMD": "HM", "ALA": "AX", "NFK": "NF"}


def ring_area(ring):
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]))) / 2


def regions():
    """Natural Earth's shapes, joined by the code under which our tables count them."""
    features = json.loads(GEO.read_text())["features"]
    iso2 = dict(ISO2_MORE)
    with open(PERF / "mlab-countries.csv") as f:
        for row in csv.DictReader(f):
            iso2[row["iso3"]] = row["iso2"]
    keys, shapes = [], []
    for feature in features:
        p = feature["properties"]
        # Somaliland counts with Somalia, Northern Cyprus with Cyprus, and the Australian Indian Ocean
        # territories and Ashmore and Cartier with Australia (admin0-codes.csv), so they are one
        # region each: same colour, and no border between them. Åland and Norfolk Island have codes of
        # their own, under which Ookla counts them; a layer from tables that count them with Finland
        # and Australia gives them those values.
        key = OWN_CODE.get(p["ne"]) or p["iso3"] or p["ne"]
        if key not in keys:
            keys.append(key)
        geometry = feature["geometry"]
        polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
        for polygon in polygons:
            shapes.append((ring_area(polygon[0]), keys.index(key) + 1, polygon))
    assert len(keys) < 255
    region = lambda p: OWN_CODE.get(p["ne"]) or p["iso3"] or p["ne"]
    names = {region(f["properties"]): f["properties"]["name"] for f in features}
    # The main shape gives the name: Somalia, not Somaliland.
    for f in features:
        p = f["properties"]
        if p["iso3"] == p["ne"]:
            names[p["iso3"]] = p["name"]
    table = [{"key": k, "iso2": iso2.get(k), "name": names[k]} for k in keys]
    # Large shapes first, so that a country inside another one (Lesotho, San Marino) is drawn last.
    shapes.sort(key=lambda s: -s[0])
    return table, shapes


def rasterize(shapes, width, height):
    image = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(image)
    px = lambda ring: [((lon + 180) / 360 * width, (90 - lat) / 180 * height) for lon, lat in ring]
    for _, index, polygon in shapes:
        draw.polygon(px(polygon[0]), fill=index)
        for hole in polygon[1:]:
            draw.polygon(px(hole), fill=0)
    # A country too small for one pixel still gets its middle one, so that it can be found.
    present = {i for i, n in enumerate(image.histogram()) if n}
    for _, index, polygon in shapes:
        if index in present:
            continue
        ring = polygon[0]
        lon = sum(c[0] for c in ring) / len(ring)
        lat = sum(c[1] for c in ring) / len(ring)
        x = min(width - 1, int((lon + 180) / 360 * width))
        y = min(height - 1, int((90 - lat) / 180 * height))
        if image.getpixel((x, y)) == 0:
            image.putpixel((x, y), index)
            present.add(index)
    return image


def webp(image):
    out = io.BytesIO()
    image.convert("RGB").save(out, "WEBP", lossless=True, quality=100, method=6, exact=True)
    data = out.getvalue()
    back = Image.open(io.BytesIO(data)).convert("RGB").split()[0]
    assert back.tobytes() == image.tobytes(), "lossless WebP changed the raster"
    return data


# ── Tables ──────────────────────────────────────────────────────────────────


def read_countries():
    rows = {}
    with open(PERF / "countries.csv") as f:
        for row in csv.DictReader(f):
            rows[(row["iso3"], row["metric"], row["statistic"])] = row
    return rows


STATE = {"measured": "measured", "low_sample": "few", "not_covered": "none", "no_data": "none"}


def layer(rows, keys, network, metric, statistic, global_):
    source = FIXED if network == "fixed" else MOBILE
    values, states = {}, {}
    for key in keys:
        row = rows.get((key, f"{network}_{metric}", statistic))
        if row is None:
            values[key], states[key] = None, "none"
            continue
        state = STATE[row["status"]]
        value = float(row["value"]) if row["value"] else None
        assert state != "measured" or value is not None, row
        values[key], states[key] = (None if state == "none" else value), state
    latency = metric == "latency"
    ramp = RAMPS["latency" if latency else "speed"]
    return {
        "id": f"speed-{network}-{metric}",
        "license": LICENSE,
        "licenseUrl": LICENSE_URL,
        "attribution": global_["attribution"],
        "derivedFrom": [source, SHAPES],
        "period": global_["period"],
        "periodDates": global_["period_dates"],
        "statistic": statistic,
        "unit": "ms" if latency else "Mbps",
        "scale": {
            "kind": "log",
            "stops": LATENCY_STOPS if latency else STOPS,
            "colours": ramp,
            # Which end of the scale is darker on paper: more of the quantity.
            "more": "darker-on-paper",
        },
        "legend": {
            "title": f"atlas.speed.{network}.{metric}",
            "unit": "unit.milliseconds" if latency else "unit.megabits",
            "few": "atlas.few",
            "none": "atlas.none",
            "note": "atlas.speed.note",
        },
        "minimumTests": global_["low_sample_tests"],
        "values": values,
        "states": states,
    }


def classes(values, stops):
    counts = [0] * (len(stops) + 1)
    for v in values:
        counts[sum(v >= s for s in stops)] += 1
    return counts


def spearman(xs, ys):
    def ranks(v):
        order = sorted(range(len(v)), key=lambda i: v[i])
        r = [0.0] * len(v)
        i = 0
        while i < len(order):
            j = i
            while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
                j += 1
            for k in range(i, j + 1):
                r[order[k]] = (i + j) / 2
            i = j + 1
        return r

    a, b = ranks(xs), ranks(ys)
    ma, mb = statistics.mean(a), statistics.mean(b)
    cov = sum((x - ma) * (y - mb) for x, y in zip(a, b))
    return cov / math.sqrt(sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b))


def cross_check(rows):
    """Ookla against M-Lab, as in research/part-08/internet-performance.md: countries measured by Ookla
    with at least 1,000 NDT tests in each of the three months; M-Lab's value is the median of its three
    monthly medians. Spearman's rank correlation and the median ratio of Ookla to M-Lab."""
    monthly = {}
    with open(PERF / "mlab-countries.csv") as f:
        for row in csv.DictReader(f):
            if row["statistic"] != "p50" or not row["value"]:
                continue
            monthly.setdefault((row["iso3"], row["metric"]), []).append((float(row["value"]), int(row["tests"])))
    out = {}
    for metric in ("download", "upload"):
        xs, ys = [], []
        for (iso3, m), months in sorted(monthly.items()):
            ookla = rows.get((iso3, f"fixed_{metric}", "mean_of_tests"))
            if m != metric or len(months) != 3 or min(t for _, t in months) < 1000:
                continue
            if not ookla or ookla["status"] != "measured":
                continue
            xs.append(float(ookla["value"]))
            ys.append(statistics.median(v for v, _ in months))
        out[metric] = {
            "countries": len(xs),
            "spearman": round(spearman(xs, ys), 2),
            "ratio": round(statistics.median(x / y for x, y in zip(xs, ys)), 1),
        }
    return out


def figure(value, *sources, **more):
    return {"value": value, "sources": list(sources), **more}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    table, shapes = regions()
    keys = [r["key"] for r in table]
    sizes = {}
    for width, height in SIZES:
        data = webp(rasterize(shapes, width, height))
        path = OUT / f"regions-{width}.webp"
        path.write_bytes(data)
        sizes[path.name] = len(data)
    (OUT / "regions.json").write_text(
        json.dumps(
            {
                "about": "Region numbers of regions-<width>.webp: entry i is number i + 1; 0 is the sea. Row 0 is 90°N, column 0 is 180°W.",
                "license": "Public domain (Natural Earth)",
                "source": SHAPES,
                "sizes": [list(s) for s in SIZES],
                "regions": table,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + "\n"
    )

    rows = read_countries()
    global_ = json.loads((PERF / "global.json").read_text())
    measured_record = {}
    for network in ("fixed", "mobile"):
        for metric in ("download", "upload", "latency"):
            statistic = "test_weighted_median_of_tile_means" if metric == "latency" else "mean_of_tests"
            data = layer(rows, keys, network, metric, statistic, global_)
            path = OUT / f"{data['id']}.json"
            path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
            sizes[path.name] = path.stat().st_size
            measured_record[data["id"]] = sum(s == "measured" for s in data["states"].values())

    ramps = {
        f"{kind}.{look}": check_ramp(f"{kind}.{look}", colours, rising=look == "night")
        for kind, both in RAMPS.items()
        for look, colours in both.items()
    }

    def value(iso3, metric, statistic="mean_of_tests"):
        row = rows[(iso3, metric, statistic)]
        assert row["status"] == "measured", row
        return float(row["value"])

    def measured(metric):
        return {
            iso3: float(r["value"])
            for (iso3, m, s), r in rows.items()
            if m == metric and s == "mean_of_tests" and r["status"] == "measured"
        }

    fixed, mobile = measured("fixed_download"), measured("mobile_download")
    both = sorted(set(fixed) & set(mobile))
    faster = [c for c in both if mobile[c] > fixed[c]]
    share = lambda net: statistics.median(
        v / measured(f"{net}_download")[c] for c, v in measured(f"{net}_upload").items()
    )

    countries = {}
    for iso3 in NAMED:
        countries[iso3] = {
            "fixedDownload": figure(value(iso3, "fixed_download"), FIXED),
            "mobileDownload": figure(value(iso3, "mobile_download"), MOBILE),
            "fixedUpload": figure(value(iso3, "fixed_upload"), FIXED),
            # Latency: the test-weighted median of the tile means, as research B advises.
            "fixedLatency": figure(value(iso3, "fixed_latency", "test_weighted_median_of_tile_means"), FIXED),
            "fixedTests": int(rows[(iso3, "fixed_download", "mean_of_tests")]["tests"]),
        }

    race = []
    with open(PERF / "download-100gb.csv") as f:
        experiment = [r for r in csv.DictReader(f) if r["role"] == "primary" and r["statistic"] == "mean_of_tests"]
    assert [r["iso3"] for r in experiment] == ["TWN", "USA", "BRA", "IND", "NGA"]
    for iso3 in RACE_ORDER:
        r = next(x for x in experiment if x["iso3"] == iso3)
        mbps = float(r["fixed_download_mbps"])
        assert mbps == value(iso3, "fixed_download"), iso3
        seconds = int(r["file_bytes"]) * 8 / (mbps * 10**6)
        assert abs(seconds - float(r["seconds"])) < 0.051, (iso3, seconds, r["seconds"])
        race.append({"iso3": iso3, "mbps": mbps, "seconds": seconds, "tests": int(r["tests"]), "sources": [r["source_id"]]})

    check = cross_check(rows)
    status = global_["countries_by_status"]
    median = global_["median_of_country_values"]
    site = {
        "about": "Numbers of Part 08, Scene 02, written by scripts/part-08/build_speed_atlas.py. Do not edit.",
        "license": f"{LICENSE} (derived from Ookla open data)",
        "attribution": global_["attribution"],
        "period": global_["period"],
        "periodDates": global_["period_dates"],
        "sources": {"fixed": FIXED, "mobile": MOBILE, "shapes": SHAPES, "mlab": MLAB},
        "stops": STOPS,
        "latencyStops": LATENCY_STOPS,
        "classes": {
            "fixed": classes(fixed.values(), STOPS),
            "mobile": classes(mobile.values(), STOPS),
            "fixedUpload": classes(measured("fixed_upload").values(), STOPS),
        },
        "minimumTests": global_["low_sample_tests"],
        "coverage": {
            net: {
                "measured": status[net]["measured"],
                "few": status[net]["low_sample"],
                "notCovered": status[net]["not_covered"],
                "noData": status[net]["no_data"],
                "sources": [FIXED if net == "fixed" else MOBILE],
            }
            for net in ("fixed", "mobile")
        },
        "tests": {
            "fixed": figure(global_["world_all_tests"]["fixed"]["tests"], FIXED),
            "mobile": figure(global_["world_all_tests"]["mobile"]["tests"], MOBILE),
        },
        "medianOfCountries": {
            "fixed": figure(
                median["fixed"]["download"]["mean_of_tests"]["value"],
                FIXED,
                countries=median["fixed"]["download"]["mean_of_tests"]["countries"],
                kind="calculated",
            ),
            "mobile": figure(
                median["mobile"]["download"]["mean_of_tests"]["value"],
                MOBILE,
                countries=median["mobile"]["download"]["mean_of_tests"]["countries"],
                kind="calculated",
            ),
        },
        "spread": {
            "fixed": figure([min(fixed.values()), max(fixed.values())], FIXED, kind="calculated"),
        },
        "mobileFaster": figure(len(faster), FIXED, MOBILE, of=len(both), kind="calculated"),
        "uploadShare": {
            "fixed": figure(round(share("fixed"), 3), FIXED, kind="calculated"),
            "mobile": figure(round(share("mobile"), 3), MOBILE, kind="calculated"),
        },
        "countries": countries,
        "race": {"fileBytes": FILE_BYTES, "rows": race, "kind": "calculated"},
        "mlab": {**check, "sources": [FIXED, MLAB], "kind": "calculated"},
        "notCovered": global_["not_covered"],
        "colourCheck": ramps,
        "measuredByLayer": measured_record,
    }
    # The numbers that research B published, which this script must reproduce.
    assert site["classes"]["fixed"] == [5, 21, 53, 50, 70, 6], site["classes"]["fixed"]
    assert (len(faster), len(both)) == (48, 164)
    assert round(share("fixed"), 2) == 0.55 and round(share("mobile"), 2) == 0.20
    assert check["download"] == {"countries": 155, "spearman": 0.8, "ratio": 4.5}, check
    SITE.write_text(json.dumps(site, ensure_ascii=False, indent="\t") + "\n")
    sizes[SITE.name] = SITE.stat().st_size
    sizes["regions.json"] = (OUT / "regions.json").stat().st_size
    for name, size in sorted(sizes.items()):
        print(f"{name:34} {size:>9,} bytes")
    for name, measuredRamp in ramps.items():
        print(name, measuredRamp)


if __name__ == "__main__":
    main()
