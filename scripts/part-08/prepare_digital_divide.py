"""Prepare the data of Part 08, scene 06 "The Last Mile": coverage gap, usage gap, barriers.

Run from the repository root:

    .venv/bin/python -I scripts/part-08/prepare_digital_divide.py

Every download is cached in .work/part-08/divide/<source>/ (git-ignored). A second run reads the
cache and makes no request. The research notes are in research/part-08/digital-divide.md and the
source records in data/sources/part08-divide.json.

Outputs, all in data/processed/part-08/divide/:

- coverage-usage.csv          ITU 2026 estimates for the world, ITU regions, income groups, LDCs,
                              LLDCs and SIDS: online, offline, mobile coverage by technology,
                              people beyond mobile broadband, urban and rural.
- coverage-usage-series.csv   The world from 2015 to 2026: coverage by technology and Internet use.
- gsma-mobile-internet.csv    GSMA's own partition (mobile internet users, usage gap, coverage gap).
                              Kept apart on purpose: it must not be mixed with the ITU table.
- country-coverage.csv        Latest country values of population coverage (ITU via the World Bank
                              Data Catalog) and the people beyond 3G and 4G that follow from them.
- country-electricity.csv     Country values of access to electricity, 2024 (SDG 7.1.1), from the World Bank
                              API (WDI EG.ELC.ACCS.ZS, .UR.ZS, .RU.ZS; CC BY 4.0).
- barriers.json               Short facts for the barriers, each with what it measures and its source.
- scene-numbers.json          The numbers proposed for the scene, with how they were calculated.
- meta.json                   Column definitions, source ids, checks and file hashes.
"""

from __future__ import annotations

import csv
import hashlib
import json
import shutil
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / ".work" / "part-08" / "divide"
OUT = ROOT / "data" / "processed" / "part-08" / "divide"
UA = "internet-research/1.0"

# ---------------------------------------------------------------------------------------------
# Downloads. One folder per source. Known hashes are checked so that a changed file is noticed.
# ---------------------------------------------------------------------------------------------

ITU_XLSX_URL = (
    "https://www.itu.int/en/ITU-D/Statistics/Documents/facts/"
    "ITU_regional_global_Key_ICT_indicator_aggregates_Nov_2026.xlsx"
)
ITU_XLSX_SHA = "f9a4f91991981105f05f536873ca6b6519a19b3bf57a92ffc4061bdc1dc5e0c7"
ITU_XLSX_EARLIER_COPY = ROOT / ".work" / "part-03" / "connected" / "itu-aggregates-nov-2026.xlsx"

WB_ITU_DH_URL = "https://datacatalogfiles.worldbank.org/ddh-published/0067055/DR0095956/ITU_DH.csv"
WB_ITU_DH_SHA = "0cf5466ff48d6a4597559de282e938fb08117dfcb6776dda414c80e3a7e7de29"

WB_POP_URL = (
    "https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL"
    "?format=json&per_page=20000&date=2018:2025"
)
SDG_URL = "https://unstats.un.org/sdgapi/v1/sdg/Series/Data?seriesCode={code}&pageSize=30000"
# Access to electricity straight from the World Bank (CC BY 4.0). The UN SDG copy (same values) falls under the UN
# terms of use, which do not allow redistribution; it is kept in .work only (verification, research/part-08/verification.md).
WB_ELEC_URL = "https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&date=2024&per_page=400"
WB_ELEC_EARLIER = ROOT / ".work" / "part-08" / "verification" / "worldbank-elec"
SDG_WORLD_URL = "https://unstats.un.org/sdgapi/v1/sdg/Series/Data?seriesCode={code}&areaCode=1&pageSize=500"

NE_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
    "ne_10m_admin_0_countries.geojson"
)
NE_EARLIER_COPY = ROOT / ".work" / "part-07" / "people" / "borders" / "ne_10m_admin_0_countries.geojson"

PEOPLE = ROOT / "data" / "raw" / "space" / "people.json"  # economies and ITU regions of Part 07


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def fetch(url: str, dest: Path, earlier: Path | None = None, expect: str | None = None) -> Path:
    """Return a cached copy of url. Copies an earlier download of the same file if there is one."""
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        if earlier is not None and earlier.exists():
            shutil.copyfile(earlier, dest)
        else:
            print(f"fetch {url}", file=sys.stderr)
            request = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(request, timeout=300) as response:
                if response.status != 200:
                    raise SystemExit(f"{url}: HTTP {response.status}. Stop; do not retry this site.")
                dest.write_bytes(response.read())
            time.sleep(2)
    if expect is not None and sha256(dest) != expect:
        raise SystemExit(f"{dest} has changed (sha256 {sha256(dest)}). Check the new release first.")
    return dest


def inputs() -> dict[str, Path]:
    return {
        "itu_xlsx": fetch(ITU_XLSX_URL, WORK / "itu" / "itu-aggregates-nov-2026.xlsx",
                          ITU_XLSX_EARLIER_COPY, ITU_XLSX_SHA),
        "itu_dh": fetch(WB_ITU_DH_URL, WORK / "wb-itu-datahub" / "ITU_DH.csv", None, WB_ITU_DH_SHA),
        "pop": fetch(WB_POP_URL, WORK / "worldbank" / "SP.POP.TOTL.json"),
        "sdg_3g": fetch(SDG_URL.format(code="IT_MOB_3GNTWK"), WORK / "unsdg" / "IT_MOB_3GNTWK.json"),
        "wb_elec": fetch(WB_ELEC_URL.format(code="EG.ELC.ACCS.ZS"), WORK / "worldbank-electricity" / "EG.ELC.ACCS.ZS-2024.json",
                         WB_ELEC_EARLIER / "elec-2024.json"),
        "wb_elec_urban": fetch(WB_ELEC_URL.format(code="EG.ELC.ACCS.UR.ZS"), WORK / "worldbank-electricity" / "EG.ELC.ACCS.UR.ZS-2024.json",
                               WB_ELEC_EARLIER / "EG.ELC.ACCS.UR.ZS-2024.json"),
        "wb_elec_rural": fetch(WB_ELEC_URL.format(code="EG.ELC.ACCS.RU.ZS"), WORK / "worldbank-electricity" / "EG.ELC.ACCS.RU.ZS-2024.json",
                               WB_ELEC_EARLIER / "EG.ELC.ACCS.RU.ZS-2024.json"),
        "sdg_school": fetch(SDG_WORLD_URL.format(code="SE_ACS_INTNT"), WORK / "unsdg" / "SE_ACS_INTNT-world.json"),
        "ne": fetch(NE_URL, WORK / "natural-earth" / "ne_10m_admin_0_countries.geojson", NE_EARLIER_COPY),
    }


