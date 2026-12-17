"""Humanity as points for the page: the files that Scenes 01 and 06 of Part 08 draw, and the numbers they say.

Reads   .work/part-08/population/people-10k.bin, people-100k.bin with their .json (prepare_population.py)
        data/processed/part-08/adoption/country-year.csv, present.csv, groups.csv, world-check.csv, taiwan-moda.csv
        data/processed/part-08/divide/country-coverage.csv, coverage-usage.csv, barriers.json,
        gsma-mobile-internet.csv
Writes  static/data/divide/humanity-10k.bin, humanity-100k.bin   (gzip of the format below)
        src/lib/data/divide-people.json                           (figures of the scenes, each with its sources)

The timeline of the page has 36 moments: every year from 1990 to 2024 (country-year.csv), then 2026
(present.csv, ITU's regional nowcasts shared out over the economies). 2025 is left out on purpose: the scene goes
from the last year with published values straight to the present.

A share that is missing stays missing (drawn as "no data", never as offline). Three economies have as their
latest value a zero of 1990 (American Samoa, Northern Mariana Islands, Turks and Caicos Islands); present.csv
keeps it for 2026. A value from before the Internet was in use says nothing about 2026, so here it is missing.

Taiwan has no value of ITU or the World Bank. Its points follow the digital access survey of its Ministry of
Digital Affairs (MODA, CC0 1.0, taiwan-moda.csv): nationals aged 12 and older who used the Internet in the last
three months, for the years the survey covers (2020, 2022-2024, and 2025 for the present). That is not an ITU value:
its flag is "s" (national survey), and it is left out of every world or regional number. Years without a survey
value stay missing.

Beyond the reach of mobile broadband (3G or better), 2026: per economy the column
`beyond_3g_2026_modelled_people` of country-coverage.csv (a model for drawing only, never quoted) in points,
capped at the economy's offline points of 2026, regional totals kept by the largest remainder. The points are
chosen among the economy's offline points of 2026, those with the fewest people around them first: ITU assumes
that cities and towns are covered (Facts and Figures 2026, p. 31). A point with more than a million people within
12 km is never chosen. Which point is chosen says nothing about a place.

File "HWH1": the 4 bytes, uint32 little-endian length of the header, the header (JSON, padded with spaces to 4
bytes), then for every point in the order of the source file (by economy, then alive order) seven planes of n
bytes: high and low bytes of longitude, latitude and rank_online as in HWP8, then 1 for a point beyond the reach
of mobile broadband in 2026, else 0. The whole is compressed with gzip (level 9, no time stamp), so the same
input gives the same bytes.

Run:   .venv/bin/python -I scripts/part-08/build_humanity.py
"""

import csv
import gzip
import hashlib
import json
import struct
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
POINTS = ROOT / ".work/part-08/population"
ADOPTION = ROOT / "data/processed/part-08/adoption"
DIVIDE = ROOT / "data/processed/part-08/divide"
STATIC = ROOT / "static/data/divide"
SITE = ROOT / "src/lib/data/divide-people.json"

YEARS = [*range(1990, 2025), 2026]
EARTH_KM = 6371.0
# People around a point within this distance decide how "large a settlement" it stands in.
NEAR_KM = 12.0
# A point with more people than this within NEAR_KM stands in a large settlement, which ITU counts as covered.
LARGE = 1_000_000
# Latest published values older than this are not drawn for 2026.
STALE_BEFORE = 2000
FILES = {"10k": "people-10k", "100k": "people-100k"}


# ── Inputs ──────────────────────────────────────────────────────────────────


def read_points(name: str) -> dict:
    data = (POINTS / f"{name}.bin").read_bytes()
    assert data[:4] == b"HWP8", name
    length = struct.unpack("<I", data[4:8])[0]
    header = json.loads(data[8 : 8 + length])
    n = header["count"]
    body = np.frombuffer(data, np.uint8, offset=8 + length)
    assert len(body) == 6 * n, name

    def word(plane: int) -> np.ndarray:
        return body[plane * n : (plane + 1) * n].astype(np.int64) * 256 + body[(plane + 1) * n : (plane + 2) * n]

    lon, lat, rank = word(0), word(2), word(4)
    economy = np.zeros(n, np.int64)
    index = np.zeros(n, np.int64)
    for i, e in enumerate(header["economies"]):
        economy[e["start"] : e["start"] + e["count"]] = i
        index[e["start"] : e["start"] + e["count"]] = np.arange(e["count"])
    return {"header": header, "body": body, "lon": lon, "lat": lat, "rank": rank, "economy": economy, "index": index, "n": n}


