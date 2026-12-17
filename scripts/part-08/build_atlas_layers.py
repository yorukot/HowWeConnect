"""The layers of the Internet Atlas in Explore (Part 08, SPEC 15) that the tour does not make itself.

Reads only processed tables of the research (nothing is fetched, no number is typed in here):
  static/data/divide/atlas/regions.json                   the regions of the atlas (build_speed_atlas.py)
  data/processed/part-08/adoption/country-year.csv        Internet use 1990-2025, World Bank WDI and
                                                          Our World in Data (both CC BY 4.0), with flags
  data/processed/part-08/adoption/taiwan-moda.csv         Taiwan, MODA digital access survey (CC0 1.0)
  data/processed/part-08/divide/country-coverage.csv      3G and 4G coverage, ITU via the World Bank
  data/processed/part-08/addresses/ipv4-countries.csv     IPv4 registered per country (RIR files)
  data/processed/part-08/population/country-year.csv      UN World Population Prospects 2024
  data/processed/part-08/affordability/working-time.csv   working time for mobile data, 8 economies

Writes, in the format of `src/lib/divide/atlas.ts` (`AtlasLayer`), into static/data/divide/atlas/:
  adoption.json             the latest published share of people using the Internet, with its year
  adoption-<year>.json      the published shares of one year, 1990 to 2024 (never interpolated)
  coverage-3g.json, coverage-4g.json   share of people within reach of a 3G or 4G signal, latest year
  ipv4-per-person.json      IPv4 addresses registered to holders in a country, per person
  profile.json              what a country's profile adds: population, the working time for mobile
                            data where it was worked out, and a point inside each region at which
                            the globe is turned to it (the middle of its largest piece of land)

A value that is missing stays missing (state "none"), never 0. Fields that a layer of the atlas does
not otherwise have: `years` (the year of each value), `marks` (values from another kind of source,
named wherever they are shown), `counts` (the registered addresses behind a share per person) and
`notes` (keys whose state has a reason of its own, with the ui key that says it).

Prices and affordability per country are not written: ITU's country price files carry no licence
that allows them to be passed on (research/part-08/pricing.md). Only the working time of the eight
economies that Scene 03 worked out goes into the profile.

Run:  .venv/bin/python -I scripts/part-08/build_atlas_layers.py
"""

import csv
import importlib.util
import json
import math
import pathlib

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parents[2]
DATA = ROOT / "data/processed/part-08"
OUT = ROOT / "static/data/divide/atlas"

SHAPES = "natural-earth-admin0-50m"
CC_BY = ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/")
FIRST, LAST = 1990, 2024
TAIWAN_SOURCE = "moda-digital-access-2025"

# The blue of data (build_speed_atlas.py): on paper more is darker, in the dark of space lighter.
BLUE = {
    "paper": ["#d3dcf5", "#a9bbef", "#7e98e9", "#5176e6", "#2454e6", "#1b318f"],
    "night": ["#2a3566", "#3b4f9c", "#5170d0", "#7a95f4", "#a9bcff", "#dbe3ff"],
}
# Registered addresses are not use, so they are not in the blue of use: the violet of the site
# (#7257d5), mixed with white and black in linear light.
VIOLET = {
    "paper": ["#ebeaf7", "#cec9ed", "#b0a7e4", "#9182dc", "#7257d5", "#503c99"],
    "night": ["#362969", "#4a388e", "#5f49b4", "#8d7ddb", "#beb7e8", "#e6e4f5"],
}

# Shares of people: most countries are above one half, so the classes are finer at the top.
SHARE_STOPS = [20, 40, 60, 75, 90]
COVERAGE_STOPS = [50, 70, 85, 95, 99]
# One class for every factor of about three.
PER_PERSON_STOPS = [0.03, 0.1, 0.3, 1, 3]
# Where most addresses belong to companies registered there, not to the people who live there
# (research/part-08/ipv4-allocation.md, "Do not map Seychelles and Mauritius per person").
REGISTERED_ELSEWHERE = ["SYC", "MUS"]
# Too few people for a share per person to say anything about them, for the same reason.
FEWEST_PEOPLE = 100_000

RIR_FILES = [
    "arin-delegated-extended-2026-12-16",
    "ripencc-delegated-extended-2026-12-16",
    "apnic-delegated-extended-2026-12-16",
    "lacnic-delegated-extended-2026-12-16",
    "afrinic-delegated-extended-2026-12-16",
    "nro-delegated-stats-2026-12-16",
]


