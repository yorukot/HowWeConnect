"""The people of the world as points, one for about 10,000 of them, each with its economy and two fixed ranks.

The method of Part 07 (scripts/data/build_people.py, research/part-07/people.md), imported and not changed: the
settlements of GeoNames, the national totals, the people not in the list dealt to the settlements, Hilbert's curve.
What is new:

- The national totals are those of UN WPP 2024, for the year in which each economy had the most people between
  1990 and 2026. So every point that ever exists is in the file, also in countries that have shrunk since 1990.
- Each economy is cut alone into n = round(people / EACH) stretches of its curve with the same number of people.
  A point stands for people / n of its own economy: between 0.5 and 1.5 times EACH, and within 4 percent of EACH
  where n >= 13. Economies with fewer than EACH / 2 people get no point; they are listed.
- Two ranks per point, both fixed for good, both spread along the curve (Roberts' sequence R2 over the place of
  the point on the curve, with a start drawn from a fixed seed):
    alive   a point exists in year y when its rank in alive order < people(y) / people(most), i.e. the first
            round(n * people(y) / people(most)) points of its economy in file order exist;
    online  a point is online in year y when rank_online < share(economy, year), the share of the population.
  Any window of the curve holds about the same part of both, so neither growth nor adoption is drawn as a front
  that moves across a country. Within one economy every person has the same chance; nothing is said about a place.

Reads   cities500.zip of GeoNames (argument), data/raw/cache/ne_10m_land.geojson and ne_10m_minor_islands.geojson,
        data/processed/part-08/population/country-year.csv (from fetch_adoption.py), WPP ISO2 codes from
        .work/part-08/adoption/un-wpp/, and for the checks data/processed/part-08/adoption/country-year.csv, present.csv.
Writes  .work/part-08/population/people-10k.bin, people-100k.bin (format below) and their numbers as .json
        data/processed/part-08/population/points.json   sizes, timings and checks (no points)

File "HWP8": the 4 bytes, uint32 little-endian length of the header, the header (JSON, padded with spaces to 4
bytes), then three arrays of uint16 little-endian, each split into planes of high bytes and low bytes (which
compresses better): longitude ((lon + 180) / 360 * 65536), latitude ((lat + 90) / 180 * 65536), rank_online
(* 65536). Points are grouped by economy in the order of header.economies (start, count) and, within an economy,
in alive order: the point at index j of its economy has rank_alive (j + 0.5) / count.

Run:   .venv/bin/python -I scripts/part-08/prepare_population.py .work/part-07/people/geonames/cities500.zip
"""

import argparse
import csv
import gzip
import hashlib
import json
import struct
import sys
import time
import zlib
from pathlib import Path

import numpy as np
import zstandard

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/data"))
import build_people as part07  # noqa: E402  (Part 07; only its functions are used)

OUT = ROOT / ".work/part-08/population"
PROCESSED = ROOT / "data/processed/part-08/population"
ADOPTION = ROOT / "data/processed/part-08/adoption"
WPP = ROOT / ".work/part-08/adoption/un-wpp/WPP2024_Demographic_Indicators_Medium.csv.gz"
SEED = 2026
YEARS = range(1990, 2027)
# Codes of GeoNames for places that WPP counts with another economy (WPP notes 18, 20 and 33).
WITH = {"AX": "FIN", "SJ": "NOR", "CC": "AUS", "CX": "AUS", "NF": "AUS"}
# The plastic number: Roberts' sequence R2, low discrepancy in two dimensions for every run of consecutive terms.
PLASTIC = 1.324717957244746025960908854


# ── Economies and their settlements ─────────────────────────────────────────


def populations() -> dict[str, dict[int, float]]:
    out: dict[str, dict[int, float]] = {}
    with open(PROCESSED / "country-year.csv", encoding="utf-8") as file:
        for r in csv.DictReader(file):
            out.setdefault(r["iso3"], {})[int(r["year"])] = float(r["population"])
    return out


def iso2_to_iso3() -> dict[str, str]:
    out = dict(WITH)
    with gzip.open(WPP, "rt", encoding="utf-8-sig") as file:
        for r in csv.DictReader(file):
            if r["Time"] == "2026" and r["LocTypeName"] == "Country/Area":
                out[r["ISO2_code"]] = r["ISO3_code"]
    return out