def read_shares() -> tuple[dict, dict]:
    """Share (percent) and flag of each economy for each moment of the timeline. Missing is None."""
    share: dict[tuple[str, int], float | None] = {}
    flag: dict[tuple[str, int], str] = {}
    with open(ADOPTION / "country-year.csv", encoding="utf-8") as file:
        for r in csv.DictReader(file):
            year = int(r["year"])
            if year > 2024:
                continue
            key = (r["iso3"], year)
            share[key] = float(r["share"]) if r["share"] else None
            flag[key] = {"published": "p", "interpolated": "i", "missing": "m"}[r["flag"]]
    with open(ADOPTION / "present.csv", encoding="utf-8") as file:
        for r in csv.DictReader(file):
            if r["year"] != "2026":
                continue
            key = (r["iso3"], 2026)
            stale = r["flag"] == "latest-published" and r["base_year"] and int(r["base_year"]) < STALE_BEFORE
            if not r["share"] or stale:
                share[key], flag[key] = None, "m"
            else:
                share[key] = float(r["share"])
                flag[key] = {"calculated": "c", "latest-published": "l"}[r["flag"]]
    return share, flag


# Economies whose points follow a national survey instead of ITU's indicator; never in a world or regional number.
SURVEYED = {"TWN": "moda-digital-access-2025"}


def read_survey(share: dict, flag: dict) -> dict[str, dict[int, float]]:
    """Taiwan from MODA, for the years of the timeline that the survey covers; 2025 stands for the present."""
    out: dict[int, float] = {}
    for r in table(ADOPTION / "taiwan-moda.csv"):
        assert r["source"] == SURVEYED["TWN"]
        year = int(r["year"])
        moment = 2026 if year == 2025 else year
        if moment in YEARS:
            out[moment] = float(r["used_last_3_months_pct"])
    for year, value in out.items():
        assert share.get(("TWN", year)) is None, "Taiwan has another value; the survey must not replace it"
        share[("TWN", year)], flag[("TWN", year)] = value, "s"
    return {"TWN": out}


def read_coverage() -> dict[str, dict]:
    out = {}
    with open(DIVIDE / "country-coverage.csv", encoding="utf-8") as file:
        for r in csv.DictReader(file):
            out[r["iso3"]] = {
                "region": r["itu_region"] or "Other economies",
                "modelled": float(r["beyond_3g_2026_modelled_people"]) if r["beyond_3g_2026_modelled_people"] else 0.0,
            }
    return out


def table(path: Path) -> list[dict]:
    with open(path, encoding="utf-8") as file:
        return list(csv.DictReader(file))


# ── Points ──────────────────────────────────────────────────────────────────


def unit(lon_q: np.ndarray, lat_q: np.ndarray) -> np.ndarray:
    lon = np.radians(lon_q / 65536 * 360 - 180)
    lat = np.radians(lat_q / 65536 * 180 - 90)
    return np.stack([np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon)], axis=1)


def online_mask(p: dict, share_by_economy: np.ndarray) -> np.ndarray:
    """Points online for shares in percent per economy (NaN: missing), exactly as the shader compares."""
    s = share_by_economy[p["economy"]] / 100
    return (p["rank"] + 0.5) / 65536 < np.nan_to_num(s, nan=-1.0)


def alive_mask(p: dict, moment: int) -> np.ndarray:
    alive = np.array([e["aliveByYear"][YEARS[moment] - 1990] for e in p["header"]["economies"]])
    return p["index"] < alive[p["economy"]]


def people_around(tree: cKDTree, where: np.ndarray, each: np.ndarray) -> np.ndarray:
    """People in the points of the 10k file within NEAR_KM of each spot (chord distance on the unit sphere)."""
    radius = 2 * np.sin(NEAR_KM / EARTH_KM / 2)
    out = np.zeros(len(where))
    for lo in range(0, len(where), 50_000):
        found = tree.query_ball_point(where[lo : lo + 50_000], radius, workers=-1)
        out[lo : lo + 50_000] = [each[f].sum() for f in found]
    return out