# ---------------------------------------------------------------------------------------------
# A small reader for .xlsx files (the virtual environment has no openpyxl).
# ---------------------------------------------------------------------------------------------

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}


def read_xlsx(path: Path) -> dict[str, dict[str, str]]:
    """Every sheet as {cell reference: text}."""
    z = zipfile.ZipFile(path)
    shared: list[str] = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))
    book = ET.fromstring(z.read("xl/workbook.xml"))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    sheets = {}
    for s in book.find("m:sheets", NS):
        target = rels[s.get(f"{{{NS['r']}}}id")].lstrip("/")
        target = target if target.startswith("xl/") else "xl/" + target
        cells = {}
        for c in ET.fromstring(z.read(target)).iter(f"{{{NS['m']}}}c"):
            v = c.find("m:v", NS)
            if c.get("t") == "inlineStr":
                cells[c.get("r")] = "".join(t.text or "" for t in c.iter(f"{{{NS['m']}}}t"))
            elif v is not None:
                cells[c.get("r")] = shared[int(v.text)] if c.get("t") == "s" else v.text
        sheets[s.get("name")] = cells
    return sheets


def col_index(letters: str) -> int:
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n


def col_letters(n: int) -> str:
    s = ""
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def split_ref(ref: str) -> tuple[str, int]:
    i = next(i for i, ch in enumerate(ref) if ch.isdigit())
    return ref[:i], int(ref[i:])


def number(text: str | None) -> float | None:
    """A number, or None for "N/A", "NaN" and empty cells. Missing stays missing; it is never zero."""
    try:
        x = float(text)
    except (TypeError, ValueError):
        return None
    return None if x != x else x


# ITU's names of the groups, and ours.
GROUPS = {
    "World": ("world", "World"),
    "Africa": ("itu-region", "Africa"),
    "Americas": ("itu-region", "Americas"),
    "Arab States": ("itu-region", "Arab States"),
    "Asia-Pacific": ("itu-region", "Asia-Pacific"),
    "CIS": ("itu-region", "CIS"),
    "Europe": ("itu-region", "Europe"),
    "Low-income": ("income", "Low-income"),
    "Lower-middle-income": ("income", "Lower-middle-income"),
    "Upper-middle-income": ("income", "Upper-middle-income"),
    "High-income": ("income", "High-income"),
    "Least Developed Countries (LDCs)": ("special", "LDCs"),
    "Land Locked Developing Countries (LLDCs)": ("special", "LLDCs"),
    "Small Island Developing States (SIDS)": ("special", "SIDS"),
}
REGIONS = ["Africa", "Americas", "Arab States", "Asia-Pacific", "CIS", "Europe"]

TOTAL_BLOCKS = {
    "Population covered by a mobile-cellular network": "cov_any",
    "Population covered by at least a 3G mobile network": "cov_3g",
    "Population covered by at least an LTE/WiMAX mobile network": "cov_4g",
    "Population covered by at least a 5G mobile network": "cov_5g",
    "Individuals using the Internet": "online",
    "Individuals owning a mobile phone**": "phone",
}


def totals(sheet: dict[str, str]) -> dict:
    """{block: {group: {year: {"m": millions, "pct": percent, "abs_ref": cell, "pct_ref": cell}}}}"""
    rows: dict[int, dict[str, str]] = {}
    for ref, v in sheet.items():
        c, r = split_ref(ref)
        rows.setdefault(r, {})[c] = v
    out: dict = {}
    block = None
    years: dict[str, tuple[int, str]] = {}
    for r in sorted(rows):
        a = (rows[r].get("A") or "").strip()
        if a in TOTAL_BLOCKS:
            block = TOTAL_BLOCKS[a]
            out[block] = {}
            years = {}
            continue
        if a.startswith("Fixed broadband traffic") or a.startswith("Notes"):
            block = None
            continue
        if block is None:
            continue
        if not a and not years:  # the row with the years: millions first, then percentages
            seen = set()
            for c in sorted(rows[r], key=col_index):
                y = number(rows[r][c])
                if y and 2000 < y < 2100:
                    kind = "pct" if int(y) in seen else "m"
                    seen.add(int(y))
                    years[c] = (int(y), kind)
            continue
        if a in GROUPS:
            g = GROUPS[a][1]
            out[block][g] = {}
            for c, (y, kind) in years.items():
                cell = out[block][g].setdefault(y, {})
                cell[kind] = number(rows[r].get(c))
                cell[f"{kind}_ref"] = f"{c}{r}"
    return out


URBAN_BLOCKS = {
    "Population covered by a mobile-cellular network (%)": "cov_any",
    "Population covered by at least a 3G mobile network (%)": "cov_3g",
    "Population covered by at least an LTE/WiMAX mobile network (%)": "cov_4g",
    "Population covered by at least a 5G mobile network (%)": "cov_5g",
    "Percentage of individuals using the Internet, by urban/rural area": "online",
}


def urban_rural(sheet: dict[str, str]) -> dict:
    """{block: {group: {"total"|"urban"|"rural": {year: percent}}}}"""
    rows: dict[int, dict[str, str]] = {}
    for ref, v in sheet.items():
        c, r = split_ref(ref)
        rows.setdefault(r, {})[c] = v
    out: dict = {}
    block = None
    starts: list[tuple[int, str]] = []
    area_of: dict[str, str] = {}
    year_of: dict[str, int] = {}
    for r in sorted(rows):
        a = (rows[r].get("A") or "").strip()
        title = a.split("  ")[0].strip()
        if a.startswith("Notes"):
            break
        labels = {c: v for c, v in rows[r].items() if c != "A"}
        # A row of area labels (Total, Urban, Rural) and a row of years may come before or after
        # the title of a block, and a title row may carry the years in other columns.
        if not a and any(v in ("Total", "Urban", "Rural") for v in labels.values()):
            starts = sorted((col_index(c), v.lower()) for c, v in labels.items())
            continue
        years_here = {c: int(float(v)) for c, v in labels.items() if number(v) and 2000 < number(v) < 2100}
        if years_here and len(years_here) == len(labels):
            year_of = years_here
            area_of = {c: [ar for s, ar in starts if s <= col_index(c)][-1] for c in year_of}
        if title in URBAN_BLOCKS:
            block = URBAN_BLOCKS[title]
            out[block] = {}
            continue
        if block is None or years_here:
            continue
        if a in GROUPS:
            g = GROUPS[a][1]
            out[block][g] = {}
            for c, y in year_of.items():
                out[block][g].setdefault(area_of[c], {})[y] = number(rows[r].get(c))
    return out


