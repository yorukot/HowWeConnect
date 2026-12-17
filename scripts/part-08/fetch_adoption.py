"""Internet use of every economy from 1990, and the totals of the ITU: downloads once, then builds the tables of Part 08.

Downloads, each file once, to .work/part-08/adoption/<folder>/ (not part of the repository):
  un-sdg/           UN SDG Global Database, series IT_USE_ii99 (indicator 17.8.1): every value with its "Nature"
                    (C country data, E estimate) and its source. Values 2000 to 2025.
  owid-share/       Our World in Data, "Share of the population using the Internet": World Bank WDI release 129
                    (July 2026), the only copy of IT.NET.USER.ZS for 1990 to 1999 that we could read.
  worldbank/        World Bank API, IT.NET.USER.ZS 2000-2026 (release of 2026-11-11), the list of economies with
                    income groups, and SP.POP.TOTL. On 2026-12-17 the API did not answer at all, so the copies of
                    Part 07 (.work/part-07/people/worldbank, same day) are used; see research/part-08/internet-adoption.md.
  un-wpp/           UN World Population Prospects 2024, demographic indicators (medium), and the notes on locations.
  itu-aggregates/   ITU workbook "Key ICT indicators for the world and special regions", version November 2026.
  natural-earth/    Natural Earth 1:50m admin 0 countries (GeoJSON of the repository nvkelso/natural-earth-vector).

Builds:
  data/processed/part-08/adoption/country-year.csv     share of every economy and year, with a flag; missing is empty
  data/processed/part-08/adoption/economies.csv        names, codes, ITU region, income group, latest value
  data/processed/part-08/adoption/groups.csv           ITU totals: world, regions, income groups, urban and rural
  data/processed/part-08/adoption/world-check.csv      the sum of the economies against the totals of the ITU
  data/processed/part-08/adoption/present.csv          2025 and 2026: shares moved to ITU's regional totals (calculated)
  data/processed/part-08/adoption/summary.json         counts and checks
  data/processed/part-08/population/country-year.csv   population of every economy, 1990-2026
  data/processed/part-08/geography/admin0-50m.geojson  borders with a few properties, coordinates to 0.001 degree
  data/processed/part-08/geography/admin0-codes.csv    codes of Natural Earth, ISO, World Bank and of our tables
  data/raw/part-08/geography/ne_50m_admin_0_countries.geojson.xz   the file of Natural Earth, unchanged (public domain)
  .work/part-08/adoption/processed/country-year-with-un.csv  the same table with the values only the UN SDG database
                    has (Taiwan, 16 territories) and, per value, whether it is country data or an ITU estimate. The
                    terms of the UN site do not allow redistribution, so this table is kept out of data/.

Rules of the network: one request per file, User-Agent internet-research/1.0, a pause between requests, no retry. An
answer other than 200 stops the run; the site is then not asked again (see the brief of Part 08).

Run:  .venv/bin/python -I scripts/part-08/fetch_adoption.py            downloads what is missing, then builds
      .venv/bin/python -I scripts/part-08/fetch_adoption.py --offline  builds from the files already there
Method and limits: research/part-08/internet-adoption.md and research/part-08/population.md.
"""

import argparse
import csv
import datetime
import gzip
import hashlib
import io
import json
import lzma
import re
import shutil
import sys
import time
import urllib.error
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-08/adoption"
PART07 = ROOT / ".work/part-07/people/worldbank"
OUT = ROOT / "data/processed/part-08/adoption"
POPULATION = ROOT / "data/processed/part-08/population"
GEOGRAPHY = ROOT / "data/processed/part-08/geography"
RAW_GEOGRAPHY = ROOT / "data/raw/part-08/geography"
AGENT = "internet-research/1.0"
PAUSE = 3

FIRST, LAST = 1990, 2025  # years with values of economies
POPULATION_YEARS = range(1990, 2027)