def weigh(towns: list[dict], people: dict, code: dict, land) -> tuple[list[dict], dict]:
    """Economies with the people of their largest year, and in every settlement the people for whom it stands.

    As in Part 07: each settlement has its own people and its part of those the list does not name; if the list
    names too many, all shrink.
    """
    out, dropped = {}, {}
    for s in towns:
        c = code.get(s["country"])
        if c not in people:
            dropped[s["country"]] = dropped.get(s["country"], 0) + s["people"]
            continue
        out.setdefault(c, {"code": c, "towns": []})["towns"].append(s)
    missing = sorted(set(people) - set(out))
    if missing:
        raise ValueError(f"no settlement in {missing}")
    for e in out.values():
        p = people[e["code"]]
        e["yearMost"] = max(YEARS, key=lambda y: (p[y], y))
        e["people"] = p[e["yearMost"]]
        e["listed"] = sum(s["people"] for s in e["towns"])
        shrink = min(1, e["people"] / e["listed"])
        rest = e["people"] - e["listed"] * shrink
        for s, part in zip(e["towns"], part07.countryside(e["towns"], land), strict=True):
            s["standsFor"] = s["people"] * shrink + part * rest
    return sorted(out.values(), key=lambda e: e["code"]), dropped


def places(economies: list[dict], land, size: float) -> dict[str, np.ndarray]:
    """A settlement as places with equal people on its disc, like the seeds of a sunflower (Part 07, finer)."""
    lon, lat, weight, whose = [], [], [], []
    golden = np.pi * (3 - np.sqrt(5))
    for i, e in enumerate(economies):
        for s in e["towns"]:
            n = int(np.ceil(s["standsFor"] / size))
            k = np.arange(12 * n if n > 1 else 1)
            km, turn = part07.radius(s["standsFor"]) * np.sqrt(k / n), k * golden
            y = s["lat"] + np.degrees(km * np.cos(turn) / part07.EARTH_KM)
            x, y = part07.stored(s["lon"] + np.degrees(km * np.sin(turn) / part07.EARTH_KM) / np.cos(np.radians(s["lat"])), y)
            good = land.at(x, y)
            x, y = x[good][:n], y[good][:n]
            lon.append(x)
            lat.append(y)
            weight.append(np.full(len(x), s["standsFor"] / len(x)))
            whose.append(np.full(len(x), i))
    return {"lon": np.concatenate(lon), "lat": np.concatenate(lat), "people": np.concatenate(weight), "economy": np.concatenate(whose)}


# ── Cutting the curve ───────────────────────────────────────────────────────


def cut(where: dict[str, np.ndarray], economies: list[dict], each: float) -> dict[str, np.ndarray]:
    """n stretches of equal people per economy along its curve; a point stands at the place nearest their middle.

    A place belongs to the stretch that holds its own middle; places hold at most a quarter of a point, so every
    stretch has some. The middle is the spot with the shortest way to all (Weiszfeld), as in Part 07, here done
    for all stretches at once.
    """
    count = np.array([int(np.floor(e["people"] / each + 0.5)) for e in economies])
    column, row = np.floor((where["lon"] + 180) * 24), np.floor((90 - where["lat"]) * 24)
    order = np.lexsort((part07.along_curve(column, row), where["economy"]))
    eco = where["economy"][order]
    w = where["people"][order]
    total = np.bincount(eco, weights=w, minlength=len(economies))
    first = np.concatenate([[0], np.cumsum(np.bincount(eco, minlength=len(economies)))[:-1]])
    within = np.cumsum(w) - np.concatenate([[0], np.cumsum(total)[:-1]])[eco]  # people before the end of each place
    middle = within - w / 2
    keep = count[eco] > 0
    stretch_in = np.minimum((middle / total[eco] * count[eco]).astype(np.int64), count[eco] - 1)
    offset = np.concatenate([[0], np.cumsum(count)[:-1]])
    group = np.where(keep, offset[eco] + stretch_in, -1)
    order, eco, w, group = order[keep], eco[keep], w[keep], group[keep]
    groups = int(count.sum())
    filled_groups = np.bincount(group, minlength=groups)
    if (filled_groups == 0).any():
        raise ValueError(f"{int((filled_groups == 0).sum())} stretches without a place")
    at = part07.unit(where["lon"][order], where["lat"][order])
    sums = np.bincount(group, weights=w, minlength=groups)
    m = np.stack([np.bincount(group, weights=w * at[:, d], minlength=groups) for d in range(3)], -1) / sums[:, None]
    for _ in range(40):
        pull = w / np.maximum(np.linalg.norm(at - m[group], axis=1), 1e-7)
        m = np.stack([np.bincount(group, weights=pull * at[:, d], minlength=groups) for d in range(3)], -1)
        m /= np.bincount(group, weights=pull, minlength=groups)[:, None]
    far = np.linalg.norm(at - m[group], axis=1)
    pick = np.lexsort((far, group))
    _, firsts = np.unique(group[pick], return_index=True)
    chosen = order[pick[firsts]]
    return {"lon": where["lon"][chosen], "lat": where["lat"][chosen], "economy": where["economy"][chosen], "count": count,
            "start": offset, "peoplePerPoint": np.where(count > 0, total / np.maximum(count, 1), 0)}


