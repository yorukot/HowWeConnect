"""The people of the world as points, one for every million: where they live, and how many are offline.

Reads   cities500.zip of GeoNames, outside of the repository: the settlements of the world
        data/raw/cache/ne_10m_land.geojson, ne_10m_minor_islands.geojson   land of Natural Earth
        data/raw/space/people.json   population, share online and ITU region of every economy
        data/raw/space/traffic.json  people online and offline in the six regions of the ITU, 2026
Writes  static/data/space/people.bin            the points, read by src/lib/space/people.ts
        data/processed/space/people.json        numbers and checks

The same input gives the same file, bit for bit. Method and limits: research/part-07/people.md.
Run:    .venv/bin/python -I scripts/data/build_people.py cities500.zip [--out DIRECTORY]
"""

import argparse
import hashlib
import io
import json
import struct
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/space"
LAND = [ROOT / "data/raw/cache" / f"ne_10m_{name}.geojson" for name in ("land", "minor_islands")]
EACH = 1_000_000
SEED = 2026
EARTH_KM = 6371.0
# As in ITU's table. The last is what the world has more than the six together.
REGIONS = ("Africa", "Americas", "Arab States", "Asia-Pacific", "CIS", "Europe", "Other economies")
# Sections of a settlement, and settlements that are abandoned, historical or destroyed, once a capital too.
NOT_COUNTED = {"PPLX", "PPLQ", "PPLH", "PPLW", "PPLCH"}
# Territories that the World Bank counts with another economy, and those it does not name.
TERRITORY = {
    "GF": "FRA", "GP": "FRA", "MQ": "FRA", "RE": "FRA", "YT": "FRA", "BL": "FRA", "PM": "FRA", "TF": "FRA", "WF": "FRA",
    "AX": "FIN", "SJ": "NOR", "BQ": "NLD", "GG": "CHI", "JE": "CHI", "CC": "AUS", "CX": "AUS", "NF": "AUS",
    "CK": "NZL", "NU": "NZL", "TK": "NZL", "TW": "TWN", "EH": "ESH", "AI": "AIA", "FK": "FLK", "GS": "SGS",
    "IO": "IOT", "MS": "MSR", "PN": "PCN", "SH": "SHN",
}
# People per square kilometre of a large city with its streets and parks: how far its points may lie apart.
DENSITY = 5000
# A settlement is as many places as it has times this many people.
PLACE = 100_000


# ── Where people live ───────────────────────────────────────────────────────


def settlements(path: Path) -> list[dict]:
    """Every settlement with people, the largest first. The columns: readme.txt of GeoNames."""
    out = []
    with zipfile.ZipFile(path) as archive, archive.open("cities500.txt") as file:
        for line in io.TextIOWrapper(file, "utf-8"):
            f = line.rstrip("\n").split("\t")
            if len(f) != 19:
                raise ValueError("not the table of GeoNames")
            if f[7] not in NOT_COUNTED and int(f[14] or 0) > 0:
                out.append({"id": int(f[0]), "lat": float(f[4]), "lon": float(f[5]), "country": f[8],
                            "districts": f[10:14], "people": int(f[14])})
    return sorted(out, key=lambda s: (-s["people"], s["id"]))


def unit(lon, lat):
    lon, lat = np.radians(lon), np.radians(lat)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1)


def radius(people):
    """Of a settlement, in km."""
    return np.sqrt(people / DENSITY / np.pi)


def joined(all_of_them: list[dict]) -> list[dict]:
    """Without the parts of a city that the table lists beside it, such as Brooklyn beside New York.

    A part lies within the radius of the larger one, and no code of its districts contradicts it: Newark
    lies in another state. The city counts with its own number or with that of its parts, if it is larger.
    """
    at = unit([s["lon"] for s in all_of_them], [s["lat"] for s in all_of_them]) * EARTH_KM
    tree = cKDTree(at)
    part = np.zeros(len(all_of_them), bool)
    for i, city in enumerate(all_of_them):
        if part[i] or city["people"] < PLACE:
            continue
        parts = [
            j
            for j in tree.query_ball_point(at[i], radius(city["people"]))
            if j > i
            and not part[j]
            and all_of_them[j]["country"] == city["country"]
            and all(not a or not b or a == b for a, b in zip(city["districts"], all_of_them[j]["districts"]))
        ]
        part[parts] = True
        city["people"] = max(city["people"], sum(all_of_them[j]["people"] for j in parts))
    return [s for s, p in zip(all_of_them, part, strict=True) if not p]


