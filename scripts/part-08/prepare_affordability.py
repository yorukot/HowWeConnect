#!/usr/bin/env python3
"""Affordability and working time for Part 08 (scene 03, sections 10.4 to 10.7, and the Atlas).

    .venv/bin/python -I scripts/part-08/prepare_affordability.py --fetch   download what is missing, then build
    .venv/bin/python -I scripts/part-08/prepare_affordability.py           build from the cache only

Fetches (cached in .work/part-08/affordability/, one new folder per site; nothing is fetched twice):
    dl-itu-prices/   ITU ICT Price Baskets: the 2025 basket file and the 2008-2025 series (xlsx)
    dl-ilo-bulk/     ILOSTAT API, rplumber.ilo.org: median and mean hourly earnings, median monthly
                     earnings, mean weekly hours of employees, employment by status (for the share of
                     employees), all years from 2018, codes only
    dl-ilo-dic/      ILOSTAT API dictionaries for the note and source codes
    dl-wb-api/       World Bank API: country list with income level, GNI per capita (Atlas), population
Reads also the text of the ITU Facts and Figures 2026 PDF that Part 03 extracted:
    .work/part-03/connected/text/itu-ff2026.txt
The group medians of that report are written below by hand (FF2026_*). The build stops if the text no
longer contains exactly these numbers in this order.

Writes data/processed/part-08/affordability/
    income-groups.csv              the ITU medians by income group, units of 1,000, ratios
    working-time.csv               the featured economies (rule below), every input and the result
    working-time-candidates.csv    every economy with an ITU 2025 price and ILOSTAT earnings, and why
                                   it is in or out

Working time = monthly price of the ITU data-only mobile broadband basket (at least 5 GB), local
currency, February-March 2025 / median gross hourly earnings of employees, local currency, 2025 or
else 2024 (ILOSTAT). Local price = ITU share of monthly GNI per capita x ITU monthly GNI per capita in
local currency (both from the same ITU file; ITU divided one by the other).

Featured economies: the two most populous economies of each World Bank income group (FY2027
classification) among those that pass every check. Chosen by rule, not by result.

Only the standard library.
"""
import csv
import json
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-08/affordability"
OUT = ROOT / "data/processed/part-08/affordability"
FF_TEXT = ROOT / ".work/part-03/connected/text/itu-ff2026.txt"
UA = "internet-research/1.0"

ITU_DOCS = "https://www.itu.int/en/ITU-D/Statistics/Documents/ICT_Prices/"
ILO_API = "https://rplumber.ilo.org"
WB_API = "https://api.worldbank.org/v2"

FETCH = {
    "dl-itu-prices/ITU_ICTPriceBaskets_Allowance_2025.xlsx": ITU_DOCS + "ITU_ICTPriceBaskets_Allowance_2025.xlsx",
    "dl-itu-prices/ITU_ICTPriceBaskets_2008-2025.xlsx": ITU_DOCS + "ITU_ICTPriceBaskets_2008-2025.xlsx",
    "dl-wb-api/countries.json": WB_API + "/country?format=json&per_page=400",
    "dl-wb-api/gni-atlas.json": WB_API + "/country/all/indicator/NY.GNP.PCAP.CD?format=json&per_page=20000&date=2022:2025",
    "dl-wb-api/population.json": WB_API + "/country/all/indicator/SP.POP.TOTL?format=json&per_page=20000&date=2025",
}
ILO_SERIES = ["EAR_EHRM_SEX_NB_A", "EAR_EHRA_SEX_NB_A", "EAR_EMTM_SEX_NB_A", "HOW_XEES_SEX_NB_A"]
for _id in ILO_SERIES:
    FETCH[f"dl-ilo-bulk/{_id}.csv"] = f"{ILO_API}/data/indicator/?id={_id}&format=.csv&timefrom=2018&type=code"
FETCH["dl-ilo-bulk/EMP_TEMP_SEX_STE_NB_A.csv"] = (f"{ILO_API}/data/indicator/?id=EMP_TEMP_SEX_STE_NB_A"
                                                  "&format=.csv&timefrom=2018&sex=SEX_T&type=code")