WB = "https://api.worldbank.org/v2"
WPP = "https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/"
OWID = "https://ourworldindata.org/grapher/share-of-individuals-using-the-internet"
FILES = {
    # folder: [(file, address)]
    "un-sdg": [("IT_USE_ii99.json", "https://unstats.un.org/sdgapi/v1/sdg/Series/Data?seriesCode=IT_USE_ii99&pageSize=20000")],
    "owid-share": [
        ("share.csv", OWID + ".csv?v=1&csvType=full&useColumnShortNames=true"),
        ("metadata.json", OWID + ".metadata.json?v=1&csvType=full&useColumnShortNames=true"),
        ("full-metadata.json", "https://api.ourworldindata.org/v1/indicators/1294130.metadata.json"),
    ],
    "worldbank": [
        ("online.json", WB + "/country/all/indicator/IT.NET.USER.ZS?format=json&per_page=20000&date=2000:2026"),
        ("countries.json", WB + "/country?format=json&per_page=400"),
        ("population.json", WB + "/country/all/indicator/SP.POP.TOTL?format=json&per_page=2000&date=2023:2026"),
    ],
    "un-wpp": [
        ("WPP2024_Demographic_Indicators_Medium.csv.gz", WPP + "WPP2024_Demographic_Indicators_Medium.csv.gz"),
        ("WPP2024_Locations_notes.csv", WPP + "WPP2024_Locations_notes.csv"),
        ("downloads.json", "https://population.un.org/wpp/assets/downloads.json"),
    ],
    "itu-aggregates": [
        (
            "ITU_regional_global_Key_ICT_indicator_aggregates_Nov_2026.xlsx",
            "https://www.itu.int/en/ITU-D/Statistics/Documents/facts/ITU_regional_global_Key_ICT_indicator_aggregates_Nov_2026.xlsx",
        )
    ],
    "natural-earth": [
        (
            "ne_50m_admin_0_countries.geojson",
            "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson",
        ),
        ("VERSION", "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/VERSION"),
    ],
}
# Copies made the same day by Part 07, with the same addresses, used before asking the World Bank again.
EARLIER = {"worldbank": PART07}

# ITU regions as in its tables. "Other economies" is what the world has more than the six.
REGIONS = ("Africa", "Americas", "Arab States", "Asia-Pacific", "CIS", "Europe")
INCOME = ("Low-income", "Lower-middle-income", "Upper-middle-income", "High-income")
SPECIAL = ("Least Developed Countries (LDCs)", "Land Locked Developing Countries (LLDCs)", "Small Island Developing States (SIDS)")


# ── Downloads ───────────────────────────────────────────────────────────────


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def download(offline: bool) -> dict:
    """Fetches what is missing. Returns the manifest: address, time, size and SHA-256 of every file."""
    manifest_path = WORK / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    first = True
    for folder, files in FILES.items():
        for name, url in files:
            path = WORK / folder / name
            key = f"{folder}/{name}"
            if not path.exists() and folder in EARLIER and (EARLIER[folder] / name).exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(EARLIER[folder] / name, path)
                manifest[key] = {"url": url, "copiedFrom": str((EARLIER[folder] / name).relative_to(ROOT))}
            if not path.exists():
                if offline:
                    sys.exit(f"missing {path}; run without --offline")
                if not first:
                    time.sleep(PAUSE)
                first = False
                print("GET", url, flush=True)
                request = urllib.request.Request(url, headers={"User-Agent": AGENT})
                try:
                    with urllib.request.urlopen(request, timeout=300) as answer:
                        if answer.status != 200:
                            sys.exit(f"{url} answered {answer.status}: stop, do not ask this site again")
                        data = answer.read()
                except (urllib.error.URLError, TimeoutError) as error:
                    sys.exit(f"{url}: {error}. Stop; do not ask this site again today.")
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
                manifest[key] = {"url": url}
            entry = manifest.setdefault(key, {"url": url})
            entry.setdefault("retrieved", datetime.datetime.fromtimestamp(path.stat().st_mtime, datetime.UTC).isoformat(timespec="seconds"))
            entry["bytes"] = path.stat().st_size
            entry["sha256"] = sha256(path)
    manifest_path.write_text(json.dumps(manifest, indent=1) + "\n")
    return manifest


# ── Reading ─────────────────────────────────────────────────────────────────