def stored(lon, lat):
    """Where a point stands after the file has rounded it to 16 bits: up to 300 m away."""
    return np.round((np.asarray(lon) + 180) / 360 * 65536) % 65536 / 65536 * 360 - 180, np.minimum(
        np.round((np.asarray(lat) + 90) / 180 * 65536), 65535
    ) / 65536 * 180 - 90


class Land:
    """Land or sea in cells of one minute of arc, 1.9 km."""

    PER_DEGREE = 60

    def __init__(self) -> None:
        n = self.PER_DEGREE
        image = Image.new("1", (360 * n, 180 * n), 0)
        draw = ImageDraw.Draw(image)
        for path in LAND:
            for feature in json.loads(path.read_text(encoding="utf-8"))["features"]:
                g = feature["geometry"]
                for polygon in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
                    # The Caspian Sea is a hole in this land, and the only one that matters.
                    for k, ring in enumerate(polygon):
                        draw.polygon([((x + 180) * n - 0.5, (90 - y) * n - 0.5) for x, y, *_ in ring], fill=int(k == 0))
        self.cells = np.asarray(image)

    def at(self, lon, lat):
        n = self.PER_DEGREE
        row = np.clip(np.floor((90 - np.asarray(lat)) * n).astype(int), 0, 180 * n - 1)
        return self.cells[row, np.floor((np.asarray(lon) + 180) * n).astype(int) % (360 * n)]

    def share(self, west: float, south: float, width: float) -> float:
        """How much of a square of one degree of latitude is land: one cell at least."""
        n = self.PER_DEGREE
        rows = slice(round((89 - south) * n), round((90 - south) * n))
        columns = slice(max(0, round((west + 180) * n)), max(1, round((west + width + 180) * n)))
        return max(1 / n**2, float(self.cells[rows, columns].mean()))

    def ashore(self, town: dict, cells: int = 8) -> bool:
        """Moves a settlement to the nearest land of this map, if there is some within about 15 km."""
        n = self.PER_DEGREE
        lon, lat = map(float, stored(town["lon"], town["lat"]))
        if not self.at(lon, lat):
            steps = np.arange(-cells, cells + 1)
            x, y = (v.ravel() for v in np.meshgrid((np.floor(lon * n) + 0.5 + steps) / n, (np.floor(lat * n) + 0.5 + steps) / n))
            x, y = stored(x, y)
            far = np.where(self.at(x, y), ((x - lon) * np.cos(np.radians(lat))) ** 2 + (y - lat) ** 2, np.inf)
            k = int(np.argmin(far))
            if np.isinf(far[k]):
                return False
            lon, lat = float(x[k]), float(y[k])
        town["lon"], town["lat"] = lon, lat
        return True


def countryside(towns: list[dict], land: Land) -> np.ndarray:
    """The part of the people not listed that each settlement of an economy gets. The parts add up to 1.

    Not by size, or the large cities would swell, and not all alike, because some provinces list every
    village and others only their towns. So a square of one degree gets a part that grows with the square
    root of its listed people times its land, and its settlements share that evenly. A city counts there
    with a million at most, as its own people are listed. How we chose this: research/part-07/people.md.
    """
    lat = np.array([s["lat"] for s in towns])
    lon = np.array([s["lon"] for s in towns])
    people = np.array([min(s["people"], EACH) for s in towns])
    row = np.floor(lat)
    width = 1 / np.cos(np.radians(row + 0.5))
    column = np.floor(lon / width)
    _, first, square = np.unique(row * 1000 + column, return_index=True, return_inverse=True)
    dry = np.array([land.share(column[i] * width[i], row[i], width[i]) for i in first])
    part = np.sqrt(np.bincount(square, weights=people) * dry) / np.bincount(square)
    return part[square] / part[square].sum()


def weigh(towns: list[dict], raw: dict, itu: list[dict], land: Land) -> list[dict]:
    """The economies with their people, and in every settlement the people for whom it stands.

    Each settlement has its own people, and its part of those whom the table does not list. If the table
    lists too many, all shrink.
    """
    code = {e["iso2"]: e["code"] for e in raw["economies"]} | TERRITORY
    known = {e["code"]: e for e in raw["economies"]}
    out = {}
    for s in towns:
        c = code[s["country"]]
        e = out.setdefault(c, {"code": c, **{k: known.get(c, {}).get(k) for k in ("region", "population", "onlinePercent", "onlineYear")}, "towns": []})
        e["towns"].append(s)
    missing = [c for c, e in known.items() if e["population"] and c not in out]
    if missing:
        raise ValueError(f"no settlement in {missing}")
    for e in out.values():
        e["listed"] = sum(s["people"] for s in e["towns"])
        e["region"] = REGIONS.index(e["region"] or REGIONS[-1])
        e["people"] = e["population"] or e["listed"]
    for r, row in enumerate(itu):
        here = [e for e in out.values() if e["region"] == r]
        row["factor"] = (row["online"] + row["offline"]) * 1e6 / sum(e["people"] for e in here)
        for e in here:
            e["people"] *= row["factor"]
            shrink = min(1, e["people"] / e["listed"])
            rest = e["people"] - e["listed"] * shrink
            for s, part in zip(e["towns"], countryside(e["towns"], land), strict=True):
                s["standsFor"] = s["people"] * shrink + part * rest
    return sorted(out.values(), key=lambda e: e["code"])