# ---------------------------------------------------------------------------------------------
# ITU world, regional and group table.
# ---------------------------------------------------------------------------------------------


def implied(cell: dict) -> float | None:
    """Population that a number and its share imply, in millions."""
    if cell.get("m") is None or not cell.get("pct"):
        return None
    return cell["m"] / cell["pct"] * 100


def r1(x: float | None) -> float | None:
    return None if x is None else round(x, 1)


def itu_table(t: dict, u: dict, year: int = 2026) -> list[dict]:
    rows = []
    order = ["World"] + REGIONS + ["Other economies"] + [
        "Low-income", "Lower-middle-income", "Upper-middle-income", "High-income", "LDCs", "LLDCs", "SIDS"]
    kinds = {g: k for k, g in GROUPS.values()}
    kinds["Other economies"] = "remainder"
    for g in order:
        row: dict = {"group_type": kinds[g], "group": g, "year": year}
        if g == "Other economies":
            # ITU's world minus its six regions: Taiwan, Puerto Rico, Kosovo and other economies
            # that are in no ITU region. Found by subtraction, so the rounding of ITU's values
            # (one decimal of a percent of billions) is large against these few millions: only
            # the population, the people online and the people beyond 3G are kept.
            w = rows[0]
            reg = [x for x in rows if x["group_type"] == "itu-region"]
            for key in ("pop_basis_online_m", "online_m", "pop_basis_coverage_m", "covered_3g_m", "beyond_3g_m"):
                row[key] = r1(w[key] - sum(x[key] for x in reg))
            row["online_pct"] = r1(row["online_m"] / row["pop_basis_online_m"] * 100)
            row["offline_m"] = r1(row["pop_basis_online_m"] - row["online_m"])
            row["covered_3g_pct"] = r1(row["covered_3g_m"] / row["pop_basis_coverage_m"] * 100)
        else:
            on = t["online"][g][year]
            row["pop_basis_online_m"] = r1(implied(on))
            row["online_m"] = on["m"]
            row["online_pct"] = on["pct"]
            row["offline_m"] = r1(implied(on) - on["m"])
            cov3 = t["cov_3g"][g][year]
            row["pop_basis_coverage_m"] = r1(implied(cov3))
            for tech, block in (("any", "cov_any"), ("3g", "cov_3g"), ("4g", "cov_4g"), ("5g", "cov_5g")):
                c = t[block][g][year]
                row[f"covered_{tech}_m"] = c["m"]
                row[f"covered_{tech}_pct"] = c["pct"]
                # each block against its own implied population
                gap = implied(c) - c["m"]
                if tech == "3g":
                    row["beyond_3g_m"] = r1(gap)
                elif tech == "4g":
                    row["beyond_4g_m"] = r1(gap)
                elif tech == "any":
                    row["beyond_any_m"] = r1(gap)
        row["beyond_3g_pct"] = r1(100 - row["covered_3g_pct"])
        row["offline_pct"] = r1(100 - row["online_pct"])
        # Lower bound of offline people who live within reach of 3G or better. It assumes, at worst,
        # that nobody beyond the reach of 3G uses the Internet. Shares are used because the two ITU
        # series imply slightly different populations.
        share = (row["offline_pct"] - row["beyond_3g_pct"]) / 100
        row["offline_within_3g_min_m"] = r1(share * row["pop_basis_online_m"])
        row["offline_within_3g_min_share_of_offline_pct"] = r1(
            row["offline_within_3g_min_m"] / row["offline_m"] * 100) if row["offline_m"] else None
        row["base_difference_pct"] = r1(
            (row["pop_basis_coverage_m"] / row["pop_basis_online_m"] - 1) * 100)
        if g in u.get("online", {}):
            row["online_urban_pct"] = r1(u["online"][g]["urban"].get(year))
            row["online_rural_pct"] = r1(u["online"][g]["rural"].get(year))
            for tech, block in (("any", "cov_any"), ("3g", "cov_3g"), ("4g", "cov_4g"), ("5g", "cov_5g")):
                row[f"covered_{tech}_urban_pct"] = r1(u[block][g]["urban"].get(year))
                row[f"covered_{tech}_rural_pct"] = r1(u[block][g]["rural"].get(year))
        if g in t["phone"] and t["phone"][g][year].get("pct") is not None:
            row["phone_owners_10plus_pct"] = t["phone"][g][year]["pct"]
        rows.append(row)
    return rows


ITU_COLUMNS = [
    "group_type", "group", "year",
    "pop_basis_online_m", "online_m", "online_pct", "offline_m", "offline_pct",
    "pop_basis_coverage_m", "base_difference_pct",
    "covered_any_pct", "covered_3g_pct", "covered_4g_pct", "covered_5g_pct",
    "covered_any_m", "covered_3g_m", "covered_4g_m", "covered_5g_m",
    "beyond_any_m", "beyond_3g_m", "beyond_3g_pct", "beyond_4g_m",
    "offline_within_3g_min_m", "offline_within_3g_min_share_of_offline_pct",
    "online_urban_pct", "online_rural_pct",
    "covered_any_urban_pct", "covered_any_rural_pct", "covered_3g_urban_pct", "covered_3g_rural_pct",
    "covered_4g_urban_pct", "covered_4g_rural_pct", "covered_5g_urban_pct", "covered_5g_rural_pct",
    "phone_owners_10plus_pct",
]


def world_series(t: dict) -> list[dict]:
    rows = []
    for y in range(2015, 2027):
        rows.append({
            "year": y,
            "covered_any_pct": t["cov_any"]["World"][y]["pct"],
            "covered_3g_pct": t["cov_3g"]["World"][y]["pct"],
            "covered_4g_pct": t["cov_4g"]["World"][y]["pct"],
            "covered_5g_pct": t["cov_5g"]["World"][y]["pct"],
            "online_pct": t["online"]["World"][y]["pct"],
            "online_m": t["online"]["World"][y]["m"],
            "beyond_3g_m": r1(implied(t["cov_3g"]["World"][y]) - t["cov_3g"]["World"][y]["m"])
            if t["cov_3g"]["World"][y].get("m") is not None else None,
            "offline_m": r1(implied(t["online"]["World"][y]) - t["online"]["World"][y]["m"]),
        })
    return rows