def ramp_check():
    """The checks of the colours of the atlas: even steps of lightness, apart for colour blindness."""
    spec = importlib.util.spec_from_file_location("speed_atlas", ROOT / "scripts/part-08/build_speed_atlas.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.check_ramp


def read(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def region_keys():
    return [r["key"] for r in json.loads((OUT / "regions.json").read_text())["regions"]]


def layer(id_, values, states, *, license_, derived, period, statistic, unit, stops, ramp, kind, legend, **more):
    for key, state in states.items():
        assert state in ("measured", "few", "none"), (id_, key, state)
        assert (state == "measured") == (values[key] is not None), (id_, key, state, values[key])
    data = {
        "id": id_,
        "license": license_[0],
        "licenseUrl": license_[1],
        "derivedFrom": derived + [SHAPES],
        "period": period,
        "statistic": statistic,
        "unit": unit,
        "scale": {"kind": kind, "stops": stops, "colours": ramp, "more": "darker-on-paper"},
        "legend": legend,
        "values": values,
        "states": states,
    }
    data.update(more)
    return data


def write(name, data):
    (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


def adoption(keys):
    """The latest published value of each country with its year, and the published values of each year."""
    by_year, latest, sources = {}, {}, set()
    for r in read(DATA / "adoption/country-year.csv"):
        # Interpolated and missing years are never drawn.
        if r["flag"] != "published" or not r["share"]:
            continue
        year, share = int(r["year"]), float(r["share"])
        assert 0 <= share <= 100, r
        by_year.setdefault(year, {})[r["iso3"]] = (share, r["source"])
        if r["iso3"] not in latest or year > latest[r["iso3"]][0]:
            latest[r["iso3"]] = (year, share, r["source"])
        sources.add(r["source"])
    assert "TWN" not in latest
    # Taiwan is in none of these tables. Its own survey asks of nationals aged 12 and older whether they
    # used the Internet in the last three months: not an ITU value, and marked wherever it is shown.
    moda = {int(r["year"]): float(r["used_last_3_months_pct"]) for r in read(DATA / "adoption/taiwan-moda.csv")}
    for year, share in moda.items():
        by_year.setdefault(year, {})["TWN"] = (share, TAIWAN_SOURCE)
    latest["TWN"] = (max(moda), moda[max(moda)], TAIWAN_SOURCE)
    sources.add(TAIWAN_SOURCE)
    assert sources == {"worldbank-internet-users", "owid-internet-share", TAIWAN_SOURCE}, sources

    common = dict(
        license_=CC_BY,
        statistic="share-of-people-using-the-internet-published",
        unit="percent",
        stops=SHARE_STOPS,
        ramp=BLUE,
        kind="linear",
        legend={
            "title": "atlas.adoption.title",
            "unit": "atlas.percent",
            "few": "atlas.few",
            "none": "atlas.none",
            "note": "atlas.adoption.note",
        },
        marks={"TWN": "atlas.adoption.taiwan"},
    )
    shown = [k for k in keys if k in latest]
    years = {k: latest[k][0] for k in shown}
    write(
        "adoption",
        layer(
            "adoption",
            {k: (latest[k][1] if k in latest else None) for k in keys},
            {k: ("measured" if k in latest else "none") for k in keys},
            derived=sorted(sources),
            period=f"{min(years.values())}/{max(years.values())}",
            years=years,
            **common,
        ),
    )
    counts = {}
    for year in range(FIRST, LAST + 1):
        that = {k: v for k, v in by_year.get(year, {}).items() if k in keys}
        data = layer(
            f"adoption-{year}",
            {k: (that[k][0] if k in that else None) for k in keys},
            {k: ("measured" if k in that else "none") for k in keys},
            derived=sorted({source for _, source in that.values()}),
            period=str(year),
            **common,
        )
        if "TWN" not in that:
            data["marks"] = {}
        write(f"adoption-{year}", data)
        counts[year] = len(that)
    return {"countries": len(shown), "missing": sorted(set(keys) - set(shown)), "perYear": counts}


def coverage(keys):
    rows = {r["iso3"]: r for r in read(DATA / "divide/country-coverage.csv")}
    made = {}
    for generation in ("3g", "4g"):
        values, states, years = {}, {}, {}
        for k in keys:
            cell = rows[k][f"covered_{generation}_pct"] if k in rows else ""
            if cell:
                values[k], states[k], years[k] = float(cell), "measured", int(rows[k]["year"])
                assert 0 <= values[k] <= 100, (k, cell)
            else:
                values[k], states[k] = None, "none"
        write(
            f"coverage-{generation}",
            layer(
                f"coverage-{generation}",
                values,
                states,
                license_=CC_BY,
                derived=["wb-ddh-itu-datahub"],
                period=f"{min(years.values())}/{max(years.values())}",
                statistic=f"share-of-people-within-reach-of-{generation}",
                unit="percent",
                stops=COVERAGE_STOPS,
                ramp=BLUE,
                kind="linear",
                legend={
                    "title": f"atlas.coverage.{generation}.title",
                    "unit": "atlas.percent",
                    "few": "atlas.few",
                    "none": "atlas.none",
                    "note": "atlas.coverage.note",
                },
                years=years,
            ),
        )
        made[generation] = len(years)
    return made


def addresses(keys):
    rows = {r["iso3"]: r for r in read(DATA / "addresses/ipv4-countries.csv")}
    values, states, counts, notes = {}, {}, {}, {}
    for k in keys:
        r = rows.get(k)
        if r is None:
            values[k], states[k] = None, "none"
            continue
        counts[k] = int(r["registered"])
        people = int(r["population_2026"]) if r["population_2026"] else 0
        if not r["registered_per_person"] or not people:
            values[k], states[k] = None, "none"
        elif k in REGISTERED_ELSEWHERE:
            values[k], states[k], notes[k] = None, "few", "atlas.ipv4.elsewhere"
        elif people < FEWEST_PEOPLE:
            values[k], states[k], notes[k] = None, "few", "atlas.ipv4.small"
        else:
            values[k], states[k] = float(r["registered_per_person"]), "measured"
    write(
        "ipv4-per-person",
        layer(
            "ipv4-per-person",
            values,
            states,
            license_=(
                "Facts from the registries' statistics files and UN WPP 2024 (the files have no license of "
                "their own; RIPE NCC material used under its copyright statement; UN WPP: CC BY 3.0 IGO)",
                "https://www.ripe.net/about-us/legal/copyright-statement/",
            ),
            derived=RIR_FILES + ["un-wpp-2024-countries"],
            period="2026-12-16",
            statistic="registered-ipv4-addresses-per-person-registration-country",
            unit="addresses per person",
            stops=PER_PERSON_STOPS,
            ramp=VIOLET,
            kind="log",
            legend={
                "title": "atlas.ipv4.title",
                "unit": "atlas.ipv4.unit",
                "few": "atlas.ipv4.few",
                "none": "atlas.none",
                "note": "atlas.ipv4.note",
            },
            attribution="ARIN, RIPE NCC, APNIC, LACNIC and AFRINIC delegated statistics, 16 December 2026",
            counts=counts,
            notes=notes,
        ),
    )
    return {
        "measured": sum(s == "measured" for s in states.values()),
        "few": {k: notes[k] for k in sorted(notes)},
        "none": sum(s == "none" for s in states.values()),
    }


def centres(keys):
    """For each region the middle of its largest piece on the raster: the mean of the unit vectors of
    its cells, weighted by their area, so that it does not depend on where the map is cut."""
    ids = np.asarray(Image.open(OUT / "regions-2048.webp").convert("L"))
    height, width = ids.shape
    lat = (0.5 - (np.arange(height) + 0.5) / height) * math.pi
    lon = ((np.arange(width) + 0.5) / width - 0.5) * 2 * math.pi
    lon_grid, lat_grid = np.meshgrid(lon, lat)
    x, y, z = np.cos(lat_grid) * np.cos(lon_grid), np.sin(lat_grid), -np.cos(lat_grid) * np.sin(lon_grid)
    area = np.cos(lat_grid)
    out = {}
    for number, key in enumerate(keys, start=1):
        mask = ids == number
        if not mask.any():
            continue
        pieces, count = ndimage.label(mask)
        # Pieces cut by the edge of the map at 180 degrees are one.
        for row in range(height):
            a, b = pieces[row, 0], pieces[row, -1]
            if a and b and a != b:
                pieces[pieces == b] = a
        sizes = ndimage.sum(area, pieces, index=np.arange(1, count + 1))
        largest = pieces == (int(np.argmax(sizes)) + 1)
        w = area[largest]
        v = np.array([(x[largest] * w).sum(), (y[largest] * w).sum(), (z[largest] * w).sum()])
        v /= np.linalg.norm(v)
        out[key] = [round(math.degrees(math.asin(v[1])), 1), round(math.degrees(math.atan2(-v[2], v[0])), 1)]
    return out


def profile(keys):
    population = {
        r["iso3"]: int(r["population"])
        for r in read(DATA / "population/country-year.csv")
        if r["year"] == "2026" and r["iso3"] in keys
    }
    working, sources = {}, set()
    for r in read(DATA / "affordability/working-time.csv"):
        assert r["kind"] == "calculated", r
        sources |= {r["price_source_id"], r["wage_source_id"]}
        working[r["iso3"]] = {
            "minutes": int(r["working_time_minutes"]),
            "gigabytes": float(r["allowance_gb"]),
            "prices": r["price_period"],
            "wages": int(r["median_hourly_year"]),
        }
    write(
        "profile",
        {
            "population": {
                "year": 2026,
                "kind": "projection",
                "license": "CC BY 3.0 IGO",
                "source": "un-wpp-2024-countries",
                "values": population,
            },
            "workingTime": {
                "statistic": "hours of work at the median hourly wage of employees for the ITU mobile data basket",
                "sources": sorted(sources),
                "values": working,
            },
            "centres": centres(keys),
        },
    )
    return {"population": len(population), "workingTime": sorted(working)}


def main():
    check = ramp_check()
    ramps = {f"{name}.{look}": check(f"{name}.{look}", colours, rising=look == "night")
             for name, ramp in (("blue", BLUE), ("violet", VIOLET)) for look, colours in ramp.items()}
    keys = region_keys()
    report = {
        "adoption": adoption(keys),
        "coverage": coverage(keys),
        "ipv4": addresses(keys),
        "profile": profile(keys),
        "ramps": ramps,
    }
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