def places(economies: list[dict], land: Land) -> dict[str, np.ndarray]:
    """A settlement as places with equal numbers of people on its disc, like the seeds of a sunflower.

    Seeds in the sea are left out, and more are sown farther out until there are enough.
    """
    lon, lat, people, whose = [], [], [], []
    for i, e in enumerate(economies):
        for s in e["towns"]:
            n = int(np.ceil(s["standsFor"] / PLACE))
            x0, y0 = s["lon"], s["lat"]
            k = np.arange(12 * n if n > 1 else 1)
            km, turn = radius(s["standsFor"]) * np.sqrt(k / n), k * np.pi * (3 - np.sqrt(5))
            y = y0 + np.degrees(km * np.cos(turn) / EARTH_KM)
            x, y = stored(x0 + np.degrees(km * np.sin(turn) / EARTH_KM) / np.cos(np.radians(y0)), y)
            good = land.at(x, y)
            x, y = x[good][:n], y[good][:n]
            lon += x.tolist()
            lat += y.tolist()
            people += [s["standsFor"] / len(x)] * len(x)
            whose += [i] * len(x)
    return {"lon": np.array(lon), "lat": np.array(lat), "people": np.array(people), "economy": np.array(whose)}


# ── A point for every million ───────────────────────────────────────────────


def along_curve(x: np.ndarray, y: np.ndarray, order: int = 14) -> np.ndarray:
    """Place on Hilbert's curve through a square of 2^order cells: neighbours on it are neighbours on the map."""
    x, y, d = x.astype(np.int64), y.astype(np.int64), np.zeros(x.shape, np.int64)
    s = 1 << (order - 1)
    while s:
        rx, ry = (x & s) > 0, (y & s) > 0
        d += s * s * ((3 * rx) ^ ry)
        flip = ~ry & rx
        x, y = np.where(flip, s - 1 - (x & (s - 1)), x & (s - 1)), np.where(flip, s - 1 - (y & (s - 1)), y & (s - 1))
        x, y = np.where(ry, x, y), np.where(ry, y, x)
        s >>= 1
    return d


def middle(p: np.ndarray, w: np.ndarray) -> int:
    """The one nearest to the spot with the least way for all (Weiszfeld), so in the city, not beside it."""
    m = np.average(p, axis=0, weights=w)
    for _ in range(40):
        pull = w / np.maximum(np.sqrt(np.einsum("ij,ij->i", p - m, p - m)), 1e-5)
        m = np.einsum("i,ij->j", pull, p) / pull.sum()
    return int(np.argmin(np.einsum("ij,ij->i", p - m, p - m)))


def points_of(where: dict[str, np.ndarray], count: int) -> np.ndarray:
    """Cuts the curve through these places into `count` stretches with the same number of people.

    One economy after the other, so that each has a point for every million of its own and only the
    stretch between two of them is shared. The economies follow each other along the same curve.
    """
    # Cells of 2.5 minutes of arc are fine enough for the order.
    column, row = np.floor((where["lon"] + 180) * 24), np.floor((90 - where["lat"]) * 24)
    people, whose = where["people"], where["economy"]
    sums = np.maximum(np.bincount(whose, weights=people), 1e-9)
    middles = [(np.bincount(whose, weights=people * v) / sums).astype(np.int64) for v in (column, row)]
    order = np.lexsort((along_curve(column, row), whose, along_curve(*middles)[whose]))
    end = np.cumsum(people[order])
    end *= count / end[-1]
    end[-1] = count
    start = np.concatenate([[0], end[:-1]])
    at = unit(where["lon"][order], where["lat"][order])
    out = []
    for i in range(count):
        # Places that lie across an end belong to both stretches, each with its part.
        a = np.searchsorted(end, i, side="right")
        b = np.searchsorted(start, i + 1, side="left")
        # But only one point can stand there.
        a += bool(out) and out[-1] == a
        part = np.minimum(end[a:b], i + 1) - np.maximum(start[a:b], i)
        out.append(a + middle(at[a:b], part))
    return order[out]