# ---------------------------------------------------------------------------------------------
# GSMA. Typed in from the publisher's page and from press reports of its press releases; the
# reports themselves need an account (see the research notes). Missing values stay empty.
# ---------------------------------------------------------------------------------------------

GSMA = [
    {
        "edition": "SOMIC 2026", "reference": "end of 2025", "scope": "World",
        "connected_pct": 59, "connected_bn": 4.8,
        "usage_gap_pct": 38, "usage_gap_bn": 3.1,
        "coverage_gap_pct": 3, "coverage_gap_bn": None,
        "not_using_bn": 3.4,
        "sources": "gsma-somic-2026;gsma-somic-2026-developingtelecoms;gsma-somic-2026-telefonica",
        "note": "Users of mobile internet on their own device (press wording). The coverage gap in people is not on the open pages; 3% of about 8.2 billion would be about 0.25 billion, and 3.4 - 3.1 = 0.3 billion: both are rounding, not published values.",
    },
    {
        "edition": "SOMIC 2026", "reference": "end of 2025", "scope": "Sub-Saharan Africa (GSMA region)",
        "connected_pct": None, "connected_bn": None,
        "usage_gap_pct": 66, "usage_gap_bn": None,
        "coverage_gap_pct": 9, "coverage_gap_bn": None,
        "not_using_bn": None,
        "sources": "gsma-somic-2026-telefonica",
        "note": "Reported by Telefonica's summary only. GSMA regions are not ITU regions.",
    },
    {
        "edition": "SOMIC 2026", "reference": "end of 2025", "scope": "Europe and Central Asia (GSMA region)",
        "connected_pct": None, "connected_bn": None,
        "usage_gap_pct": 21, "usage_gap_bn": None,
        "coverage_gap_pct": 1, "coverage_gap_bn": None,
        "not_using_bn": None,
        "sources": "gsma-somic-2026-telefonica",
        "note": "Reported by Telefonica's summary only. GSMA regions are not ITU regions.",
    },
    {
        "edition": "SOMIC 2025", "reference": "end of 2024", "scope": "World",
        "connected_pct": 58, "connected_bn": 4.7,
        "usage_gap_pct": 38, "usage_gap_bn": 3.1,
        "coverage_gap_pct": 4, "coverage_gap_bn": 0.3,
        "not_using_bn": 3.4,
        "sources": "gsma-somic-2025-press",
        "note": "GSMA press release of 9 September 2025 as reproduced by TelecomTV. 'Around 300 million' for the coverage gap.",
    },
]
GSMA_COLUMNS = ["edition", "reference", "scope", "connected_pct", "connected_bn", "usage_gap_pct",
                "usage_gap_bn", "coverage_gap_pct", "coverage_gap_bn", "not_using_bn", "sources", "note"]


# ---------------------------------------------------------------------------------------------
# Countries.
# ---------------------------------------------------------------------------------------------


def economies() -> dict[str, dict]:
    data = json.loads(PEOPLE.read_text())
    return {e["code"]: e for e in data["economies"]}


def m49_to_iso3(ne_path: Path) -> dict[int, str]:
    out = {}
    for f in json.loads(ne_path.read_text())["features"]:
        p = f["properties"]
        n, a3 = p.get("ISO_N3_EH"), p.get("ISO_A3_EH")
        if n and n != "-99" and a3 and a3 != "-99":
            out.setdefault(int(n), a3)
    return out


def ne_names(ne_path: Path) -> dict[str, str]:
    names = {f["properties"]["ISO_A3_EH"]: f["properties"]["NAME"]
             for f in json.loads(ne_path.read_text())["features"] if f["properties"].get("ISO_A3_EH") != "-99"}
    # French overseas departments are part of France in Natural Earth's admin-0 file.
    for code, name in {"GUF": "French Guiana", "MTQ": "Martinique", "MYT": "Mayotte",
                       "REU": "Reunion", "GLP": "Guadeloupe"}.items():
        names.setdefault(code, name)
    return names


def population(pop_path: Path) -> dict[tuple[str, int], float]:
    meta, rows = json.loads(pop_path.read_text())
    return {(r["countryiso3code"], int(r["date"])): r["value"] for r in rows if r["value"] is not None}