def workbook(path: Path) -> dict[str, dict[int, dict[int, object]]]:
    """Every sheet of an .xlsx file as {row: {column: value}}, both counted from 1."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    rel = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
    archive = zipfile.ZipFile(path)
    shared = [
        "".join(t.text or "" for t in si.iter(f"{{{ns['m']}}}t"))
        for si in ET.fromstring(archive.read("xl/sharedStrings.xml")).findall("m:si", ns)
    ]
    targets = {r.get("Id"): r.get("Target") for r in ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))}
    sheets = {}
    for sheet in ET.fromstring(archive.read("xl/workbook.xml")).find("m:sheets", ns):
        target = targets[sheet.get(rel)].lstrip("/")
        rows: dict[int, dict[int, object]] = {}
        for cell in ET.fromstring(archive.read(target if target.startswith("xl/") else "xl/" + target)).iter(f"{{{ns['m']}}}c"):
            v, kind = cell.find("m:v", ns), cell.get("t")
            if v is None:
                continue
            value = shared[int(v.text)] if kind == "s" else v.text if kind in ("str", "b", "e") else float(v.text)
            letters, number = re.match(r"([A-Z]+)(\d+)", cell.get("r")).groups()
            column = 0
            for ch in letters:
                column = column * 26 + ord(ch) - 64
            rows.setdefault(int(number), {})[column] = value
        sheets[sheet.get("name")] = rows
    return sheets


def itu_groups(path: Path) -> list[dict]:
    """Internet use of the world, the ITU regions, income groups and special groups, total, urban and rural."""
    sheets = workbook(path)
    out = []
    totals = sheets["Global and regional totals"]
    head = next(r for r, row in totals.items() if row.get(1) == "Individuals using the Internet")
    years = totals[head + 1]
    millions = {c: int(y) for c, y in years.items() if c < 24}
    percent = {c: int(y) for c, y in years.items() if c > 24}
    for r in range(head + 2, head + 20):
        row = totals.get(r, {})
        name = row.get(1)
        if not name:
            continue
        if str(name).startswith("Individuals owning"):
            break
        for c, y in millions.items():
            share_column = next(k for k, v in percent.items() if v == y)
            m, p = row.get(c), row.get(share_column)
            if isinstance(m, float) or isinstance(p, float):
                out.append({"group": name, "area": "total", "year": y, "users_million": m if isinstance(m, float) else None,
                            "share_percent": p if isinstance(p, float) else None, "cell": f"Global and regional totals!R{r}"})
    split = sheets["Breakdown by urban-rural area"]
    head = next(r for r, row in split.items() if str(row.get(1, "")).startswith("Percentage of individuals using the Internet"))
    areas = split[head + 1]
    years = split[head + 2]
    area_of = {}
    for c in sorted(years):
        start = max(k for k in areas if k <= c)
        area_of[c] = areas[start].lower()
    for r in range(head + 3, head + 25):
        row = split.get(r, {})
        name = row.get(1)
        if not name:
            continue
        if name == "Notes:":
            break
        for c, y in years.items():
            if area_of[c] == "total":
                continue
            if isinstance(row.get(c), float):
                out.append({"group": name, "area": area_of[c], "year": int(y), "users_million": None, "share_percent": row[c],
                            "cell": f"Breakdown by urban-rural area!R{r}"})
    return out


def wpp_locations(path: Path) -> tuple[dict, dict]:
    """Countries and areas of WPP 2024: {iso3: {...}} and population {iso3: {year: people}} on 1 July."""
    places, people = {}, {}
    with gzip.open(path, "rt", encoding="utf-8-sig") as file:
        for r in csv.DictReader(file):
            if r["LocTypeName"] != "Country/Area" or not FIRST <= int(r["Time"]) <= max(POPULATION_YEARS):
                continue
            iso3 = r["ISO3_code"]
            places[iso3] = {"iso3": iso3, "m49": int(r["LocID"]), "name": r["Location"], "notes": r["Notes"]}
            people.setdefault(iso3, {})[int(r["Time"])] = float(r["TPopulation1July"]) * 1000
    return places, people


def world_bank(folder: Path) -> tuple[dict, dict, dict]:
    """Shares 2000-2025 {iso3: {year: percent}}, economies {iso3: metadata}, population 2025."""
    economies = {c["id"]: c for c in json.loads((folder / "countries.json").read_text())[1] if c["region"]["value"] != "Aggregates"}
    shares: dict[str, dict[int, float]] = {}
    for r in json.loads((folder / "online.json").read_text())[1]:
        if r["countryiso3code"] in economies and r["value"] is not None:
            shares.setdefault(r["countryiso3code"], {})[int(r["date"])] = float(r["value"])
    population = {}
    for r in json.loads((folder / "population.json").read_text())[1]:
        if r["countryiso3code"] in economies and r["value"] is not None and r["date"] == "2025":
            population[r["countryiso3code"]] = float(r["value"])
    return shares, economies, population


def owid(folder: Path) -> dict:
    """{iso3: {year: percent}} of the economies; Kosovo has the code OWID_KOS there."""
    out: dict[str, dict[int, float]] = {}
    with open(folder / "share.csv", encoding="utf-8") as file:
        for r in csv.DictReader(file):
            code = "XKX" if r["code"] == "OWID_KOS" else r["code"]
            if code and not code.startswith(("OWID_", "WB_")):
                out.setdefault(code, {})[int(r["year"])] = float(r["it_net_user_zs"])
    return out


def sdg(path: Path, m49: dict[int, str]) -> dict:
    """{iso3: {year: (percent, nature, source, footnote)}}, both sexes, from the UN SDG Global Database."""
    out: dict[str, dict[int, tuple]] = {}
    for r in json.loads(path.read_text())["data"]:
        iso3 = m49.get(int(r["geoAreaCode"]))
        if iso3 and r["dimensions"]["Sex"] == "BOTHSEX":
            parts = (x.strip().rstrip(".") for f in r["footnotes"] for x in re.split(r"\.\s+", f))
            note = ". ".join(dict.fromkeys(x for x in parts if x))
            out.setdefault(iso3, {})[int(r["timePeriodStart"])] = (float(r["value"]), r["attributes"]["Nature"], r["source"].strip(), note)
    return out


# ── Building ────────────────────────────────────────────────────────────────


def series(wb: dict, early: dict, un: dict, codes: list[str], with_un: bool) -> tuple[dict, dict]:
    """Published values {iso3: {year: (percent, source)}} and their nature {iso3: {year: (nature, source, note)}}.

    2000-2025 from the World Bank (latest release), 1990-1999 from the same indicator in the release of July 2026
    (via Our World in Data), and, if with_un, the UN SDG database where the World Bank has no value (Taiwan and
    16 small territories). The terms of the UN site do not allow redistribution, so those stay in .work.
    """
    values, nature = {}, {}
    for c in codes:
        v = {}
        for y, x in early.get(c, {}).items():
            if FIRST <= y < 2000:
                v[y] = (x, "owid-internet-share")
        for y, x in wb.get(c, {}).items():
            if y <= LAST:
                v[y] = (x, "worldbank-internet-users")
        for y, (x, kind, source, note) in un.get(c, {}).items():
            if with_un and FIRST <= y <= LAST and y not in v:
                v[y] = (x, "un-sdg-internet-use")
        n = {}
        for y, (x, _) in v.items():
            if y in un.get(c, {}):
                ux, kind, source, note = un[c][y]
                same = abs(ux - x) <= 0.051
                n[y] = ({"C": "country-data", "E": "itu-estimate"}.get(kind, kind) if same else "unknown", source if same else "", note if same else "")
            else:
                n[y] = ("unknown", "", "")
        values[c], nature[c] = v, n
    return values, nature


def filled(values: dict[int, tuple]) -> dict[int, dict]:
    """Every year FIRST..LAST: published, interpolated between two published values, or missing. Never extrapolated."""
    years = sorted(values)
    out = {}
    for y in range(FIRST, LAST + 1):
        if y in values:
            out[y] = {"share": values[y][0], "flag": "published", "source": values[y][1], "note": ""}
            continue
        before = [a for a in years if a < y]
        after = [b for b in years if b > y]
        if before and after:
            a, b = before[-1], after[0]
            share = values[a][0] + (values[b][0] - values[a][0]) * (y - a) / (b - a)
            out[y] = {"share": share, "flag": "interpolated", "source": "calculated", "note": f"linear between {a} and {b}"}
        else:
            out[y] = {"share": None, "flag": "missing", "source": "", "note": "after the last published value" if before else "before the first published value" if after else "no published value"}
    return out


def moved(s: float, k: float) -> float:
    """A share moved by a factor of its odds: it cannot pass 0 or 1, and the order of shares stays (Part 07)."""
    return k * s / (1 - s + k * s)


def factor(shares: list[float], weights: list[float], target: float) -> float:
    low, high = 1e-6, 1e6
    for _ in range(200):
        k = (low * high) ** 0.5
        mean = sum(moved(s, k) * w for s, w in zip(shares, weights, strict=True)) / sum(weights)
        low, high = (k, high) if mean < target else (low, k)
    return (low * high) ** 0.5


def write_csv(path: Path, rows: list[dict], columns: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as file:
        w = csv.DictWriter(file, columns, lineterminator="\n")
        w.writeheader()
        for r in rows:
            w.writerow({k: ("" if r.get(k) is None else r[k]) for k in columns})


def number(x: float | None, digits: int) -> str | None:
    if x is None:
        return None
    text = f"{x:.{digits}f}".rstrip("0").rstrip(".")
    return "0" if text in ("-0", "") else text


# ── Geography ───────────────────────────────────────────────────────────────

# Shapes of Natural Earth whose people and values are counted under another code in our tables.
SHAPE_DATA = {
    "KOS": ("XKX", "Kosovo: World Bank and WPP code XKX; Natural Earth ISO_A3 is -99"),
    "SOL": ("SOM", "Somaliland is drawn apart; WPP, the World Bank and ITU count it with Somalia"),
    "CYN": ("CYP", "Northern Cyprus is drawn apart; WPP counts the whole island as Cyprus (note 11)"),
    "SAH": ("ESH", "Western Sahara; WPP has its population, the World Bank and ITU have no value for it"),
    "PSX": ("PSE", "Palestine; World Bank code PSE (formerly WBG), WPP 'State of Palestine'"),
    "SDS": ("SSD", "South Sudan; Natural Earth ADM0_A3 is SDS"),
    "ALD": ("FIN", "Aland; WPP counts it with Finland (note 18)"),
    "IOA": ("AUS", "Christmas Island and the Cocos Islands; counted with Australia"),
    "ATC": ("AUS", "Ashmore and Cartier Islands; no people; counted with Australia"),
    "KAS": (None, "Siachen Glacier, claimed by India and Pakistan; no data"),
    "ATA": (None, "Antarctica; no data"),
    "ATF": (None, "French Southern and Antarctic Lands; no permanent population in WPP"),
    "HMD": (None, "Heard Island and McDonald Islands; no people"),
    "SGS": (None, "South Georgia; no permanent population in WPP"),
    "IOT": (None, "British Indian Ocean Territory; no population in WPP"),
    "PCN": (None, "Pitcairn; not in WPP"),
    "NFK": ("AUS", "Norfolk Island; WPP counts it with Australia (note 33)"),
    "JEY": ("JEY", "Jersey; the World Bank has only the Channel Islands together (CHI)"),
    "GGY": ("GGY", "Guernsey; the World Bank has only the Channel Islands together (CHI)"),
}


def geography(path: Path, version: str, wpp: dict, wb_codes: set, itu_region: dict) -> tuple[list[dict], dict]:
    """The code of our tables for every shape, and a lighter copy of the shapes."""
    source = json.loads(path.read_text(encoding="utf-8"))
    rows, features = [], []
    for f in source["features"]:
        p = f["properties"]
        a3 = p["ADM0_A3"]
        if a3 in SHAPE_DATA:
            data, note = SHAPE_DATA[a3]
        else:
            data = p["ISO_A3_EH"] if p["ISO_A3_EH"] != "-99" else a3
            note = ""
            if p["ISO_A3"] == "-99" and p["ISO_A3_EH"] != "-99":
                note = f"ISO_A3 is -99 in Natural Earth; ISO_A3_EH {p['ISO_A3_EH']} used"
        if data is not None and data not in wpp:
            note = (note + "; " if note else "") + "not in WPP 2024"
        rows.append({
            "ne_adm0_a3": a3, "ne_name": p["NAME"], "ne_type": p["TYPE"], "ne_sovereignt": p["SOVEREIGNT"],
            "ne_iso_a3": p["ISO_A3"], "ne_iso_a3_eh": p["ISO_A3_EH"], "ne_wb_a3": p["WB_A3"], "ne_un_a3": p["UN_A3"],
            "data_iso3": data, "in_wpp": int(data in wpp) if data else 0, "in_worldbank": int(data in wb_codes) if data else 0,
            "itu_region": itu_region.get(data) if data else None, "note": note,
        })

        def rounded(x):
            return [rounded(v) for v in x] if isinstance(x[0], list) else [round(x[0], 3), round(x[1], 3)]

        g = f["geometry"]
        features.append({"type": "Feature", "properties": {"ne": a3, "iso3": data, "name": p["NAME"]},
                         "geometry": {"type": g["type"], "coordinates": rounded(g["coordinates"])}})
    light = {"type": "FeatureCollection", "naturalEarth": version, "features": features}
    return rows, light


# ── Main ────────────────────────────────────────────────────────────────────


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--offline", action="store_true", help="only build from the files already downloaded")
    args = parser.parse_args()
    manifest = download(args.offline)

    places, people = wpp_locations(WORK / "un-wpp/WPP2024_Demographic_Indicators_Medium.csv.gz")
    wb, wb_economies, wb_population = world_bank(WORK / "worldbank")
    early = owid(WORK / "owid-share")
    un = sdg(WORK / "un-sdg/IT_USE_ii99.json", {v["m49"]: k for k, v in places.items()})
    part07 = {e["code"]: e for e in json.loads((ROOT / "data/raw/space/people.json").read_text())["economies"]}
    itu_region = {c: e["region"] for c, e in part07.items() if e["region"]}
    groups = itu_groups(WORK / "itu-aggregates/ITU_regional_global_Key_ICT_indicator_aggregates_Nov_2026.xlsx")

    # Every economy of WPP (the population adds up to the world), and the Channel Islands of the World Bank.
    codes = sorted(set(places) | set(wb_economies))
    values, nature = series(wb, early, un, codes, with_un=False)
    values_un, nature_un = series(wb, early, un, codes, with_un=True)

    # Two releases of the same indicator must agree where both have a value.
    disagree = [(c, y) for c in codes for y in range(2000, LAST + 1) if y in wb.get(c, {}) and y in early.get(c, {}) and abs(wb[c][y] - early[c][y]) > 0.005]

    def tabled(values: dict, nature: dict) -> tuple[list[dict], dict]:
        table, latest = [], {}
        for c in codes:
            for y, v in filled(values[c]).items():
                n = nature[c].get(y, ("", "", ""))
                table.append({"iso3": c, "year": y, "share": number(v["share"], 4), "flag": v["flag"], "source": v["source"],
                              "note": v["note"], "nature": n[0] if v["flag"] == "published" else "", "nature_source": n[1], "un_note": n[2]})
            if values[c]:
                y = max(values[c])
                latest[c] = (values[c][y][0], y, values[c][y][1], nature[c][y][0])
        return table, latest

    table, latest = tabled(values, nature)
    table_un, latest_un = tabled(values_un, nature_un)
    write_csv(OUT / "country-year.csv", table, ["iso3", "year", "share", "flag", "source", "note"])
    work_out = WORK / "processed"
    write_csv(work_out / "country-year-with-un.csv", table_un, ["iso3", "year", "share", "flag", "source", "note", "nature", "nature_source", "un_note"])

    # Population of every economy of WPP 2024; estimates to 2023, projections from 2024.
    write_csv(POPULATION / "country-year.csv", [
        {"iso3": c, "year": y, "population": round(p[y]), "kind": "estimate" if y <= 2023 else "projection", "source": "un-wpp-2024-countries"}
        for c, p in sorted(people.items()) for y in POPULATION_YEARS
    ], ["iso3", "year", "population", "kind", "source"])

    income = {c: e["incomeLevel"]["value"] for c, e in wb_economies.items()}
    economies = []
    for c in codes:
        lv = latest.get(c)
        economies.append({
            # Taiwan is named "Taiwan" on screen in every part (WPP: "China, Taiwan Province of China").
            "iso3": c, "name": "Taiwan" if c == "TWN" else places[c]["name"] if c in places else wb_economies[c]["name"],
            "wb_name": wb_economies[c]["name"] if c in wb_economies else None, "m49": places[c]["m49"] if c in places else None,
            "itu_region": itu_region.get(c), "wb_income_2026": income.get(c), "wb_region": wb_economies[c]["region"]["value"].strip() if c in wb_economies else None,
            "population_2026": round(people[c][2026]) if c in people else None,
            "latest_share": number(lv[0], 4) if lv else None, "latest_year": lv[1] if lv else None, "latest_source": lv[2] if lv else None,
            "published_values": len(values[c]), "first_year": min(values[c]) if values[c] else None,
        })
    write_csv(OUT / "economies.csv", economies, ["iso3", "name", "wb_name", "m49", "itu_region", "wb_income_2026", "wb_region",
                                                 "population_2026", "latest_share", "latest_year", "latest_source", "published_values", "first_year"])

    write_csv(OUT / "groups.csv", [g | {"source": "itu-aggregates-nov-2026-people", "kind": "estimated"} for g in groups],
              ["group", "area", "year", "users_million", "share_percent", "source", "kind", "cell"])

    # The sum of the economies, with WPP population, against ITU's totals.
    itu_world = {g["year"]: g for g in groups if g["group"] == "World" and g["area"] == "total"}
    world_people = {y: sum(people[c][y] for c in people) for y in POPULATION_YEARS}
    check = []
    for y in range(FIRST, LAST + 1):
        row = {"year": y, "world_population_million": round(world_people[y] / 1e6, 1)}
        for kind in ("published", "interpolated"):
            ok = [r for r in table if r["year"] == y and r["iso3"] in people and r["flag"] in (("published",) if kind == "published" else ("published", "interpolated"))]
            covered = sum(people[r["iso3"]][y] for r in ok)
            users = sum(float(r["share"]) / 100 * people[r["iso3"]][y] for r in ok)
            row[f"{kind}_economies"] = len(ok)
            row[f"{kind}_covered_percent"] = round(covered / world_people[y] * 100, 2)
            row[f"{kind}_users_million"] = round(users / 1e6, 1)
            row[f"{kind}_share_of_covered_percent"] = round(users / covered * 100, 2) if covered else None
        row["itu_users_million"] = itu_world.get(y, {}).get("users_million")
        row["itu_share_percent"] = itu_world.get(y, {}).get("share_percent")
        check.append(row)
    write_csv(OUT / "world-check.csv", check, list(check[0]))

    # 2025 and 2026: the latest published share of every economy, moved by one factor of the odds per ITU region
    # so that the region has ITU's share. Calculated by us; not a published value of any economy. Economies in none
    # of the six regions (Taiwan, Puerto Rico, Kosovo, territories) keep their latest value: what ITU's world has
    # besides the regions is the difference of rounded numbers and too uncertain to aim at.
    by_group = {(g["group"], g["year"]): g for g in groups if g["area"] == "total"}
    present = []
    calibration = {}
    for year in (2025, 2026):
        for region in REGIONS:
            members = [c for c in people if itu_region.get(c) == region]
            with_value = [c for c in members if c in latest]
            # Economies without any value start at the mean of their region, weighted by people (as in Part 07).
            mean = sum(latest[c][0] / 100 * people[c][year] for c in with_value) / sum(people[c][year] for c in with_value)
            base = {c: (latest[c][0] / 100 if c in latest else mean) for c in members}
            target = by_group[(region, year)]["share_percent"] / 100
            k = factor([base[c] for c in members], [people[c][year] for c in members], target)
            calibration[f"{region} {year}"] = {"itu_share_percent": round(target * 100, 2), "odds_factor": round(k, 4),
                                               "economies": len(members), "without_value": len(members) - len(with_value)}
            for c in members:
                present.append({"iso3": c, "year": year, "share": number(moved(base[c], k) * 100, 2), "flag": "calculated",
                                "base_share": number(base[c] * 100, 4), "base_year": latest[c][1] if c in latest else None,
                                "itu_region": region, "odds_factor": round(k, 4), "source": "itu-aggregates-nov-2026-people"})
        for c in people:
            if itu_region.get(c) is None:
                lv = latest.get(c)
                present.append({"iso3": c, "year": year, "share": number(lv[0], 2) if lv else None, "flag": "latest-published" if lv else "missing",
                                "base_share": number(lv[0], 4) if lv else None, "base_year": lv[1] if lv else None,
                                "itu_region": None, "odds_factor": None, "source": lv[2] if lv else None})
    present.sort(key=lambda r: (r["year"], r["iso3"]))
    write_csv(OUT / "present.csv", present, ["iso3", "year", "share", "flag", "base_share", "base_year", "itu_region", "odds_factor", "source"])

    # Borders.
    version = (WORK / "natural-earth/VERSION").read_text().strip()
    codes_rows, light = geography(WORK / "natural-earth/ne_50m_admin_0_countries.geojson", version, places, set(wb_economies), itu_region)
    write_csv(GEOGRAPHY / "admin0-codes.csv", codes_rows, list(codes_rows[0]))
    (GEOGRAPHY / "admin0-50m.geojson").write_text(json.dumps(light, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    RAW_GEOGRAPHY.mkdir(parents=True, exist_ok=True)
    raw = (WORK / "natural-earth/ne_50m_admin_0_countries.geojson").read_bytes()
    (RAW_GEOGRAPHY / "ne_50m_admin_0_countries.geojson.xz").write_bytes(lzma.compress(raw, preset=9 | lzma.PRESET_EXTREME))

    # Counts for the research notes.
    published = [r for r in table if r["flag"] == "published"]
    flagged = {}
    for r in published:
        flagged.setdefault(r["year"], {}).setdefault(r["nature"] or "none", 0)
        flagged[r["year"]][r["nature"] or "none"] += 1
    latest_pop = {}
    for c, (s, y, src, n) in latest.items():
        if c in people:
            latest_pop.setdefault(y, 0)
            latest_pop[y] += people[c][2026]
    summary = {
        "built": datetime.date.today().isoformat(),
        "economies": len(codes),
        "economiesWithPopulation": len(people),
        "economiesWithAnyValue": sum(1 for c in codes if values[c]),
        "economiesWithoutValue": [c for c in codes if not values[c]],
        # Which economies only the UN SDG database covers, without its values: the UN terms of use do not allow
        # redistribution or derivative works (verification, research/part-08/verification.md). Values and the
        # counts of its country-data/estimate marks go to .work/part-08/adoption/processed/summary-un.json.
        "onlyInUnSdg": {c: {"years": f"{min(values_un[c])}-{max(values_un[c])}"} for c in codes if values_un[c] and not values[c]},
        "releasesDisagree2000to2025": disagree,
        "flags": {f: sum(1 for r in table if r["flag"] == f) for f in ("published", "interpolated", "missing")},
        "publishedZero": sum(1 for r in published if float(r["share"]) == 0),
        "latestYearByPopulation2026Percent": {str(y): round(p / world_people[2026] * 100, 2) for y, p in sorted(latest_pop.items(), reverse=True)},
        "latestOlderThan2023": sorted(
            [{"iso3": c, "year": latest[c][1], "share": latest[c][0], "million2026": round(people[c][2026] / 1e6, 2)}
             for c in latest if c in people and latest[c][1] < 2023 and people[c][2026] > 1e6], key=lambda x: -x["million2026"]),
        "noValueMillion2026": {c: round(people[c][2026] / 1e6, 3) for c in codes if c in people and not values[c]},
        "worldPopulationWpp": {str(y): round(world_people[y] / 1e6, 1) for y in (1990, 2000, 2010, 2020, 2024, 2025, 2026)},
        "calibration": calibration,
        "worldBankPopulation2025VsWpp": {
            "economies": len([c for c in wb_population if c in people]),
            "largestDifferencePercent": max(
                ((c, round((wb_population[c] / people[c][2025] - 1) * 100, 1)) for c in wb_population if c in people and people[c][2025] > 1e6),
                key=lambda x: abs(x[1]),
            ),
        },
        "files": {k: {"bytes": v["bytes"], "sha256": v["sha256"], "retrieved": v.get("retrieved")} for k, v in manifest.items()},
    }
    (OUT / "summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    # Kept out of data/: values and marks of the UN SDG database (UN terms of use).
    work_summary = {
        "onlyInUnSdg": {c: {"years": f"{min(values_un[c])}-{max(values_un[c])}", "latest": latest_un[c][:2]} for c in codes if values_un[c] and not values[c]},
        "natureByYear": {str(y): flagged[y] for y in sorted(flagged)},
    }
    (work_out / "summary-un.json").write_text(json.dumps(work_summary, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({k: summary[k] for k in ("economies", "economiesWithAnyValue", "flags", "publishedZero", "releasesDisagree2000to2025")}, indent=1))


if __name__ == "__main__":
    main()