# ── Online or offline ───────────────────────────────────────────────────────


def shares(economies: list[dict]) -> np.ndarray:
    """The latest share of every economy; those without one begin with the mean of their region."""
    s = np.array([np.nan if e["onlinePercent"] is None else e["onlinePercent"] / 100 for e in economies])
    region, people = np.array([e["region"] for e in economies]), np.array([e["people"] for e in economies])
    for r in range(len(REGIONS)):
        have = (region == r) & ~np.isnan(s)
        s[(region == r) & np.isnan(s)] = np.average(s[have], weights=people[have])
    return s


def moved(s: np.ndarray, k: float) -> np.ndarray:
    """All shares moved by the same factor of their odds: none passes 0 or 1, and their order stays."""
    return k * s / (1 - s + k * s)


def fitted(s: np.ndarray, online: int) -> float:
    """The factor with which the shares of these points add up to `online`."""
    low, high = 1e-6, 1e6
    for _ in range(200):
        k = (low * high) ** 0.5
        low, high = (k, high) if moved(s, k).sum() < online else (low, k)
    return (low * high) ** 0.5


def choose(chance: np.ndarray, count: int, rng) -> np.ndarray:
    """Systematic choice: every point with its own chance, and `count` together."""
    end = np.cumsum(chance)
    end *= count / end[-1]
    ticks = np.arange(count) + rng.random()
    out = np.zeros(len(chance), bool)
    out[np.searchsorted(end, ticks, side="right")] = True
    return out


# ── The numbers of the ITU ──────────────────────────────────────────────────


def whole(values: list[float]) -> list[int]:
    """Whole numbers with the rounded sum of the values; the largest remainders go up."""
    out = [int(v) for v in values]
    by_rest = sorted(range(len(values)), key=lambda i: out[i] - values[i])
    for i in by_rest[: round(sum(values)) - sum(out)]:
        out[i] += 1
    return out


def itu_numbers() -> list[dict]:
    """Millions online and offline in every region, and what the world has besides them."""
    d = json.loads((RAW / "traffic.json").read_text(encoding="utf-8"))["offline"]
    records = json.loads((ROOT / "data/raw/machines/connected.json").read_text(encoding="utf-8"))["records"]
    world = float(next(r for r in records if r["id"] == "people-online-2026")["value"].replace(",", ""))
    rows = [(v["onlineMillion"], v["offlineMillionCalculated"]) for v in (d["regions"][r] for r in REGIONS[:-1])]
    rows.append((world - sum(r[0] for r in rows), d["worldOfflineMillionCalculated"] - sum(r[1] for r in rows)))
    online, offline = whole([r[0] for r in rows]), whole([r[1] for r in rows])
    return [
        {"region": name, "online": r[0], "offline": r[1], "pointsOnline": a, "pointsOffline": b}
        for name, r, a, b in zip(REGIONS, rows, online, offline, strict=True)
    ]


# ── The file ────────────────────────────────────────────────────────────────