def country_coverage(dh_path: Path, sdg_3g: Path, ne: dict[int, str], econ: dict, pop: dict,
                     names: dict[str, str]) -> list[dict]:
    values: dict[tuple[str, str], dict[int, float]] = {}
    with open(dh_path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["INDICATOR"] in ("POP_COV_2G", "POP_COV_3G", "POP_COV_4G", "POP_COV_5G"):
                if number(r["OBS_VALUE"]) is not None:
                    values.setdefault((r["REF_AREA"], r["INDICATOR"]), {})[int(r["TIME_PERIOD"])] = number(r["OBS_VALUE"])
    # Nature of each value in the UN SDG database (C country data, E estimated by ITU, ...)
    nature: dict[tuple[str, int], str] = {}
    un_value: dict[tuple[str, int], float] = {}
    for r in json.loads(sdg_3g.read_text())["data"]:
        iso = ne.get(int(r["geoAreaCode"]))
        if iso and number(r["value"]) is not None:
            nature[(iso, int(r["timePeriodStart"]))] = r["attributes"].get("Nature") or ""
            un_value[(iso, int(r["timePeriodStart"]))] = number(r["value"])
    # Countries: Part 07's economies plus territories that the World Bank does not list.
    codes = sorted({a for a, _ in values} - aggregates(dh_path, econ))
    rows = []
    for code in codes:
        v3 = values.get((code, "POP_COV_3G"), {})
        if not v3:
            continue
        year = max(v3)
        row = {
            "iso3": code,
            "name": econ.get(code, {}).get("name") or names.get(code, ""),
            "itu_region": (econ.get(code, {}).get("region") or "Other economies") if code in econ else "",
            "year": year,
            "covered_2g_pct": values.get((code, "POP_COV_2G"), {}).get(year),
            "covered_3g_pct": v3[year],
            "covered_4g_pct": values.get((code, "POP_COV_4G"), {}).get(year),
            "covered_5g_pct": values.get((code, "POP_COV_5G"), {}).get(year),
            "nature_3g": nature.get((code, year), ""),
            "population": pop.get((code, year)),
        }
        p = row["population"]
        row["beyond_3g_people"] = round(p * (100 - row["covered_3g_pct"]) / 100) if p else None
        row["beyond_4g_people"] = (round(p * (100 - row["covered_4g_pct"]) / 100)
                                   if p and row["covered_4g_pct"] is not None else None)
        uv = un_value.get((code, year))
        row["un_sdg_same"] = "" if uv is None else ("yes" if abs(uv - row["covered_3g_pct"]) < 0.01 else "no")
        for k in ("covered_2g_pct", "covered_3g_pct", "covered_4g_pct", "covered_5g_pct"):
            if row[k] is not None:
                row[k] = round(row[k], 2)
        rows.append(row)
    return rows


def aggregates(dh_path: Path, econ: dict) -> set[str]:
    """Codes of the World Bank's aggregates in the Data Hub file: three letters, not an economy,
    and present for 2025 although no country has a value for 2025."""
    with open(dh_path, encoding="utf-8") as f:
        y25 = {r["REF_AREA"] for r in csv.DictReader(f)
               if r["INDICATOR"] == "POP_COV_3G" and r["TIME_PERIOD"] == "2025"}
    return {c for c in y25 if c not in econ}


def scaled_to_itu_2026(rows: list[dict], itu_rows: list[dict], econ: dict) -> dict:
    """A modelled 2026 count per country for drawing: within each ITU region, ITU's 2026 total of
    people beyond 3G is shared out in proportion to the latest country values. Economies outside
    the six regions keep their latest value. Returns the factors and the countries where the
    modelled count is larger than the people offline by the World Bank's latest share."""
    factors = {}
    for g in REGIONS:
        have = [r for r in rows if r["itu_region"] == g and r["beyond_3g_people"] is not None]
        target = next(x for x in itu_rows if x["group"] == g)["beyond_3g_m"] * 1e6
        factors[g] = target / sum(r["beyond_3g_people"] for r in have)
    over = []
    for r in rows:
        f = factors.get(r["itu_region"], 1.0) if r["itu_region"] else None
        r["beyond_3g_2026_modelled_people"] = (round(r["beyond_3g_people"] * f)
                                               if f is not None and r["beyond_3g_people"] is not None else None)
        e = econ.get(r["iso3"])
        if e and e.get("onlinePercent") is not None and r["beyond_3g_2026_modelled_people"] is not None:
            offline = r["population"] * (100 - e["onlinePercent"]) / 100
            if r["beyond_3g_2026_modelled_people"] > offline:
                over.append(f"{r['iso3']} ({e['onlineYear']})")
    return {"factors": {k: round(v, 3) for k, v in factors.items()}, "beyond_exceeds_offline": over}


# nature_3g and un_sdg_same come from the UN SDG database (UN terms of use: no redistribution, no derivative works).
# They are written to .work/part-08/divide/country-coverage-un-flags.csv only, as Part 08's adoption table does.
COUNTRY_COLUMNS = ["iso3", "name", "itu_region", "year", "covered_2g_pct", "covered_3g_pct",
                   "covered_4g_pct", "covered_5g_pct", "population",
                   "beyond_3g_people", "beyond_4g_people", "beyond_3g_2026_modelled_people"]
UN_FLAG_COLUMNS = ["iso3", "year", "covered_3g_pct", "nature_3g", "un_sdg_same"]


def country_electricity(wb_files: dict[str, Path], econ: dict, pop: dict) -> tuple[list[dict], dict]:
    """World Bank WDI, 2024: total, urban and rural access to electricity, by economy and for the world (WLD)."""
    vals: dict[tuple[str, str], dict[int, float]] = {}
    world = {}
    for loc, path in wb_files.items():
        for r in json.loads(path.read_text())[1]:
            if r["value"] is None:
                continue
            v = float(r["value"])
            y = int(r["date"])
            iso = r["countryiso3code"]
            if iso == "WLD":
                world.setdefault(loc, {})[y] = r1(v)
            elif iso in econ:
                vals.setdefault((iso, loc), {})[y] = v
    rows = []
    for code in sorted(econ):
        total = vals.get((code, "ALLAREA"), {})
        if not total:
            continue
        year = max(total)
        p = pop.get((code, year))
        rows.append({
            "iso3": code,
            "name": econ[code]["name"],
            "itu_region": econ[code].get("region") or "Other economies",
            "year": year,
            "access_pct": round(total[year], 2),
            "access_urban_pct": r1(vals.get((code, "URBAN"), {}).get(year)),
            "access_rural_pct": r1(vals.get((code, "RURAL"), {}).get(year)),
            "population": p,
            "without_electricity_people": round(p * (100 - total[year]) / 100) if p else None,
        })
    return rows, world


ELEC_COLUMNS = ["iso3", "name", "itu_region", "year", "access_pct", "access_urban_pct", "access_rural_pct",
                "population", "without_electricity_people"]


# ---------------------------------------------------------------------------------------------
# Barriers. Each fact says what it measures. None of these numbers may be added to another.
# ---------------------------------------------------------------------------------------------

def barriers(itu_rows: list[dict], school: dict, elec_world: dict) -> list[dict]:
    w = next(r for r in itu_rows if r["group"] == "World")
    low = next(r for r in itu_rows if r["group"] == "Low-income")
    africa = next(r for r in itu_rows if r["group"] == "Africa")
    return [
        # Infrastructure and geography
        {"concept": "infrastructure", "id": "beyond-mobile-broadband",
         "statement": "People who live beyond the reach of a 3G-or-better mobile signal",
         "value": w["beyond_3g_m"], "unit": "million people", "year": 2026,
         "measures": "Residents outside the predicted signal footprint of the best operator, by where they live. Not land area, not signal quality indoors.",
         "kind": "estimated", "source": "itu-aggregates-nov-2026-coverage; itu-ff2026-coverage (\"approximately 282 million\")"},
        {"concept": "infrastructure", "id": "beyond-mobile-broadband-africa-share",
         "statement": "Share of those beyond mobile broadband who live in Africa (ITU region)",
         "value": r1(africa["beyond_3g_m"] / w["beyond_3g_m"] * 100), "unit": "percent", "year": 2026,
         "measures": "Calculated from ITU's regional and world estimates. ITU writes 'just over half'.",
         "kind": "calculated", "source": "itu-aggregates-nov-2026-coverage; itu-ff2026-coverage"},
        {"concept": "infrastructure", "id": "rural-3g-coverage",
         "statement": "Population with 3G or better: urban and rural",
         "value": f"{w['covered_3g_urban_pct']} / {w['covered_3g_rural_pct']}", "unit": "percent", "year": 2026,
         "measures": "Rural coverage is not measured: ITU subtracts the urban population from the covered population, assuming that towns are covered.",
         "kind": "modelled", "source": "itu-aggregates-nov-2026-coverage; itu-ff2026-coverage"},
        {"concept": "infrastructure", "id": "rural-without-mobile-broadband",
         "statement": "Rural population without 3G or better: LDCs 19 %, LLDCs 13 %, SIDS 34 %",
         "value": "19 / 13 / 34", "unit": "percent of the rural population", "year": 2026,
         "measures": "As above; geographic isolation shows here, not in a separate statistic.",
         "kind": "modelled", "source": "itu-ff2026-coverage"},
        {"concept": "infrastructure", "id": "beyond-4g",
         "statement": "People who live beyond the reach of 4G",
         "value": w["beyond_4g_m"], "unit": "million people", "year": 2026,
         "measures": "Same definition, 4G/LTE or better. Low-income economies: 4G reaches 68 percent.",
         "kind": "estimated", "source": "itu-aggregates-nov-2026-coverage"},
        # Urban and rural use
        {"concept": "geography", "id": "urban-rural-use",
         "statement": "Internet users in cities and towns / in rural areas",
         "value": f"{w['online_urban_pct']} / {w['online_rural_pct']}", "unit": "percent of the population", "year": 2026,
         "measures": "Used the Internet in the last three months. Low-income economies: 41 urban, 17 rural.",
         "kind": "estimated", "source": "itu-ff2026-internet-use"},
        # Affordability (service)
        {"concept": "affordability", "id": "mobile-broadband-price-income",
         "statement": "Median price of 5 GB of mobile data a month, share of monthly GNI per capita: world 1.2, low-income economies 8.0, high-income 0.4",
         "value": "1.2 / 8.0 / 0.4", "unit": "percent of GNI per capita", "year": 2026,
         "measures": "The cheapest published plan of the largest operator. GNI per capita is an average, not the income of the poor. Target: 2 percent.",
         "kind": "published-offer", "source": "itu-ff2026-affordability"},
        {"concept": "affordability", "id": "fixed-broadband-price-low-income",
         "statement": "A fixed broadband plan costs more than one quarter of average income in a low-income economy",
         "value": 25.3, "unit": "percent of GNI per capita", "year": 2026,
         "measures": "Median, 5 GB fixed basket.",
         "kind": "published-offer", "source": "itu-ff2026-affordability"},
        # Devices
        {"concept": "devices", "id": "handset-poorest-20",
         "statement": "An entry-level internet-enabled handset costs the poorest 20 percent in low- and middle-income countries 44 percent of their average monthly income; 76 percent in Sub-Saharan Africa",
         "value": "44 / 76", "unit": "percent of monthly income", "year": "end of 2025",
         "measures": "GSMA's affordability analysis of the cheapest handset against the income of the poorest fifth. Not a survey of what people paid.",
         "kind": "calculated", "source": "gsma-somic-2026-developingtelecoms; gsma-somic-2026-techtrends"},
        {"concept": "devices", "id": "handset-average",
         "statement": "Entry-level handset: 16 percent of average monthly income in low- and middle-income countries, 48 percent for the poorest 20 percent",
         "value": "16 / 48", "unit": "percent of monthly income", "year": 2024,
         "measures": "Previous edition, for comparison.",
         "kind": "calculated", "source": "gsma-somic-2025-press"},
        {"concept": "devices", "id": "phone-ownership",
         "statement": "People aged 10 and over who own a mobile phone: world 84 percent, low-income economies 57 percent",
         "value": "84 / 57", "unit": "percent of people aged 10+", "year": 2026,
         "measures": "Any mobile phone, not necessarily a smartphone. Only 56 economies reported survey data since 2023; the rest is modelled.",
         "kind": "estimated", "source": "itu-ff2026-skills-ownership"},
        {"concept": "devices", "id": "cost-main-reason-no-phone",
         "statement": "Cost is the main reason for not having a mobile phone, cited by 68 percent of adults in low-income countries",
         "value": 68, "unit": "percent", "year": 2024,
         "measures": "World Bank Global Findex survey, quoted by ITU. ITU's sentence does not say whether the base is all adults or adults without a phone; most likely the latter.",
         "kind": "measured", "source": "itu-gcr-2025-ch2"},
        # Electricity
        {"concept": "electricity", "id": "without-electricity",
         "statement": "People without access to electricity",
         "value": 655, "unit": "million people", "year": 2024,
         "measures": "Household access to electricity (SDG 7.1.1). A person without it may still charge a phone elsewhere; it is not a count of people offline.",
         "kind": "estimated", "source": "tracking-sdg7-2026-seforall; worldbank-pr-sdg7-2026"},
        {"concept": "electricity", "id": "electricity-urban-rural",
         "statement": "Access to electricity, urban / rural",
         "value": f"{elec_world.get('URBAN', {}).get(2024)} / {elec_world.get('RURAL', {}).get(2024)}",
         "unit": "percent of the population", "year": 2024,
         "measures": "World values of SDG 7.1.1, World Bank WDI (release of 2026-11-11). The UN SDG database gives 97.8 / 84.5 for the same year (its own world aggregate).",
         "kind": "estimated", "source": "worldbank-wdi-electricity-2024"},
        # Skills
        {"concept": "digital-skills", "id": "survey-reasons",
         "statement": "In household surveys, the reasons given most consistently for not using the Internet are: no need, lack of skills, high cost of service",
         "value": None, "unit": None, "year": "2025 report",
         "measures": "ITU's reading of national household surveys; no global percentages.",
         "kind": "measured", "source": "itu-gcr-2025-ch2"},
        {"concept": "digital-skills", "id": "literacy",
         "statement": "Youth and adults who lack basic literacy skills",
         "value": 739, "unit": "million people", "year": 2024,
         "measures": "Reading and writing, not digital skills. Many of them are online, many offline people can read.",
         "kind": "estimated", "source": "unesco-literacy-2024"},
        {"concept": "digital-skills", "id": "digital-skills-data",
         "statement": "Countries that reported any digital-skills data to ITU since 2023",
         "value": 73, "unit": "countries", "year": 2026,
         "measures": "Data gap: there is no global estimate of digital skills. Skills are measured among Internet users, by activities done.",
         "kind": "measured", "source": "itu-ff2026-skills-ownership"},
        # Schools
        {"concept": "classroom", "id": "schools-internet",
         "statement": "Schools with Internet for teaching: primary / lower secondary / upper secondary",
         "value": f"{r1(school['PRIMAR'])} / {r1(school['LOWSEC'])} / {r1(school['UPPSEC'])}",
         "unit": "percent of schools", "year": 2024,
         "measures": "SDG 4.a.1, world aggregate of UNESCO's Institute for Statistics. Share of schools, not of pupils.",
         "kind": "estimated", "source": "unsd-sdg-database-2026q4"},
        # Accessibility
        {"concept": "accessibility", "id": "disability",
         "statement": "People who experience significant disability",
         "value": 1300, "unit": "million people (16 percent)", "year": "WHO estimate (2021 base)",
         "measures": "Not a count of people offline. GSMA finds a disability gap in mobile internet use in 11 of 12 surveyed low- and middle-income countries.",
         "kind": "estimated", "source": "who-disability-2026; gsma-disability-gap-2026"},
        # Relevance and safety
        {"concept": "relevance-safety", "id": "gsma-barriers",
         "statement": "GSMA's surveys name awareness, handset affordability, literacy and digital skills, lack of relevant content and safety concerns",
         "value": None, "unit": None, "year": "2024-2025 surveys",
         "measures": "Among people in low- and middle-income countries who know of mobile internet but do not use it. Percentages are in the reports, which need an account.",
         "kind": "measured", "source": "gsma-somic-2025-press; gsma-somic-2026-techtrends"},
        {"concept": "income", "id": "low-income-online",
         "statement": "Internet users: high-income economies 93 percent, low-income economies 32 percent",
         "value": f"{next(r for r in itu_rows if r['group'] == 'High-income')['online_pct']} / {low['online_pct']}",
         "unit": "percent of the population", "year": 2026,
         "measures": "Used the Internet in the last three months.",
         "kind": "estimated", "source": "itu-ff2026-internet-use"},
    ]


# ---------------------------------------------------------------------------------------------
# Checks against the published text. A failed check stops the script.
# ---------------------------------------------------------------------------------------------

def checks(itu_rows, series, countries, elec_rows, elec_world, pop) -> list[str]:
    msgs = []
    w = next(r for r in itu_rows if r["group"] == "World")

    def ok(cond: bool, msg: str) -> None:
        if not cond:
            raise SystemExit("check failed: " + msg)
        msgs.append(msg)

    ok(abs(w["beyond_3g_m"] - 282) < 1.5, f"world beyond 3G {w['beyond_3g_m']} M = ITU text 'approximately 282 million'")
    ok(round(w["covered_3g_pct"]) == 97 and round(w["covered_4g_pct"]) == 94 and round(w["covered_5g_pct"]) == 59,
       "world coverage 97 / 94 / 59 percent as in ITU's text")
    ok(abs(w["offline_m"] - 1958) < 2, f"world offline {w['offline_m']} M; ITU writes '2 billion'")
    ok(w["online_urban_pct"] and round(w["online_urban_pct"]) == 82 and round(w["online_rural_pct"]) == 63,
       "urban 82, rural 63 percent online as in ITU's text")
    ok(round(w["covered_5g_urban_pct"]) == 70 and round(w["covered_5g_rural_pct"]) == 45,
       "5G urban 70, rural 45 as in ITU's text")
    ok(round(w["covered_4g_urban_pct"]) == 99 and round(w["covered_4g_rural_pct"]) == 87,
       "4G urban 99, rural 87 as in ITU's text")
    africa = next(r for r in itu_rows if r["group"] == "Africa")
    ok(0.5 < africa["beyond_3g_m"] / w["beyond_3g_m"] < 0.56, "'just over half' of those beyond 3G live in Africa")
    reg = [r for r in itu_rows if r["group_type"] in ("itu-region", "remainder")]
    ok(abs(sum(r["beyond_3g_m"] for r in reg) - w["beyond_3g_m"]) < 0.5, "regions and remainder add up to the world")
    ok(all(r["offline_within_3g_min_m"] > 0 for r in itu_rows), "the lower bound is positive everywhere")
    ok(abs(w["base_difference_pct"]) < 0.6, f"the two ITU series differ by {w['base_difference_pct']} percent in population")
    # Countries against ITU's own aggregates for the same year (Nov 2025 vintage of the Data Hub).
    by_year: dict[int, int] = {}
    for c in countries:
        by_year[c["year"]] = by_year.get(c["year"], 0) + 1
    latest = [c for c in countries if c["beyond_3g_people"] is not None]
    total = sum(c["beyond_3g_people"] for c in latest) / 1e6
    msgs.append(f"countries with a 3G value: {len(countries)}; years {dict(sorted(by_year.items()))}")
    msgs.append(f"beyond 3G, sum of latest country values: {total:.0f} M (ITU world 2024: "
                f"{series[9]['beyond_3g_m']} M, 2026: {w['beyond_3g_m']} M)")
    ok(abs(total - series[9]["beyond_3g_m"]) / series[9]["beyond_3g_m"] < 0.15,
       "sum of countries within 15 percent of ITU's world value for 2024")
    elec_total = sum(e["without_electricity_people"] for e in elec_rows if e["year"] == 2024
                     and e["without_electricity_people"] is not None) / 1e6
    world_calc = (100 - elec_world["ALLAREA"][2024]) / 100 * pop[("WLD", 2024)] / 1e6
    msgs.append(f"without electricity 2024: sum of countries {elec_total:.0f} M; world share x population "
                f"{world_calc:.0f} M; report 655 M")
    ok(abs(world_calc - 655) < 15, "world share of electricity access agrees with the report's 655 million")
    return msgs


# ---------------------------------------------------------------------------------------------


def write_csv(path: Path, rows: list[dict], columns: list[str]) -> None:
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=columns, extrasaction="ignore", lineterminator="\n")
        w.writeheader()
        for r in rows:
            w.writerow({k: ("" if r.get(k) is None else r.get(k)) for k in columns})