def ranks(count: np.ndarray, seed: int) -> tuple[np.ndarray, np.ndarray]:
    """For the points of each economy in curve order: their index in alive order, and rank_online in [0, 1).

    Point i of the curve gets (x, y) = frac(start + i * (1/g, 1/g^2)), g the plastic number, start from the seed.
    Alive order sorts by x; rank_online is the place of y among the economy's points, (k + 0.5) / n.
    """
    rng = np.random.default_rng(seed)
    alive_index, online = [], []
    for n in count:
        start = rng.random(2)
        i = np.arange(n)
        x = (start[0] + i / PLASTIC) % 1
        y = (start[1] + i / PLASTIC**2) % 1
        alive = np.empty(n, np.int64)
        alive[np.argsort(x, kind="stable")] = np.arange(n)
        k = np.empty(n, np.int64)
        k[np.argsort(y, kind="stable")] = np.arange(n)
        alive_index.append(alive)
        online.append((k + 0.5) / max(n, 1))
    return np.concatenate(alive_index) if alive_index else np.array([], np.int64), np.concatenate(online)


# ── The file ────────────────────────────────────────────────────────────────


def planes(values: np.ndarray) -> bytes:
    v = values.astype(np.uint16)
    return (v >> 8).astype(np.uint8).tobytes() + (v & 255).astype(np.uint8).tobytes()


def quantised(points: dict) -> dict[str, np.ndarray]:
    return {
        "lon": np.round((points["lon"] + 180) / 360 * 65536).astype(np.int64) % 65536,
        "lat": np.clip(np.round((points["lat"] + 90) / 180 * 65536), 0, 65535).astype(np.int64),
        "online": np.minimum(np.floor(points["online"] * 65536), 65535).astype(np.int64),
    }


