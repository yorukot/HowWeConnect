"""Outlines of glaciers, lakes, vegetation zones and rocks around the cabin in the mountains, in metres.

A section of 12 × 12 km in the northern Selkirk Mountains. Frame: x east, z south, origin in the middle of
the section at 51.610 N, 117.940 W. The shapes are cut to the section, simplified and rounded to metres.

Source: layers FWA_GLACIERS_POLY, FWA_LAKES_POLY, BEC_BIOGEOCLIMATIC_POLY and GEOL_BEDROCK_UNIT_POLY_SVW,
Government of British Columbia, Open Government Licence - British Columbia.
Writes: data/raw/remote/terrain-outlines.json, read by scripts/assets/build_mountain.py
Run:    .venv/bin/python scripts/data/fetch_bc_terrain.py

Each layer is downloaded once to data/raw/cache/bc-terrain, which is not committed. The file in the
repository was made on 2026-12-16 by a first version of this script, with the same requests and the same
steps. The download has not been run in this form.
"""

import json
import math
import pathlib
import urllib.parse
import urllib.request

import numpy as np
from shapely.geometry import box, shape
from shapely.ops import transform

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache/bc-terrain"
OUT = ROOT / "data/raw/remote/terrain-outlines.json"
RETRIEVED = "2026-12-16"  # change it with a new download

CENTRE = (51.610, -117.940)
CABIN = (51.5978, -117.9525)
HALF = 6000  # metres from the middle of the section to its edge
REACH = 9500  # metres around the cabin in which shapes are asked for
DEGREE = 111195.08  # metres
SMALLEST = 400  # square metres


def rock(p):
    return f"{p.get('ROCK_TYPE_DESCRIPTION') or p.get('ROCK_TYPE')} ({str(p.get('ORIGINAL_DESCRIPTION') or '')[:90]})"


#: name: layer, how far a simplified outline may lie from the mapped one in metres, what a shape is called
LAYERS = {
    "glaciers": ("WHSE_BASEMAPPING.FWA_GLACIERS_POLY", 15, lambda p: "glacier"),
    "lakes": ("WHSE_BASEMAPPING.FWA_LAKES_POLY", 5, lambda p: "lake"),
    "vegetation": (
        "WHSE_FOREST_VEGETATION.BEC_BIOGEOCLIMATIC_POLY",
        25,
        lambda p: f"{p['MAP_LABEL']}: {p['ZONE_NAME']}, {p['SUBZONE_NAME']}",
    ),
    "rocks": ("WHSE_MINERAL_TENURE.GEOL_BEDROCK_UNIT_POLY_SVW", 25, rock),
}


def albers(lat, lon):
    """BC Albers (EPSG:3005), in which the service measures distances: metres east and north."""
    a, e2 = 6378137.0, 0.00669438002290
    e, r = math.sqrt(e2), math.radians

    def m(p):
        return math.cos(p) / math.sqrt(1 - e2 * math.sin(p) ** 2)

    def q(p):
        s = math.sin(p)
        return (1 - e2) * (s / (1 - e2 * s**2) - math.log((1 - e * s) / (1 + e * s)) / (2 * e))

    first, second, origin = r(50), r(58.5), r(45)
    n = (m(first) ** 2 - m(second) ** 2) / (q(second) - q(first))
    c = m(first) ** 2 + n * q(first)

    def rho(p):
        return a * math.sqrt(c - n * q(p)) / n

    turn = n * (r(lon) - r(-126))
    return 1_000_000 + rho(r(lat)) * math.sin(turn), rho(origin) - rho(r(lat)) * math.cos(turn)


def features(name):
    """The shapes of one layer near the cabin, as GeoJSON features."""
    layer = LAYERS[name][0]
    path = CACHE / f"{name}.json"
    if not path.exists():
        x, y = albers(*CABIN)
        query = urllib.parse.urlencode({
            "service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeName": f"pub:{layer}",
            "outputFormat": "application/json", "srsName": "EPSG:4326", "count": "2000",
            "CQL_FILTER": f"DWITHIN(GEOMETRY,POINT({x} {y}),{REACH},meters)"})
        request = urllib.request.Request(f"https://openmaps.gov.bc.ca/geo/pub/{layer}/ows?{query}", headers={"User-Agent": "internet-research/1.0"})
        data = urllib.request.urlopen(request, timeout=90).read()
        json.loads(data)  # a message of failure is no JSON and must not be kept
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return json.loads(path.read_text())["features"]


def local(x, y, z=None):
    """Degrees to metres east and south of the middle, whichever of the two comes first."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    lat, lon = np.where(np.abs(x) < 60, x, y), np.where(np.abs(x) < 60, y, x)
    return (lon - CENTRE[1]) * DEGREE * math.cos(math.radians(CENTRE[0])), -(lat - CENTRE[0]) * DEGREE


def ring(line):
    return [[round(a), round(b)] for a, b in line.coords]


def outlines(shapes, tolerance, kind):
    """The parts of some features inside the section: what they are, hectares, outer ring and holes."""
    section, out = box(-HALF, -HALF, HALF, HALF), []
    for f in shapes:
        cut = transform(local, shape(f["geometry"])).buffer(0).intersection(section).simplify(tolerance)
        for p in getattr(cut, "geoms", [cut]):
            if p.geom_type == "Polygon" and p.area > SMALLEST:
                out.append({"kind": kind(f["properties"]), "area_ha": round(p.area / 1e4, 1), "ring": ring(p.exterior), "holes": [ring(h) for h in p.interiors]})
    return out


def write(path, found):
    """One line for each shape, so that a change can be read."""
    x, z = local(CABIN[1], CABIN[0])
    head = {
        "title": "Section of terrain around the cabin for Part 06: outlines in metres",
        "retrieved": RETRIEVED,
        "state": "Complete. Written by scripts/data/fetch_bc_terrain.py.",
        "source": "bc-data-catalogue",
        "conventions": [
            "source is an id in data/sources/remote-places.json.",
            "Frame: x east, z south, metres. Origin at 51.610 N, 117.940 W. Half width of the section 6,000 m.",
            "The glaciers come from older base maps. The ice is smaller today.",
        ],
        "license": "Open Government Licence - British Columbia",
        "attribution": "Contains information licensed under the Open Government Licence - British Columbia.",
        "layers": {name: layer.split(".")[1] for name, (layer, *_) in LAYERS.items()},
        "site": [round(float(x)), round(float(z))],
    }
    text = json.dumps(head, indent="\t", ensure_ascii=False)[:-2]
    for name in LAYERS:
        rows = ",\n".join("\t\t" + json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in found[name])
        text += f',\n\t"{name}": [\n{rows}\n\t]'
    path.write_text(text + "\n}\n")


def main():
    found = {name: outlines(features(name), tolerance, kind) for name, (_, tolerance, kind) in LAYERS.items()}
    write(OUT, found)
    print(f"{OUT.relative_to(ROOT)}: {', '.join(f'{len(v)} {k}' for k, v in found.items())}, {OUT.stat().st_size / 1024:.0f} kB")


if __name__ == "__main__":
    main()