def main() -> None:
    src = inputs()
    sheets = read_xlsx(src["itu_xlsx"])
    t = totals(sheets["Global and regional totals"])
    u = urban_rural(sheets["Breakdown by urban-rural area"])
    itu_rows = itu_table(t, u, 2026)
    series = world_series(t)

    econ = economies()
    ne = m49_to_iso3(src["ne"])
    pop = population(src["pop"])
    countries = country_coverage(src["itu_dh"], src["sdg_3g"], ne, econ, pop, ne_names(src["ne"]))
    elec_rows, elec_world = country_electricity({"ALLAREA": src["wb_elec"], "URBAN": src["wb_elec_urban"],
                                                  "RURAL": src["wb_elec_rural"]}, econ, pop)
    school_rows = json.loads(src["sdg_school"].read_text())["data"]
    school = {r["dimensions"]["Education level"]: float(r["value"])
              for r in school_rows if int(r["timePeriodStart"]) == 2024}

    msgs = checks(itu_rows, series, countries, elec_rows, elec_world, pop)
    scaling = scaled_to_itu_2026(countries, itu_rows, econ)
    msgs.append(f"scaling of latest country values to ITU's 2026 regional totals: {scaling['factors']}")
    msgs.append("modelled 2026 count above the people offline (World Bank's latest share): "
                + (", ".join(scaling["beyond_exceeds_offline"]) or "none"))

    OUT.mkdir(parents=True, exist_ok=True)
    write_csv(OUT / "coverage-usage.csv", itu_rows, ITU_COLUMNS)
    write_csv(OUT / "coverage-usage-series.csv", series, list(series[0].keys()))
    write_csv(OUT / "gsma-mobile-internet.csv", GSMA, GSMA_COLUMNS)
    write_csv(OUT / "country-coverage.csv", countries, COUNTRY_COLUMNS)
    write_csv(WORK / "country-coverage-un-flags.csv", countries, UN_FLAG_COLUMNS)
    write_csv(OUT / "country-electricity.csv", elec_rows, ELEC_COLUMNS)
    (OUT / "barriers.json").write_text(json.dumps(barriers(itu_rows, school, elec_world), indent=1,
                                                  ensure_ascii=False) + "\n")

    w = next(r for r in itu_rows if r["group"] == "World")
    scene = {
        "note": "Derived metrics for scene 06. ITU only, one year (2026), the world. Copy is not here.",
        "offline": {"value_m": w["offline_m"], "rounded": "2 billion", "kind": "estimated (nowcast)",
                    "definition": "Did not use the Internet in the last three months, any device, any place.",
                    "source": "itu-ff2026-internet-use; itu-aggregates-nov-2026-people"},
        "beyond_reach": {"value_m": w["beyond_3g_m"], "share_pct": w["beyond_3g_pct"],
                         "rounded": "about 280 million, 3 in every 100 people",
                         "kind": "estimated (nowcast of the aggregate)",
                         "definition": "Live outside the reach of a 3G-or-better mobile signal (ITU: mobile broadband).",
                         "source": "itu-aggregates-nov-2026-coverage; itu-ff2026-coverage"},
        "within_reach_offline": {"min_m": w["offline_within_3g_min_m"], "max_m": w["offline_m"],
                                 "min_share_of_offline_pct": w["offline_within_3g_min_share_of_offline_pct"],
                                 "rounded": "at least 1.7 billion, more than 8 in 10 of the people offline",
                                 "kind": "calculated (lower bound)",
                                 "method": "offline share minus the share beyond 3G, times ITU's population. "
                                           "Exact only if nobody beyond the reach of 3G is online; otherwise more.",
                                 "source": "itu-aggregates-nov-2026-people; itu-aggregates-nov-2026-coverage"},
        "ratio_within_to_beyond_min": r1(w["offline_within_3g_min_m"] / w["beyond_3g_m"]),
        "online": {"value_m": w["online_m"], "share_pct": w["online_pct"], "rounded": "6.3 billion, 76 percent",
                   "source": "itu-ff2026-internet-use"},
        "do_not_mix_with": "gsma-mobile-internet.csv (GSMA: mobile internet on one's own device, end of 2025)",
    }
    (OUT / "scene-numbers.json").write_text(json.dumps(scene, indent=1, ensure_ascii=False) + "\n")

    meta = {
        "title": "Part 08, scene 06: coverage gap, usage gap and barriers",
        "script": "scripts/part-08/prepare_digital_divide.py",
        "notes": "research/part-08/digital-divide.md",
        "sources": "data/sources/part08-divide.json",
        "inputs": {k: {"path": str(p.relative_to(ROOT)), "sha256": sha256(p)} for k, p in src.items()},
        "columns": {
            "coverage-usage.csv": {
                "pop_basis_online_m": "Population implied by ITU's Internet users and their share (millions). Calculated.",
                "online_m / online_pct": "Individuals who used the Internet in the last three months, any device, any place. ITU estimate (2026 nowcast).",
                "offline_m": "pop_basis_online_m minus online_m. Calculated; ITU rounds the world to '2 billion'.",
                "pop_basis_coverage_m": "Population implied by ITU's 3G coverage number and share. Differs from pop_basis_online_m (base_difference_pct).",
                "covered_*_pct / covered_*_m": "Inhabitants within range of at least that standard (any = 2G or better). ITU estimate; 2026 aggregates are predictions from past growth.",
                "beyond_*_m": "Implied population minus covered population of the same series. Calculated.",
                "offline_within_3g_min_m": "(offline_pct - beyond_3g_pct) x pop_basis_online_m. Lower bound of offline people within reach of 3G; calculated.",
                "*_urban_pct / *_rural_pct": "ITU. Rural coverage is modelled by assuming urban areas are covered. Urban = cities and towns (UN DESA, 2025 classification).",
                "phone_owners_10plus_pct": "Individuals aged 10 and over who own a mobile phone. ITU estimate.",
                "Other economies": "ITU world minus its six regions (Taiwan, Puerto Rico, Kosovo, other territories). Calculated.",
            },
            "country-coverage.csv": {
                "year": "Latest year with a 3G value in the World Bank's copy of the ITU Data Hub (version of November 2025). Other technologies are of the same year; empty if missing there. Missing is not zero.",
                "UN SDG flags": "Whether each 3G value is country data (C) or an ITU estimate (E) is known only from the UN SDG database, whose terms forbid redistribution; kept in .work/part-08/divide/country-coverage-un-flags.csv.",
                "population": "World Bank SP.POP.TOTL of the same year (worldbank-population). Empty if the World Bank has none (e.g. Taiwan).",
                "beyond_3g_people / beyond_4g_people": "population x (100 - coverage) / 100. Calculated.",
                "beyond_3g_2026_modelled_people": "Modelled, for drawing only: ITU's 2026 regional total beyond 3G shared out by the latest country values (factors in checks). Not an ITU country estimate; do not quote.",
            },
            "country-electricity.csv": {
                "access_pct / access_urban_pct / access_rural_pct": "SDG 7.1.1, share of the population with access to electricity, 2024; World Bank WDI (EG.ELC.ACCS.ZS, .UR.ZS, .RU.ZS, release of 2026-11-11, CC BY 4.0). Identical to the UN SDG copy used before for all 214 economies.",
                "without_electricity_people": "population x (100 - access) / 100. Calculated.",
            },
        },
        "checks": msgs,
        "written": "2026-12-17",
    }
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False) + "\n")
    for m in msgs:
        print(m)


if __name__ == "__main__":
    main()