def beyond_reach(p: dict, codes: list[str], coverage: dict, share2026: np.ndarray, around: np.ndarray) -> tuple[np.ndarray, dict]:
    economies = p["header"]["economies"]
    offline = alive_mask(p, len(YEARS) - 1) & ~online_mask(p, share2026) & ~np.isnan(share2026[p["economy"]])
    offline &= around <= LARGE
    capped, cap = {}, {}
    for i, code in enumerate(codes):
        c = coverage.get(code)
        cap[i] = int(offline[p["economy"] == i].sum())
        if c and c["modelled"] > 0 and economies[i]["count"] > 0:
            capped[i] = min(c["modelled"] / economies[i]["peoplePerPoint"], cap[i])
    # Largest remainder within each ITU region, so that the regions keep their totals.
    count = {i: int(np.floor(v)) for i, v in capped.items()}
    regions: dict[str, list[int]] = {}
    for i in capped:
        regions.setdefault(coverage[codes[i]]["region"], []).append(i)
    for members in regions.values():
        extra = int(round(sum(capped[i] for i in members))) - sum(count[i] for i in members)
        order = sorted((i for i in members if count[i] < cap[i]), key=lambda i: (-(capped[i] - count[i]), codes[i]))
        for i in order[:extra]:
            count[i] += 1
    flag = np.zeros(p["n"], np.uint8)
    for i, k in count.items():
        if k <= 0:
            continue
        candidates = np.flatnonzero((p["economy"] == i) & offline)
        chosen = candidates[np.lexsort((candidates, around[candidates]))[:k]]
        flag[chosen] = 1
    return flag, {codes[i]: k for i, k in count.items() if k > 0}


# ── Output ──────────────────────────────────────────────────────────────────