def packed(points: list[dict], header: dict) -> bytes:
    """"HWCP", the length of the header, the header (JSON), then longitudes, latitudes and traits.

    Longitude and latitude: 16 bits each, all high bytes first. A trait: bit 0 offline, bits 1 to 3 the region.
    """
    lon = np.array([p["lon"] for p in points])
    lat = np.array([p["lat"] for p in points])
    body = b""
    for v in ((lon + 180) / 360, (lat + 90) / 180):
        n = np.clip(np.round(v * 65536), 0, 65535).astype(np.uint16)
        body += (n >> 8).astype(np.uint8).tobytes() + (n & 255).astype(np.uint8).tobytes()
    body += bytes(p["region"] << 1 | p["offline"] for p in points)
    text = json.dumps(header, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    return b"HWCP" + struct.pack("<I", len(text)) + text + body


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("settlements", type=Path, help="cities500.zip of GeoNames")
    parser.add_argument("--out", type=Path, default=None, help="write both files here, for tests")
    args = parser.parse_args()

    itu = itu_numbers()
    listed = settlements(args.settlements)
    cities = joined([dict(s) for s in listed])
    # A small island that the map does not know has no country around it for which it could stand.
    land = Land()
    towns = [s for s in cities if land.ashore(s)]
    economies = weigh(towns, json.loads((RAW / "people.json").read_text(encoding="utf-8")), itu, land)
    where = places(economies, land)
    share = shares(economies)
    region = np.array([e["region"] for e in economies])

    rng = np.random.default_rng(SEED)
    points, used = [], np.zeros(len(economies))
    for r, row in enumerate(itu):
        mine = np.flatnonzero(region[where["economy"]] == r)
        chosen = mine[points_of({k: v[mine] for k, v in where.items()}, row["pointsOnline"] + row["pointsOffline"])]
        # First by economy, so that each gets its share, then along the curve, so that it gets it everywhere.
        chosen = chosen[np.argsort(where["economy"][chosen], kind="stable")]
        s = share[where["economy"][chosen]]
        row["odds"] = fitted(s, row["pointsOnline"])
        used[region == r] = moved(share[region == r], row["odds"])
        offline = choose(1 - moved(s, row["odds"]), row["pointsOffline"], rng)
        points += [
            {"lon": float(where["lon"][k]), "lat": float(where["lat"][k]), "economy": int(where["economy"][k]), "region": r, "offline": int(off)}
            for k, off in zip(chosen, offline, strict=True)
        ]

    header = {
        "count": len(points),
        "each": EACH,
        "online": sum(1 - p["offline"] for p in points),
        "offline": sum(p["offline"] for p in points),
        "regions": REGIONS,
        "seed": SEED,
    }
    data = packed(points, header)
    report = header | summary(points, itu, economies, where, used, land, (len(listed), len(cities), len(towns)))
    report["file"] = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
    binary = (args.out or ROOT / "static/data/space") / "people.bin"
    numbers = (args.out or ROOT / "data/processed/space") / "people.json"
    binary.write_bytes(data)
    numbers.write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{binary}: {len(points)} points, {header['offline']} offline, {len(data)} bytes")
    print(json.dumps(report["settlements"] | report["checks"], indent=1))


def summary(points, itu, economies, where, used, land, numbers) -> dict:
    count = np.bincount([p["economy"] for p in points], minlength=len(economies))
    away = np.bincount([p["economy"] for p in points if p["offline"]], minlength=len(economies))
    people = np.array([e["people"] for e in economies])
    counted = np.array([min(e["listed"], e["people"]) for e in economies])

    def squares(lon, lat, weights=None):
        at = np.minimum((90 - np.asarray(lat)) // 10, 17) * 36 + (np.asarray(lon) + 180) // 10 % 36
        return np.bincount(at.astype(int), weights=weights, minlength=648)

    lon, lat = [p["lon"] for p in points], [p["lat"] for p in points]
    wrong = np.abs(squares(lon, lat) - squares(where["lon"], where["lat"], where["people"] / EACH))
    top = np.argsort(-people)[:10]
    year = np.array([e["onlineYear"] or 0 for e in economies])
    return {
        "settlements": {
            "listed": numbers[0],
            "partsOfOthers": numbers[0] - numbers[1],
            "farFromLand": numbers[1] - numbers[2],
            "used": numbers[2],
            "peopleInThemPercent": round(float(counted.sum() / people.sum() * 100), 1),
        },
        "regionsOfItu": [
            {
                "region": row["region"],
                "online": round(row["online"], 1),
                "offline": round(row["offline"], 1),
                "pointsOnline": row["pointsOnline"],
                "pointsOffline": row["pointsOffline"],
                "populationFactor": round(row["factor"], 4),
                "oddsFactor": round(row["odds"], 4),
            }
            for row in itu
        ],
        "checks": {
            "largestTenSharePercent": round(float(people[top].sum() / people.sum() * 100), 2),
            "largestTenPointsPercent": round(float(count[top].sum() / len(points) * 100), 2),
            "economyLargestDifferencePoints": round(float(np.abs(count - people / EACH).max()), 2),
            "squaresOfTenDegreesMisplacedPercent": round(float(wrong.sum() / 2 / len(points) * 100), 2),
            "pointsInTheSea": int((~land.at(lon, lat)).sum()),
            "pointsOnTheSameSpot": len(points) - len(set(zip(lon, lat, strict=True))),
            "populationByYearOfSharePercent": {
                str(y): round(float(people[year == y].sum() / people.sum() * 100), 2) for y in sorted(set(year.tolist()), reverse=True)
            },
        },
        "economies": [
            {
                "code": e["code"],
                "region": REGIONS[e["region"]],
                "million": round(e["people"] / 1e6, 2),
                "settlements": len(e["towns"]),
                "listedPercent": round(e["listed"] / e["people"] * 100, 1),
                "points": int(count[i]),
                "offline": int(away[i]),
                "publishedPercent": e["onlinePercent"],
                "publishedYear": e["onlineYear"],
                "usedPercent": round(float(used[i] * 100), 1),
            }
            for i, e in sorted(enumerate(economies), key=lambda x: -x[1]["people"])
        ],
    }


if __name__ == "__main__":
    main()