for _var in ["note_indicator", "note_source", "source"]:
    FETCH[f"dl-ilo-dic/{_var}.csv"] = f"{ILO_API}/metadata/dic/?var={_var}&lang=en&format=.csv"

# ITU Facts and Figures 2026, pp. 18-19 (PDF pages 24-25), charts "Price of data-only mobile broadband
# (5 GB) basket ..." and "Price of fixed broadband (5 GB) basket ...", percent of GNI per capita.
# Order in the PDF text: each group gives 2026 first, then 2025 (checked against the text of p. 19:
# world mobile "fallen from 1.3 to 1.2", fixed "from 2.5 to 2.3", LLDC 2.7 to 1.7, SIDS 2.1 to 1.9,
# LDC 6.3 to 6.1).
GROUPS = ["World", "Africa", "Americas", "Arab States", "Asia-Pacific", "CIS", "Europe",
          "Low-income", "Lower-middle-income", "Upper-middle-income", "High-income", "LDCs", "LLDCs", "SIDS"]
FF2026_MOBILE = [(1.2, 1.3), (4.5, 5.1), (1.5, 1.7), (1.5, 1.5), (1.2, 1.4), (0.9, 0.9), (0.3, 0.4),
                 (8.0, 8.8), (2.8, 3.1), (1.2, 1.4), (0.4, 0.4), (6.1, 6.3), (1.7, 2.7), (1.9, 2.1)]
FF2026_FIXED = [(2.3, 2.5), (12.0, 15.1), (3.5, 3.1), (3.6, 3.0), (2.3, 2.3), (1.3, 1.3), (0.9, 0.9),
                (25.3, 28.0), (6.2, 7.2), (2.5, 2.6), (0.9, 1.0), (18.9, 19.8), (4.4, 5.6), (2.8, 3.2)]
INCOME_GROUPS = ["High-income", "Upper-middle-income", "Lower-middle-income", "Low-income"]
WB_LEVEL = {"HIC": "High-income", "UMC": "Upper-middle-income", "LMC": "Lower-middle-income", "LIC": "Low-income"}

# Economies left out after reading their notes; the reason goes into the candidates table.
EXCLUDE = {
    "ZWE": "Currencies differ: ITU uses US dollars for the price and the GNI; ILOSTAT reports Zimbabwe dollars (ZWL).",
    "MRT": "ILOSTAT labels the currency MRO, the ouguiya replaced in 2018 at 10:1 by MRU; ITU uses the current ouguiya. Units uncertain.",
}

errors = []


def need(ok, text):
    if not ok:
        errors.append(text)


# ---------------------------------------------------------------- fetch

def fetch_missing():
    for rel, url in FETCH.items():
        path = WORK / rel
        if path.exists() and path.stat().st_size > 0:
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=120) as r:
            data = r.read()
        path.write_bytes(data)
        print(f"fetched {rel} ({len(data)} bytes)")
        time.sleep(2)


# ---------------------------------------------------------------- xlsx (standard library)

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}