def packed(p: dict, header: dict, beyond: np.ndarray) -> bytes:
    text = json.dumps(header, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    raw = b"HWH1" + struct.pack("<I", len(text)) + text + p["body"].tobytes() + beyond.tobytes()
    return gzip.compress(raw, compresslevel=9, mtime=0)


def main() -> None:
    share, flag = read_shares()
    surveyed = read_survey(share, flag)
    coverage = read_coverage()
    points = {k: read_points(v) for k, v in FILES.items()}
    codes = [e["iso3"] for e in points["10k"]["header"]["economies"]]
    assert codes == [e["iso3"] for e in points["100k"]["header"]["economies"]]

    # People around every point, from the finer file, alive in 2026.
    fine = points["10k"]
    alive_fine = alive_mask(fine, len(YEARS) - 1)
    where_fine = unit(fine["lon"], fine["lat"])
    each_fine = np.array([e["peoplePerPoint"] for e in fine["header"]["economies"]])[fine["economy"]]
    tree = cKDTree(where_fine[alive_fine])
    weights = each_fine[alive_fine]

    shares_2026 = np.array([share.get((c, 2026)) if share.get((c, 2026)) is not None else np.nan for c in codes])
    report, files = {}, {}
    STATIC.mkdir(parents=True, exist_ok=True)
    for key, p in points.items():
        source = p["header"]
        around = people_around(tree, unit(p["lon"], p["lat"]), weights)
        beyond, per_economy = beyond_reach(p, codes, coverage, shares_2026, around)
        economies = []
        for i, e in enumerate(source["economies"]):
            code = e["iso3"]
            economies.append({
                "iso3": code,
                "start": e["start"],
                "count": e["count"],
                "peoplePerPoint": e["peoplePerPoint"],
                "alive": [e["aliveByYear"][y - 1990] for y in YEARS],
                "share": [share.get((code, y)) for y in YEARS],
                "flag": "".join(flag.get((code, y), "m") for y in YEARS),
                "beyond": int(per_economy.get(code, 0)),
            })
        header = {"format": "HWH1", "count": p["n"], "each": source["each"], "years": YEARS, "economies": economies}
        data = packed(p, header, beyond)
        name = f"humanity-{key}.bin"
        (STATIC / name).write_bytes(data)
        # Checks: online points against the share, for every economy and moment with a value.
        errors = []
        for m, year in enumerate(YEARS):
            alive = alive_mask(p, m)
            s = np.array([share.get((c, year)) if share.get((c, year)) is not None else np.nan for c in codes])
            on = online_mask(p, s) & alive
            for i, e in enumerate(economies):
                if e["count"] and not np.isnan(s[i]):
                    errors.append(abs(on[p["economy"] == i].sum() - s[i] / 100 * e["alive"][m]))
        people_beyond = sum(k * source["economies"][codes.index(c)]["peoplePerPoint"] for c, k in per_economy.items())
        # Like ITU's number, without the economies that follow a national survey.
        counted = ~np.isin(np.array(codes), list(SURVEYED))[p["economy"]]
        on2026 = online_mask(p, shares_2026) & alive_mask(p, len(YEARS) - 1) & counted
        people_online = float(np.sum(np.array([e["peoplePerPoint"] for e in economies])[p["economy"]][on2026]))
        files[key] = {
            "file": f"data/divide/{name}",
            "each": source["each"],
            "count": p["n"],
            "alive2026": int(sum(e["alive"][-1] for e in economies)),
            "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "economiesWithoutPoint": [e["iso3"] for e in economies if e["count"] == 0],
            "beyondPoints": int(beyond.sum()),
            "beyondPeople": round(people_beyond),
            "online2026People": round(people_online),
            "surveyedOut": sorted(SURVEYED),
        }
        report[key] = {
            "onlineCountError": {"mean": round(float(np.mean(errors)), 3), "max": round(float(np.max(errors)), 3)},
            "beyondPoints": int(beyond.sum()),
            "beyondMillionPeople": round(people_beyond / 1e6, 1),
            "beyondInLargestSettlement": round(float(around[beyond == 1].max()) if beyond.any() else 0),
            "online2026MillionPeople": round(people_online / 1e6, 1),
            "bytes": len(data),
        }

    # Which moments rest on interpolated values, and for how many people (shares of the people with a value).
    head = points["10k"]["header"]["economies"]
    people_each = {e["iso3"]: e["peoplePerPoint"] for e in head}
    timeline = []
    for m, year in enumerate(YEARS):
        known = interpolated = missing = 0.0
        for e in head:
            people = e["aliveByYear"][year - 1990] * people_each[e["iso3"]]
            f = flag.get((e["iso3"], year), "m")
            if f == "m":
                missing += people
            else:
                known += people
                if f == "i":
                    interpolated += people
        timeline.append({"year": year, "interpolated": round(interpolated / known, 4), "missing": round(missing / (known + missing), 4)})

    world = {int(r["year"]): r for r in table(ADOPTION / "world-check.csv")}
    itu = {int(r["year"]): r for r in table(ADOPTION / "groups.csv") if r["group"] == "World" and r["area"] == "total"}
    history = []
    for year in [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2024]:
        w = world[year]
        row = {"year": year, "sumMillion": float(w["interpolated_users_million"]), "sumShare": float(w["interpolated_share_of_covered_percent"]) / 100,
               "covered": float(w["interpolated_covered_percent"]) / 100}
        if year in itu:
            row |= {"ituMillion": float(itu[year]["users_million"]), "ituShare": float(itu[year]["share_percent"]) / 100}
        history.append(row)

    usage = {r["group"]: r for r in table(DIVIDE / "coverage-usage.csv")}
    w26 = usage["World"]
    africa = usage["Africa"]
    barriers = {b["id"]: b for b in json.loads((DIVIDE / "barriers.json").read_text())}
    scene = json.loads((DIVIDE / "scene-numbers.json").read_text())
    assert abs(float(scene["within_reach_offline"]["min_m"]) - float(w26["offline_within_3g_min_m"])) < 0.05
    gsma = next(r for r in table(DIVIDE / "gsma-mobile-internet.csv") if r["edition"] == "SOMIC 2026" and r["scope"] == "World")

    def fig(value, sources, kind, year=2026, **more):
        clean = {k: round(v, 6) if isinstance(v, float) else v for k, v in more.items()}
        return {"value": round(value, 6), "year": year, "kind": kind, "sources": sources, **clean}

    first_itu = min(itu)
    wdi_from = min(int(r["year"]) for r in table(ADOPTION / "country-year.csv") if r["source"] == "worldbank-internet-users")
    site = {
        "built": "2026-12-17",
        "script": "scripts/part-08/build_humanity.py",
        "notes": ["research/part-08/internet-adoption.md", "research/part-08/population.md", "research/part-08/digital-divide.md"],
        "points": files,
        "timeline": {"years": YEARS, "moments": timeline, "ituFrom": first_itu, "wdiFrom": wdi_from, "staleBefore": STALE_BEFORE, "nearKm": NEAR_KM, "large": LARGE},
        "history": history,
        "figures": {
            "online": fig(float(w26["online_m"]) * 1e6, ["itu-ff2026-internet-use", "itu-aggregates-nov-2026-people"], "estimated", share=float(w26["online_pct"]) / 100),
            "offline": fig(float(w26["offline_m"]) * 1e6, ["itu-ff2026-internet-use", "itu-aggregates-nov-2026-people"], "calculated", share=float(w26["offline_pct"]) / 100),
            "population": fig(float(w26["pop_basis_online_m"]) * 1e6, ["itu-aggregates-nov-2026-people"], "calculated"),
            "urban": fig(float(w26["online_urban_pct"]) / 100, ["itu-ff2026-internet-use"], "estimated"),
            "rural": fig(float(w26["online_rural_pct"]) / 100, ["itu-ff2026-internet-use"], "estimated"),
            "online2024": fig(float(itu[2024]["users_million"]) * 1e6, ["itu-aggregates-nov-2026-people"], "estimated", year=2024, share=float(itu[2024]["share_percent"]) / 100),
            "sum1990": fig(float(world[1990]["interpolated_users_million"]) * 1e6, ["worldbank-internet-users", "owid-internet-share", "un-wpp-2024-countries"], "calculated", year=1990, share=float(world[1990]["interpolated_share_of_covered_percent"]) / 100),
            "beyond": fig(float(w26["beyond_3g_m"]) * 1e6, ["itu-aggregates-nov-2026-coverage", "itu-ff2026-coverage"], "estimated", share=float(w26["beyond_3g_pct"]) / 100),
            "beyondAfrica": fig(float(africa["beyond_3g_m"]) * 1e6, ["itu-aggregates-nov-2026-coverage"], "estimated", share=float(barriers["beyond-mobile-broadband-africa-share"]["value"]) / 100),
            "covered": fig(float(w26["covered_3g_pct"]) / 100, ["itu-aggregates-nov-2026-coverage"], "estimated"),
            "coveredRural": fig(0.919, ["itu-aggregates-nov-2026-coverage"], "modelled"),
            "withinReach": fig(float(w26["offline_within_3g_min_m"]) * 1e6, ["itu-aggregates-nov-2026-people", "itu-aggregates-nov-2026-coverage"], "calculated (lower bound)",
                               share=float(w26["offline_within_3g_min_share_of_offline_pct"]) / 100),
            "beyond4g": fig(float(w26["beyond_4g_m"]) * 1e6, ["itu-aggregates-nov-2026-coverage"], "estimated"),
            "gsmaUsageGap": fig(float(gsma["usage_gap_bn"]) * 1e9, ["gsma-somic-2026", "gsma-somic-2026-developingtelecoms"], "estimated", year="end of 2025", share=float(gsma["usage_gap_pct"]) / 100),
            "priceLowIncome": fig(0.08, ["itu-ff2026-affordability"], "published-offer", gigabytes=5),
            "handsetPoorest": fig(0.44, ["gsma-somic-2026-developingtelecoms", "gsma-somic-2026-techtrends"], "calculated", year="end of 2025"),
            "electricity": fig(float(barriers["without-electricity"]["value"]) * 1e6, ["tracking-sdg7-2026-seforall", "worldbank-pr-sdg7-2026"], "estimated", year=2024),
            "literacy": fig(float(barriers["literacy"]["value"]) * 1e6, ["unesco-literacy-2024"], "estimated", year=2024),
            "disability": fig(1.3e9, ["who-disability-2026"], "estimated", year=2021, share=0.16),
            "taiwan": fig(surveyed["TWN"][2026] / 100, [SURVEYED["TWN"]], "national survey, nationals aged 12 and older", year=2025,
                          years=[2025 if y == 2026 else y for y in sorted(surveyed["TWN"])]),
            "withinPerBeyond": fig(float(scene["ratio_within_to_beyond_min"]), ["itu-aggregates-nov-2026-people", "itu-aggregates-nov-2026-coverage"], "calculated (lower bound)"),
        },
        "regions": {
            name: fig(float(usage[name]["online_pct"]) / 100, ["itu-aggregates-nov-2026-people"], "estimated")
            for name in ("Africa", "Americas", "Arab States", "Asia-Pacific", "CIS", "Europe")
        },
        "report": report,
    }
    # The values that barriers.json writes as text are checked here against what is typed above.
    assert barriers["mobile-broadband-price-income"]["value"].split(" / ")[1] == "8.0"
    assert "Median price of 5 GB of mobile data" in barriers["mobile-broadband-price-income"]["statement"]
    assert barriers["handset-poorest-20"]["value"].startswith("44 ")
    assert barriers["disability"]["value"] == 1300
    assert barriers["rural-3g-coverage"]["value"] == "100.0 / 91.9"
    SITE.write_text(json.dumps(site, indent="\t", ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"files": files, "report": report, "timeline": timeline}, indent=1)[:5000])


if __name__ == "__main__":
    main()