def packed(points: dict, header: dict) -> bytes:
    q = quantised(points)
    text = json.dumps(header, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    return b"HWP8" + struct.pack("<I", len(text)) + text + planes(q["lon"]) + planes(q["lat"]) + planes(q["online"])


def sizes(data: bytes) -> dict:
    return {"bytes": len(data), "gzip9": len(zlib.compress(data, 9)), "zstd19": len(zstandard.ZstdCompressor(level=19).compress(data))}


def variants(points: dict, curve_alive: np.ndarray) -> dict:
    """Sizes of other layouts, to choose the format: all fields explicit, in curve order, plain or in planes."""
    q = quantised(points)
    alive = np.minimum(np.floor(curve_alive * 65536), 65535).astype(np.int64)
    economy = points["economy"].astype(np.int64)
    plain = b"".join(v.astype("<u2").tobytes() for v in (q["lon"], q["lat"], economy, q["online"], alive))
    split = b"".join(planes(v) for v in (q["lon"], q["lat"], economy, q["online"], alive))
    three = b"".join(planes(v) for v in (q["lon"], q["lat"], q["online"]))
    return {
        "explicit 10 B: lon, lat, economy, rank_online, rank_alive as uint16, interleaved by field, plain": sizes(plain),
        "explicit 10 B, byte planes": sizes(split),
        "chosen 6 B: lon, lat, rank_online in byte planes; economy and rank_alive from the order": sizes(three),
    }


# ── Checks ──────────────────────────────────────────────────────────────────


def shares() -> dict[tuple[str, int], float]:
    out = {}
    with open(ADOPTION / "country-year.csv", encoding="utf-8") as file:
        for r in csv.DictReader(file):
            if r["share"]:
                out[(r["iso3"], int(r["year"]))] = float(r["share"]) / 100
    with open(ADOPTION / "present.csv", encoding="utf-8") as file:
        for r in csv.DictReader(file):
            if r["share"] and int(r["year"]) == 2026:
                out[(r["iso3"], 2026)] = float(r["share"]) / 100
    return out


def checks(points: dict, economies: list[dict], people: dict, cuts: dict, where: dict, land, each: float) -> dict:
    count, start = cuts["count"], cuts["start"]
    share = shares()
    alive_errors, online_errors, worst = [], [], {"alive": (0, None), "online": (0, None)}
    gaps = {}
    for i, e in enumerate(economies):
        n = count[i]
        if n == 0:
            continue
        sl = slice(start[i], start[i] + n)
        online = points["online"][sl]  # in alive order
        for y in YEARS:
            exist = int(np.ceil(n * people[e["code"]][y] / e["people"] - 0.5))  # the first `exist` in alive order
            want = n * people[e["code"]][y] / e["people"]
            alive_errors.append(abs(exist - want))
            if abs(exist - want) > worst["alive"][0]:
                worst["alive"] = (round(abs(exist - want), 3), f"{e['code']} {y}")
            s = share.get((e["code"], y))
            if s is not None:
                got = int((online[:exist] < s).sum())
                err = abs(got - s * want)
                online_errors.append(err)
                if err > worst["online"][0]:
                    worst["online"] = (round(err, 2), f"{e['code']} {y}: {got} points online of {exist}, share {s:.4f}")
        if e["code"] in ("CHN", "IND", "NGA", "USA", "BRA", "COD"):
            # Along the curve: the longest run of points not drawn, against the mean distance between drawn ones.
            curve = points["curveIndex"][sl]
            gaps[e["code"]] = {}
            for t, s in ((0.5, 0.3), (1.0, 0.7), (0.6, 0.1)):
                exist = int(round(n * t))
                drawn = np.sort(curve[:exist][online[:exist] < s])
                if len(drawn) > 1:
                    gap = np.diff(np.concatenate([drawn, [drawn[0] + n]])).max()
                    gaps[e["code"]][f"alive {t}, online {s}"] = round(float(gap / (n / len(drawn))), 2)
    alive_errors, online_errors = np.array(alive_errors), np.array(online_errors)

    def squares(lon, lat, weights=None):
        at = np.minimum((90 - np.asarray(lat)) // 10, 17) * 36 + (np.asarray(lon) + 180) // 10 % 36
        return np.bincount(at.astype(int), weights=weights, minlength=648)

    weights = cuts["peoplePerPoint"][points["economy"]]
    wrong = np.abs(squares(points["lon"], points["lat"], weights) - squares(where["lon"], where["lat"], where["people"]))
    q = quantised(points)
    cities = {"Tokyo": (139.69, 35.69), "Delhi": (77.21, 28.61), "Shanghai": (121.47, 31.23), "Lagos": (3.39, 6.45),
              "Kinshasa": (15.31, -4.32), "Sao Paulo": (-46.63, -23.55), "Cairo": (31.24, 30.04), "Mumbai": (72.88, 19.08)}
    at = part07.unit(points["lon"], points["lat"])
    near = {}
    for name, (x, y) in cities.items():
        d = np.linalg.norm(at - part07.unit(x, y), axis=1) * part07.EARTH_KM
        near[name] = round(float(weights[d < 50].sum() / 1e6), 2)
    return {
        "aliveCountError": {"mean": round(float(alive_errors.mean()), 3), "max": worst["alive"]},
        "onlineCountError": {"economyYears": len(online_errors), "mean": round(float(online_errors.mean()), 3),
                             "p99": round(float(np.percentile(online_errors, 99)), 2), "max": worst["online"]},
        "longestRunWithoutDrawnPointRelativeToMeanSpacing": gaps,
        "squaresOfTenDegreesMisplacedPercent": round(float(wrong.sum() / 2 / where["people"].sum() * 100), 3),
        "pointsInTheSea": int((~land.at(points["lon"], points["lat"])).sum()),
        "pointsOnTheSameStoredSpot": int(len(q["lon"]) - len(set(zip(q["lon"].tolist(), q["lat"].tolist(), strict=True)))),
        "millionPeopleWithin50km": near,
    }


# ── Main ────────────────────────────────────────────────────────────────────


def build(economies, where, people, land, each: float, name: str, seed: int) -> dict:
    t0 = time.time()
    cuts = cut(where, economies, each)
    alive_index, online = ranks(cuts["count"], seed)
    # Into file order: by economy (already), then by alive order.
    position = cuts["start"][cuts["economy"]] + alive_index
    n = len(position)
    file_order = np.empty(n, np.int64)
    file_order[position] = np.arange(n)
    curve_index = np.arange(n) - cuts["start"][cuts["economy"]]
    points = {"lon": cuts["lon"][file_order], "lat": cuts["lat"][file_order], "economy": cuts["economy"][file_order],
              "online": online[file_order], "curveIndex": curve_index[file_order]}
    curve_alive = (alive_index + 0.5) / cuts["count"][cuts["economy"]]
    header = {
        "format": "HWP8", "count": int(n), "each": each, "seed": seed,
        "meaning": "A point stands for peoplePerPoint people of its economy. Alive in year y: index within the economy < "
                   "round(count * people(y) / people(yearMost)). Online: rankOnline < share(economy, y). Says nothing about a place.",
        "years": [min(YEARS), max(YEARS)],
        "economies": [
            {"iso3": e["code"], "start": int(cuts["start"][i]), "count": int(cuts["count"][i]),
             "peoplePerPoint": round(float(cuts["peoplePerPoint"][i]), 1), "yearMost": e["yearMost"], "peopleMost": round(e["people"]),
             "aliveByYear": [int(np.ceil(cuts["count"][i] * people[e["code"]][y] / e["people"] - 0.5)) for y in YEARS]}
            for i, e in enumerate(economies)
        ],
    }
    data = packed(points, header)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.bin").write_bytes(data)
    seconds = time.time() - t0
    report = {
        "points": int(n),
        "each": each,
        "alive2026": int(sum(h["aliveByYear"][-1] for h in header["economies"])),
        "alive1990": int(sum(h["aliveByYear"][0] for h in header["economies"])),
        "economiesWithoutPoint": {e["code"]: round(e["people"]) for i, e in enumerate(economies) if cuts["count"][i] == 0},
        "peoplePerPointRange": [round(float(cuts["peoplePerPoint"][cuts["count"] > 0].min())), round(float(cuts["peoplePerPoint"].max()))],
        "economiesWithinFourPercentOfEach": int((np.abs(cuts["peoplePerPoint"][cuts["count"] > 0] / each - 1) <= 0.04).sum()),
        "file": {"name": f"{name}.bin", "sha256": hashlib.sha256(data).hexdigest(), "headerBytes": len(data) - 6 * n - 8} | sizes(data),
        "layouts": variants(points, curve_alive[file_order]) if each < 50_000 else None,
        "secondsToCutAndWrite": round(seconds, 1),
        "checks": checks(points, economies, people, cuts, where, land, each),
    }
    (OUT / f"{name}.json").write_text(json.dumps(header | {"report": report}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("settlements", type=Path, help="cities500.zip of GeoNames")
    parser.add_argument("--each", type=float, nargs="+", default=[10_000, 100_000], help="people per point, one file each")
    parser.add_argument("--place", type=float, default=2_500, help="people per place on the disc of a settlement")
    args = parser.parse_args()
    if args.place > min(args.each) / 4:
        sys.exit("--place must be at most a quarter of the smallest --each")

    started = time.time()
    timings = {}
    people = populations()
    listed = part07.settlements(args.settlements)
    cities = part07.joined([dict(s) for s in listed])
    t = time.time()
    land = part07.Land()
    timings["landSeconds"] = round(time.time() - t, 1)
    towns = [s for s in cities if land.ashore(s)]
    economies, dropped = weigh(towns, people, iso2_to_iso3(), land)
    t = time.time()
    where = places(economies, land, args.place)
    timings["placesSeconds"] = round(time.time() - t, 1)
    timings["settlementsAndWeighSeconds"] = round(time.time() - started - timings["landSeconds"] - timings["placesSeconds"], 1)
    reports = {}
    for each in args.each:
        name = f"people-{int(each / 1000)}k"
        reports[name] = build(economies, where, people, land, each, name, SEED)
    timings["totalSeconds"] = round(time.time() - started, 1)
    summary = {
        "built": time.strftime("%Y-%m-%d"),
        "sources": ["geonames-cities500", "un-wpp-2024-countries", "natural-earth-countries"],
        "settlements": {"listed": len(listed), "partsOfOthers": len(listed) - len(cities), "farFromLand": len(cities) - len(towns),
                        "inEconomyNotInWpp": {k: v for k, v in sorted(dropped.items())}},
        "places": {"count": int(len(where["lon"])), "peoplePerPlaceAtMost": args.place},
        "economies": len(economies),
        "peopleMostSumMillion": round(sum(e["people"] for e in economies) / 1e6, 1),
        "timings": timings,
        "files": reports,
    }
    PROCESSED.mkdir(parents=True, exist_ok=True)
    (PROCESSED / "points.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=1, ensure_ascii=False)[:6000])


if __name__ == "__main__":
    main()