def _col(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_xlsx(path):
    """Return {sheet name: [row lists]}; numbers as float, text as str, empty as None."""
    z = zipfile.ZipFile(path)
    strings = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            strings.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    out = {}
    for s in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", NS):
        target = rels[s.get("{%s}id" % NS["r"])].lstrip("/")
        target = target if target.startswith("xl/") else "xl/" + target
        rows = []
        for row in ET.fromstring(z.read(target)).iter("{%s}row" % NS["m"]):
            cells = {}
            for c in row.findall("m:c", NS):
                v = c.find("m:v", NS)
                t = c.get("t")
                if t == "s" and v is not None:
                    val = strings[int(v.text)]
                elif t == "inlineStr":
                    val = "".join(x.text or "" for x in c.iter("{%s}t" % NS["m"]))
                elif v is not None and t not in ("str", "e"):
                    val = float(v.text)
                else:
                    val = v.text if v is not None else None
                cells[_col(c.get("r"))] = val
            rows.append([cells.get(i) for i in range(max(cells) + 1)] if cells else [])
        out[s.get("name")] = rows
    return out


# ---------------------------------------------------------------- inputs

def check_ff2026():
    """The hand-copied medians must be the numbers of the PDF text, in this order."""
    if not FF_TEXT.exists():
        print(f"warning: {FF_TEXT} missing, FF2026 medians not checked against the PDF text")
        return
    text = FF_TEXT.read_text(encoding="utf-8")
    for title, values in [("Price of data-only mobile broadband (5 GB) basket", FF2026_MOBILE),
                          ("Price of fixed broadband (5 GB) basket", FF2026_FIXED)]:
        found = None
        for t in re.finditer(re.escape("UMC affordability target (2%)"), text):
            end = t.start()
            s = text.rfind(title, 0, end)
            block = text[s:end]
            if s >= 0 and "SIDS" in block and "=====" not in block:
                nums = re.findall(r"^\s*(\d+\.\d)\s*$", block.split("SIDS", 1)[1], flags=re.M)
                found = [float(x) for x in nums]
                break
        flat = [v for pair in values for v in pair]
        need(found == flat, f"FF2026 text does not match the copied medians for '{title}': {found}")


def load_itu():
    hist = read_xlsx(WORK / "dl-itu-prices/ITU_ICTPriceBaskets_2008-2025.xlsx")
    basket = read_xlsx(WORK / "dl-itu-prices/ITU_ICTPriceBaskets_Allowance_2025.xlsx")
    iso = {}
    for r in hist["economies_2008-2025"][1:]:
        if r and r[0]:
            iso[r[1]] = r[0]
    iso["Turkey"] = "TUR"  # the basket file uses the older name; the series uses Türkiye
    over = basket["Overview"]
    need(any(r and "February-March 2025" in str(r[1]) for r in over), "ITU basket file: period not Feb-Mar 2025")
    mobile, fixed, gni = {}, {}, {}
    for r in basket["MobileBB"][2:]:
        if r and r[0] in iso:
            mobile[iso[r[0]]] = {"economy": r[0], "pct": r[1], "usd": r[2], "operator": r[4],
                                 "allowance_gb": r[5], "tax_pct": r[6], "technology": r[7],
                                 "note": (r[8] or "").strip() if len(r) > 8 else ""}
    for r in basket["FixedBB"][2:]:
        if r and r[0] in iso:
            fixed[iso[r[0]]] = {"pct": r[1], "usd": r[2], "isp": r[4], "speed_mbps": r[5], "cap_gb": r[6],
                                "technology": r[7], "connection_pct_of_fee": r[8], "tax_pct": r[9]}
    for r in basket["GNI"][1:]:
        if r and r[0] in iso and isinstance(r[1], float):
            note = r[2] or ""
            m = re.search(r"GNI data year: (\d{4})\. In (.+?)(?:\. Currencies|\.?\s*$)", note)
            gni[iso[r[0]]] = {"monthly_lcu": r[1], "year": int(m.group(1)) if m else None,
                              "currency": m.group(2).strip().rstrip(".") if m else "", "note": note}
    return mobile, fixed, gni


def load_ilo(name):
    out = {}
    with open(WORK / "dl-ilo-bulk" / f"{name}.csv", encoding="utf-8") as f:
        for x in csv.DictReader(f):
            if x["sex"] == "SEX_T":
                out.setdefault(x["ref_area"], {})[int(x["time"])] = x
    return out


def load_employees_share():
    """Employees as a share of all employed persons, {iso: {year: (percent, source)}}."""
    parts = {}
    with open(WORK / "dl-ilo-bulk/EMP_TEMP_SEX_STE_NB_A.csv", encoding="utf-8") as f:
        for x in csv.DictReader(f):
            if x["sex"] != "SEX_T" or not x["obs_value"]:
                continue
            if x["classif1"] in ("STE_AGGREGATE_EES", "STE_AGGREGATE_TOTAL"):
                key = (x["ref_area"], int(x["time"]), x["source"])
                parts.setdefault(key, {})[x["classif1"]] = float(x["obs_value"])
    out = {}
    for (iso, year, source), v in parts.items():
        if v.get("STE_AGGREGATE_TOTAL") and "STE_AGGREGATE_EES" in v:
            out.setdefault(iso, {})[year] = (100 * v["STE_AGGREGATE_EES"] / v["STE_AGGREGATE_TOTAL"], source)
    return out


def load_dic(var, key):
    with open(WORK / "dl-ilo-dic" / f"{var}.csv", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    if var == "source":
        return {(r["source"], r["ref_area"]): r["source.label"] for r in rows}
    return {r[key]: r[key + ".label"] for r in rows}


def load_wb():
    countries = json.loads((WORK / "dl-wb-api/countries.json").read_text())[1]
    level = {c["id"]: c["incomeLevel"]["id"] for c in countries}
    name = {c["id"]: c["name"] for c in countries}
    gni = {}
    for x in json.loads((WORK / "dl-wb-api/gni-atlas.json").read_text())[1]:
        if x["value"] is not None:
            gni.setdefault(x["countryiso3code"], {})[int(x["date"])] = x["value"]
    pop = {x["countryiso3code"]: x["value"] for x in json.loads((WORK / "dl-wb-api/population.json").read_text())[1]
           if x["value"] is not None}
    return level, name, gni, pop


# ---------------------------------------------------------------- build

def r(x, n):
    return None if x is None else round(x, n)


def income_groups():
    rows = []
    hi = dict(zip(GROUPS, FF2026_MOBILE))["High-income"], dict(zip(GROUPS, FF2026_FIXED))["High-income"]
    for basket, values, high, n in [("mobile-data-only-5gb", FF2026_MOBILE, hi[0], 202),
                                    ("fixed-broadband-5gb", FF2026_FIXED, hi[1], 192)]:
        table = dict(zip(GROUPS, values))
        for g in INCOME_GROUPS + ["World"]:
            for year, idx in [(2026, 0), (2025, 1)]:
                v = table[g][idx]
                h = high[idx]
                same = g == "High-income"
                lo = None if same else (v - 0.05) / (h + 0.05)
                up = None if same else (v + 0.05) / (h - 0.05)
                rows.append({
                    "basket": basket, "group": g, "year": year, "median_pct_of_monthly_gni_pc": v,
                    "units_of_1000": round(v * 10), "ratio_to_high_income": r(v / h, 2),
                    "ratio_min_from_rounding": r(lo, 2), "ratio_max_from_rounding": r(up, 2),
                    "meets_2pct_target": "yes" if v <= 2.0 else "no",
                    "classification": "World Bank income groups, July 2026 release (FY2027)",
                    "economies_in_world_median": n,
                    "source_id": "itu-ff2026-affordability", "kind": "calculated",
                    "note": "Median over economies with data for both 2025 and 2026; values rounded by ITU to 0.1",
                })
    rows.append({"basket": "both", "group": "Affordability target", "year": None,
                 "median_pct_of_monthly_gni_pc": 2.0, "units_of_1000": 20, "ratio_to_high_income": None,
                 "ratio_min_from_rounding": None, "ratio_max_from_rounding": None, "meets_2pct_target": "",
                 "classification": "", "economies_in_world_median": None,
                 "source_id": "itu-ff2026-affordability; broadband-commission-target-2",
                 "kind": "illustrative",
                 "note": "Target, not a measurement. ITU FF2026: the universal and meaningful connectivity target. "
                         "Broadband Commission Target 2: by 2025, entry-level broadband in low- and middle-income "
                         "countries at less than 2 percent of monthly GNI per capita"})
    return rows


def working_time():
    mobile, fixed, gni = load_itu()
    ehrm, ehra, emtm, how = (load_ilo(n) for n in ILO_SERIES)
    ni = load_dic("note_indicator", "note_indicator")
    ns = load_dic("note_source", "note_source")
    src = load_dic("source", "source")
    level, wbname, atlas, pop = load_wb()
    ees = load_employees_share()

    def latest(series, iso):
        for y in (2025, 2024):
            if y in series.get(iso, {}):
                return y, series[iso][y]
        return None, None

    def notes(x):
        codes = [c for c in (x["note_indicator"] or "").split("_") if c]
        codes_s = [c for c in (x["note_source"] or "").split("_") if c]
        cur = [ni.get(c, c) for c in codes if ni.get(c, "").startswith("Currency")]
        other = [ni.get(c, c) for c in codes if not ni.get(c, "").startswith("Currency")]
        other += [ns.get(c, c) for c in codes_s if c != "R1:3513"]
        return (cur[0].split(" - ", 1)[1] if cur else ""), other

    rows = []
    for iso in sorted(set(mobile) & (set(ehrm) | set(ehra))):
        m = mobile[iso]
        g = gni.get(iso)
        y, med = latest(ehrm, iso)
        ya, mean = latest(ehra, iso)
        ym, mmon = latest(emtm, iso)
        yh, hrs = latest(how, iso)
        status, why = "in", []
        if med is None and mean is None:
            older = max(list(ehrm.get(iso, {})) + list(ehra.get(iso, {})))
            why.append(f"latest ILOSTAT hourly earnings are for {older}, not 2024 or 2025")
        price = None
        if not isinstance(m["pct"], float) or g is None:
            status, why = "out", why + ["ITU gives no share of GNI, so no local-currency price"]
        else:
            price = m["pct"] / 100 * g["monthly_lcu"]
        if med is None:
            status = "out"
            if mean is not None:
                why.append("ILOSTAT gives the mean but not the median hourly earnings for 2024 or 2025")
        currency, wnotes = notes(med) if med else ("", [])
        if any("Main cities" in n or "Excluding" in n or "excluding some" in n for n in wnotes):
            status, why = "out", why + ["earnings do not cover the whole country"]
        if iso in EXCLUDE:
            status, why = "out", why + [EXCLUDE[iso]]
        if g and "U.S. dollar" in g["currency"] and "USD" not in currency and "Balboa" not in currency:
            status, why = "out", why + ["ITU price in US dollars, earnings in local currency"]
        lvl = WB_LEVEL.get(level.get(iso, ""), "")
        if not lvl:
            status, why = "out", why + ["no World Bank income group"]
        median_hourly = float(med["obs_value"]) if med else None
        ratio_check = None
        if med and mmon and g:
            ratio_check = float(mmon["obs_value"]) / g["monthly_lcu"]
            if not 0.2 <= ratio_check <= 3.0:
                status, why = "out", why + [f"median monthly earnings are {ratio_check:.2f} x monthly GNI per capita; units doubtful"]
        hours = price / median_hourly if price and median_hourly else None
        # The same survey one year earlier, to show how much the result moves from year to year.
        before = ehrm.get(iso, {}).get(y - 1) if med else None
        if before and (before["source"] != med["source"] or not before["obs_value"]):
            before = None
        share = ees.get(iso, {}).get(y) if y else None
        if share and med and share[1] != med["source"]:
            share = None
        f = fixed.get(iso, {})
        same_currency = g and "Currencies differ" not in g["note"]
        fprice = f["pct"] / 100 * g["monthly_lcu"] if same_currency and isinstance(f.get("pct"), float) else None
        rows.append({
            "iso3": iso, "economy": wbname.get(iso, m["economy"]), "income_group_fy2027": lvl,
            "status": status, "reason": "; ".join(why),
            "population_2025": pop.get(iso),
            "gni_pc_atlas_usd_2025": atlas.get(iso, {}).get(2025),
            "currency": currency or (g["currency"] if g else ""),
            "price_period": "2025-02/2025-03",
            "basket": "ITU data-only mobile broadband basket (at least 5 GB a month)",
            "operator": m["operator"], "allowance_gb": m["allowance_gb"], "technology": (m["technology"] or "").strip(),
            "tax_included_pct": r(m["tax_pct"], 2) if isinstance(m["tax_pct"], float) else m["tax_pct"],
            "itu_price_pct_of_monthly_gni_pc": r(m["pct"], 3) if isinstance(m["pct"], float) else None,
            "itu_monthly_gni_pc_lcu": r(g["monthly_lcu"], 3) if g else None,
            "itu_gni_year": g["year"] if g else None,
            "itu_gni_currency": g["currency"] if g else "",
            "price_lcu": r(price, 2), "price_usd_itu": r(m["usd"], 2) if isinstance(m["usd"], float) else None,
            "median_hourly_earnings_lcu": median_hourly, "median_hourly_year": y,
            "wage_survey": src.get((med["source"], iso), med["source"]) if med else "",
            "wage_source_code": med["source"] if med else "",
            "wage_notes": "; ".join(wnotes),
            "mean_hourly_earnings_lcu": float(mean["obs_value"]) if mean else None, "mean_hourly_year": ya,
            "median_monthly_earnings_lcu": float(mmon["obs_value"]) if mmon else None, "median_monthly_year": ym,
            "mean_weekly_hours_employees": float(hrs["obs_value"]) if hrs else None, "weekly_hours_year": yh,
            "employees_share_of_employment_pct": r(share[0], 1) if share else None,
            "working_time_hours": r(hours, 2),
            "working_time_minutes": round(hours * 60) if hours else None,
            "working_time_hours_at_mean_wage": r(price / float(mean["obs_value"]), 2) if price and mean else None,
            "median_hourly_earnings_year_before_lcu": float(before["obs_value"]) if before else None,
            "working_time_hours_at_pay_of_year_before": r(price / float(before["obs_value"]), 2) if price and before else None,
            "share_of_working_week_pct": r(100 * hours / float(hrs["obs_value"]), 1) if hours and hrs else None,
            "share_of_median_monthly_earnings_pct": r(100 * price / float(mmon["obs_value"]), 2) if price and mmon else None,
            "fixed_price_lcu": r(fprice, 2), "fixed_speed_mbps": f.get("speed_mbps"), "fixed_cap_gb": f.get("cap_gb"),
            "fixed_working_time_hours": r(fprice / median_hourly, 2) if fprice and median_hourly else None,
            "check_monthly_earnings_over_gni": r(ratio_check, 2),
            "price_source_id": "itu-ipb-2025-baskets",
            "wage_source_id": "ilostat-ear-ehrm-2026-12",
            "other_source_ids": "ilostat-ear-ehra-2026-12; ilostat-ear-emtm-2026-12; ilostat-how-xees-2026-12; "
                                "ilostat-emp-ste-2026-12; "
                                "worldbank-income-fy2027; worldbank-gni-atlas-2025; worldbank-population",
            "kind": "calculated",
        })
    # rule: two most populous per income group among those that pass
    featured = set()
    for lvl in INCOME_GROUPS:
        ok = sorted((x for x in rows if x["status"] == "in" and x["income_group_fy2027"] == lvl),
                    key=lambda x: -(x["population_2025"] or 0))
        featured |= {x["iso3"] for x in ok[:2]}
        need(len(ok) >= 2, f"fewer than two economies pass in {lvl}")
    for x in rows:
        x["featured"] = "yes" if x["iso3"] in featured else ""
    return rows


def write(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        for row in rows:
            w.writerow({k: ("" if v is None else v) for k, v in row.items()})
    print(f"wrote {path.relative_to(ROOT)} ({len(rows)} rows)")


def main():
    if "--fetch" in sys.argv:
        fetch_missing()
    check_ff2026()
    groups = income_groups()
    cand = working_time()
    order = {g: i for i, g in enumerate(INCOME_GROUPS)}
    cand.sort(key=lambda x: (order.get(x["income_group_fy2027"], 9), x["iso3"]))
    feat = [x for x in cand if x["featured"]]
    feat.sort(key=lambda x: (order[x["income_group_fy2027"]], x["working_time_hours"]))
    for x in feat:
        need(x["working_time_hours"] and x["median_hourly_year"] in (2024, 2025), f"{x['iso3']}: incomplete")
    if errors:
        print("\n".join("error: " + e for e in errors))
        sys.exit(1)
    write(OUT / "income-groups.csv", groups)
    write(OUT / "working-time.csv", [{k: v for k, v in x.items() if k not in ("status", "reason", "featured")}
                                     for x in feat])
    write(OUT / "working-time-candidates.csv", cand)


if __name__ == "__main__":
    main()
