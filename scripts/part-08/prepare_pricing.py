"""Part 08, Scene 03 pricing data: "What can $10 buy?" and the ITU ICT Price Baskets.

Steps (all reproducible; downloads are cached once under .work/part-08/pricing/cache/):

    .venv/bin/python -I scripts/part-08/prepare_pricing.py fetch   # ITU workbooks, Fed H.10, operator pages
    .venv/bin/python -I scripts/part-08/prepare_pricing.py build   # writes data/processed/part-08/pricing/

Inputs
- ITU ICT Price Baskets 2008-2025 (Dec 2025 release, source id itu-ipb-2008-2025) and the 2025
  allowance workbook (Nov 2025 release, itu-ipb-2025-baskets; both records are in
  data/sources/part08-affordability.json): .work only, because the ITU website terms do not grant
  redistribution of the files.
- Federal Reserve H.10 release of 2026-12-14 (noon buying rates in New York, 2026-12-11).
- data/raw/part-08/pricing/mobile-offers.json: offers transcribed by hand from official operator
  tariff pages on 2026-12-17, each with a verbatim quote and the cache folder of the page.

Outputs kept in .work/part-08/pricing/processed/, never shipped: ITU's terms allow non-commercial
download, copy and use, but not distribution, and these tables are its price database cut anew. The
site ships only the few values a scene shows, each with its source id (src/lib/data/divide-cost.json,
written by scripts/part-08/build_cost.py from these tables).
- itu-baskets.csv            one row per economy and current ITU basket, 2025 (latest country release)
- itu-baskets-series.csv     long time series 2008-2025 of the data-only and fixed baskets, with status
- itu-basket-medians.csv     ITU's own annual group medians (income, region, world), current baskets

Outputs (data/processed/part-08/pricing/)
- itu-basket-codes.csv       names of the basket codes, no values
- fx-h10-2026-12-11.csv      the exchange rates used for the USD 10 budget
- ten-dollars.csv            what USD 10 buys from the largest operator's own tariff page, per country
"""
from __future__ import annotations

import csv
import html
import json
import math
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from pricing_cache import fetch  # noqa: E402
from pricing_xlsx import read_xlsx  # noqa: E402

ROOT = HERE.parents[1]
CACHE = ROOT / ".work" / "part-08" / "pricing" / "cache"
OUT = ROOT / "data" / "processed" / "part-08" / "pricing"
# ITU's price tables, cut anew from its workbooks: for our own use only, see above.
ITU_OUT = ROOT / ".work" / "part-08" / "pricing" / "processed"
OFFERS = ROOT / "data" / "raw" / "part-08" / "pricing" / "mobile-offers.json"

SOURCES = {
    "itu-ictpricebaskets-2008-2025": "https://www.itu.int/en/ITU-D/Statistics/Documents/ICT_Prices/ITU_ICTPriceBaskets_2008-2025.xlsx",
    "itu-ictpricebaskets-allowance-2025": "https://www.itu.int/en/ITU-D/Statistics/Documents/ICT_Prices/ITU_ICTPriceBaskets_Allowance_2025.xlsx",
    "itu-ictprices-page": "https://www.itu.int/en/ITU-D/Statistics/Pages/ICTprices/default.aspx",
    "itu-ipb-manual-2025": "https://www.itu.int/en/ITU-D/Statistics/Documents/ICT_Prices/ITU_IPBQManual_2025.pdf",
    "itu-ff26-affordability-page": "https://www.itu.int/itu-d/reports/statistics/2026/10/13/ff26-affordability-of-ict-services/",
    "itu-terms-of-use": "https://www.itu.int/en/about/Pages/terms-of-use.aspx",
    "fed-h10-current": "https://www.federalreserve.gov/releases/h10/current/",
    "fed-website-policies": "https://www.federalreserve.gov/disclaimer.htm",
    # Only to compare and to check currency coverage; not used in any result:
    "treasury-rates-2026": "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/rates_of_exchange?filter=record_date:gte:2026-06-30&page[size]=1000&sort=-record_date",
    "ecb-eurofxref-daily": "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
    "imf-rms-month": "https://www.imf.org/external/np/fin/data/rms_mth.aspx?SelectDate=2026-11-30&reportType=REP",
    # Operator sizes behind the choice of operator:
    "ind-trai-pr166-2026": "https://trai.gov.in/sites/default/files/2026-12/PR_No166of2026.pdf",
    "jpn-mic-whitepaper-r08-share": "https://www.soumu.go.jp/johotsusintokei/whitepaper/ja/r08/html/nd212270.html",
    "tha-true-q2-2026-results": "https://www.true.th/blog/en/q22569/",
}
# Note: the H.10 "current" page moves on every Monday. The cached copy of 2026-12-17 holds the
# release of 2026-12-14; a later fetch needs the dated release or the Data Download Program.

FX_DATE = "2026-12-11"
BUDGET_USD = 10.0
# Currencies quoted in the H.10 table as US dollars per currency unit (marked * there).
USD_PER_UNIT = {"EUR", "GBP", "AUD", "NZD"}
H10_NAMES = {
    "AUSTRALIA DOLLAR": "AUD", "BRAZIL REAL": "BRL", "CANADA DOLLAR": "CAD", "CHINA, P.R. YUAN": "CNY",
    "DENMARK KRONE": "DKK", "EMU MEMBERS EURO": "EUR", "HONG KONG DOLLAR": "HKD", "INDIA RUPEE": "INR",
    "JAPAN YEN": "JPY", "MALAYSIA RINGGIT": "MYR", "MEXICO PESO": "MXN", "NEW ZEALAND DOLLAR": "NZD",
    "NORWAY KRONE": "NOK", "SINGAPORE DOLLAR": "SGD", "SOUTH AFRICA RAND": "ZAR", "SOUTH KOREA WON": "KRW",
    "SRI LANKA RUPEE": "LKR", "SWEDEN KRONA": "SEK", "SWITZERLAND FRANC": "CHF", "TAIWAN DOLLAR": "TWD",
    "THAILAND BAHT": "THB", "UNITED KINGDOM POUND": "GBP", "VENEZUELA BOLIVAR": "VES",
}

# Current ITU baskets (2025 methodology) and the sheet of the allowance workbook for each.
BASKETS = {
    "mobile-data-5gb": ("i271mb_5GB", "Data-only mobile broadband basket (5 GB)", "MobileBB"),
    "fixed-broadband-5gb": ("i154_FBB5", "Fixed-broadband basket (5 GB)", "FixedBB"),
    "mobile-voice-low-1gb": ("i271mb_low_1GB", "Mobile data and voice low-consumption basket (70 min, 50 SMS, 1 GB)", "MobileDataVoice_low"),
    "mobile-voice-high-5gb": ("i271mb_high_5GB", "Mobile data and voice high-consumption basket (140 min, 20 SMS, 5 GB)", "MobileDataVoice_high_5GB"),
}
SERIES_PREFIXES = ("i271mb_", "i154_FBB", "i271md_pd_B1GB")
DISPLAY = {"TWN": "Taiwan"}  # ITU lists Taiwan as "Taiwan, Province of China"
ALLOWANCE_ALIASES = {"Turkey": "Türkiye", "Palestine*": "State of Palestine", "Palestine": "State of Palestine",
                     "Falkland (Malvinas) Is.": "Falkland Islands"}


def num(v):
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip()
    if s in ("", "NA", "n.a.", "..", "-"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def text(v) -> str:
    if v is None:
        return ""
    if isinstance(v, float):
        return f"{v:g}"
    return re.sub(r"\s+", " ", str(v)).strip()


def r(x, nd=2):
    return "" if x is None else f"{round(x, nd):.{nd}f}"


def fixed_group(speed: str, cap: str) -> str:
    """Comparability class of a fixed plan: unlike plans must not be shown as the same service."""
    sp = num(speed)
    capped = cap not in ("", "Unlimited") and num(cap) is not None
    if sp is None:
        tier = "speed not stated"
    elif sp < 10:
        tier = "under 10 Mbit/s"
    elif sp < 100:
        tier = "10-99 Mbit/s"
    else:
        tier = "100 Mbit/s or more"
    if not capped:
        cap_class = "no cap" if cap == "Unlimited" else "cap not stated"
    elif num(cap) == 5:
        # ITU manual 2025, p. 20: for a plan without limit, respondents enter the basket's 5 GB.
        cap_class = "5 GB entered (a cap, or an unlimited plan entered as 5 GB)"
    elif num(cap) < 100:
        cap_class = "capped under 100 GB"
    else:
        cap_class = "capped at 100 GB or more"
    return f"{tier}; {cap_class}"


def write_csv(path: Path, header: list[str], rows: list[list]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)
    print(f"wrote {path.relative_to(ROOT)} ({len(rows)} rows)")


# ---------------------------------------------------------------- ITU baskets

def build_itu() -> None:
    hist = read_xlsx(CACHE / "itu-ictpricebaskets-2008-2025" / "body.xlsx")
    allow = read_xlsx(CACHE / "itu-ictpricebaskets-allowance-2025" / "body.xlsx")
    econ = hist["economies_2008-2025"]
    head = econ[0]
    years = [int(y) for y in head[10:]]
    by_name, meta = {}, {}
    values = {}  # (iso, code) -> {year: value}
    for row in econ[1:]:
        if not row or not row[0]:
            continue
        iso, name, code = row[0], row[1], row[2]
        by_name[name] = iso
        meta[iso] = {"economy": name, "region": row[5], "ldc": int(row[6] or 0), "lldc": int(row[7] or 0),
                     "sids": int(row[8] or 0), "income": row[9]}
        values[(iso, code)] = {y: num(v) for y, v in zip(years, row[10:])}

    # Which years of each code are official (x) or experimental (exp): BasketHistory table.
    status = {}
    bh = hist["BasketHistory"]
    yhead = next(r_ for r_ in bh if r_ and len(r_) > 4 and r_[4] == 2008.0)
    ycols = {int(v): i for i, v in enumerate(yhead) if isinstance(v, float)}
    for row in bh:
        if row and len(row) > 3 and isinstance(row[3], str) and row[3].endswith("*"):
            code = row[3][:-1]
            for y, i in ycols.items():
                mark = row[i] if i < len(row) else None
                if mark in ("x", "exp"):
                    status[(code, y)] = "official" if mark == "x" else "experimental"

    # Allowance workbook: operator, allowance and plan metadata of the cheapest qualifying plan.
    details = {}
    for bid, (code, _, sheet) in BASKETS.items():
        rows = allow[sheet]
        hdr_i = next(i for i, r_ in enumerate(rows) if r_ and r_[0] == "Economy")
        hdr = [text(h) for h in rows[hdr_i]]
        for row in rows[hdr_i + 1:]:
            if not row or not row[0] or str(row[0]).startswith(("Note", "Source", "**")):
                continue
            name = ALLOWANCE_ALIASES.get(row[0], row[0])
            iso = by_name.get(name)
            if iso is None:
                print(f"  allowance row without ISO code: {row[0]!r} ({sheet})", file=sys.stderr)
                continue
            details[(iso, bid)] = dict(zip(hdr, row + [None] * (len(hdr) - len(row))))

    rows = []
    checks = 0
    mismatches = []
    for iso in sorted(meta):
        m = meta[iso]
        for bid, (code, label, _) in BASKETS.items():
            usd = values.get((iso, code + "$"), {}).get(2025)
            ppp = values.get((iso, code + "_PPP"), {}).get(2025)
            gni = values.get((iso, code + "_GNI"), {}).get(2025)
            d = details.get((iso, bid), {})
            if usd is None and ppp is None and gni is None and not d:
                continue
            # Cross-check the rounded series against the unrounded allowance table. The series
            # file is the one ITU asks to cite; disagreements are flagged, not corrected.
            flags = []
            for unit_v, key, label_ in ((usd, "USD", "usd"), (ppp, "PPP$", "ppp"), (gni, "as % of GNI p.c.", "gni")):
                dv = num(d.get(key))
                if unit_v is not None and dv is not None:
                    checks += 1
                    if abs(unit_v - dv) >= 0.011:
                        flags.append(f"{label_}: series {unit_v:g}, allowance table {dv:.2f}")
                elif (unit_v is None) != (dv is None) and d:
                    flags.append(f"{label_}: series {'n.a.' if unit_v is None else f'{unit_v:g}'}, "
                                 f"allowance table {'n.a.' if dv is None else f'{dv:.2f}'}")
            if flags:
                mismatches.append((iso, bid, flags))
            if bid == "fixed-broadband-5gb":
                allowance = text(d.get("Cap per month, in GB"))
                speed = text(d.get("Speed Mbit/s"))
                operator = text(d.get("Internet Service Provider (ISP)"))
                conn = num(d.get("Connection charges a % of monthly fee"))
                tax = text(d.get("Tax rate included (%)"))
                voice = sms = ""
            else:
                key = "Monthly data allowance (in GB) **" if bid == "mobile-data-5gb" else "data (in GB)"
                allowance = text(d.get(key))
                speed = ""
                operator = text(d.get("Operator"))
                conn = None
                tax = text(d.get("Tax rate") if "Tax rate" in d else d.get("Tax rate (%)"))
                voice = text(d.get("voice (in minutes)"))
                sms = text(d.get("SMS"))
            rows.append([
                iso, DISPLAY.get(iso, m["economy"]), m["economy"], m["region"], m["income"], m["ldc"], m["lldc"],
                m["sids"], 2025, bid, label, r(usd), r(ppp), r(gni), operator, allowance, speed,
                text(d.get("Technology")), tax, r(conn, 1), voice, sms, text(d.get("Notes")),
                fixed_group(speed, allowance) if bid == "fixed-broadband-5gb" else "",
                status.get((code, 2025), ""), "; ".join(flags),
                "itu-ipb-2008-2025;itu-ipb-2025-baskets",
            ])
    print(f"  ITU cross-checks: {checks} values compared, {len(mismatches)} rows disagree between the two files")
    for mm in mismatches:
        print("   ", mm)
    write_csv(ITU_OUT / "itu-baskets.csv", [
        "iso3", "name", "economy_itu", "itu_region", "income_group_2025", "ldc", "lldc", "sids", "year",
        "basket", "basket_name", "price_usd", "price_ppp_dollars", "pct_monthly_gni_pc", "operator",
        "plan_data_allowance_gb", "fixed_speed_mbps", "technology", "tax_rate_pct",
        "fixed_connection_charge_pct_of_monthly_fee", "voice_minutes", "sms", "itu_note", "fixed_comparability_group", "basket_status",
        "files_disagree", "source_ids"], rows)

    # Long series for the data-only and fixed baskets, every definition kept apart.
    series = []
    names = {row[2]: row[3] for row in econ[1:] if row and row[2]}
    for (iso, code), yv in sorted(values.items()):
        base = re.sub(r"(\$|_PPP|_GNI)$", "", code)
        if not base.startswith(SERIES_PREFIXES) or "_low_" in base or "_high_" in base:
            continue
        for y, v in yv.items():
            if v is None:
                continue
            unit_code = "usd" if code.endswith("$") else "ppp" if code.endswith("_PPP") else "gni"
            series.append([iso, base, unit_code, y, r(v), status.get((base, y), "not in BasketHistory")])
    write_csv(ITU_OUT / "itu-baskets-series.csv",
              ["iso3", "basket_code", "unit", "year", "value", "status"], series)
    # Basket codes, names and units: one small lookup instead of repeating names on every row.
    seen = sorted({re.sub(r"(\$|_PPP|_GNI)$", "", c) for (_, c) in values if c.startswith(SERIES_PREFIXES)})
    write_csv(OUT / "itu-basket-codes.csv", ["basket_code", "basket_name", "years_official", "years_experimental"], [
        [b, text(names.get(b + "$") or names.get(b + "_GNI")),
         " ".join(str(y) for (c, y), st in sorted(status.items()) if c == b and st == "official"),
         " ".join(str(y) for (c, y), st in sorted(status.items()) if c == b and st == "experimental")]
        for b in seen if not ("_low_" in b or "_high_" in b or b.startswith("i154_Mob"))])

    # ITU's annual group medians for the current baskets (as published; no recomputation).
    med = hist["medians"]
    hdr = med[2]
    annual = {int(v): i for i, v in enumerate(hdr[:22]) if isinstance(v, float)}
    keep = tuple(code for code, _, _ in BASKETS.values()) + ("i271mb_2GB",)
    mrows = []
    for row in med[3:]:
        if not row or not row[0]:
            continue
        base = re.sub(r"(\$|_PPP|_GNI)$", "", row[0])
        if base not in keep:
            continue
        for y in (2021, 2022, 2023, 2024, 2025):
            v = num(row[annual[y]]) if annual[y] < len(row) else None
            if v is not None:
                mrows.append([base, row[1], row[2], row[3], y, r(v), status.get((base, y), "")])
    write_csv(ITU_OUT / "itu-basket-medians.csv",
              ["basket_code", "unit", "grouping", "group", "year", "median", "status"], mrows)


# ---------------------------------------------------------------- exchange rates

def read_h10() -> dict[str, float]:
    """Currency units per USD on FX_DATE from the cached H.10 release page."""
    t = (CACHE / "fed-h10-current" / "body.html").read_text(encoding="utf-8", errors="ignore")
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    t = re.sub(r"\s+", " ", t)
    m = re.search(r"COUNTRY CURRENCY ((?:[A-Z][a-z]{2}\. \d{1,2} ?){5})", t)
    dates = re.findall(r"[A-Z][a-z]{2}\. \d{1,2}", m.group(1))
    assert dates[-1] == "Dec. 11", dates  # FX_DATE is the last column of the 2026-12-14 release
    rates = {}
    for name, code in H10_NAMES.items():
        mm = re.search(r"\*?" + re.escape(name) + r" ((?:[\d.]+|ND) (?:[\d.]+|ND) (?:[\d.]+|ND) (?:[\d.]+|ND) (?:[\d.]+|ND))", t)
        last = mm.group(1).split()[-1]
        if last == "ND":
            continue
        v = float(last)
        rates[code] = 1 / v if code in USD_PER_UNIT else v
    rates["USD"] = 1.0
    return rates


def build_fx(rates: dict[str, float]) -> None:
    rows = [[c, f"{v:.6g}", "currency units per USD" if c not in USD_PER_UNIT else "currency units per USD (inverted from USD per unit)",
             r(BUDGET_USD * v, 3), FX_DATE, "fed-h10-2026-12-14"] for c, v in sorted(rates.items())]
    write_csv(OUT / f"fx-h10-{FX_DATE}.csv",
              ["currency", "rate", "unit", "usd10_in_local", "date", "source_id"], rows)


# ---------------------------------------------------------------- USD 10 offers

def count_packages(o: dict, budget: float) -> int:
    """Whole packages within the budget; more than one only if the operator lets them add up or queue."""
    n = math.floor(budget / o["price_local"] + 1e-9)
    return n if o["repeat_rule"] in ("concurrent", "queued") else min(n, 1)


def covered_days(o: dict, n: int) -> float:
    if n == 0:
        return 0
    return n * o["validity_days"] if o["repeat_rule"] == "queued" else o["validity_days"]


def open_to_all(o: dict) -> bool:
    return o["standalone"] and not o["restriction"] and not o["promotion"]


def assign_roles(options: list[dict]) -> None:
    """The rule of the USD 10 comparison (see research/part-08/mobile-pricing.md):

    headline   most general full-speed data in whole packages of one kind, open to any adult with a
               prepaid SIM, no promotion, no other paid plan, lasting at least 28 days in total
               (ITU's four-week rule). None if no such purchase fits the budget.
    next-step  the cheapest such four-week plan that the budget cannot buy, if it gives more data
               than the headline (the price cliff).
    most-data  the most data within the budget for a shorter time, if more than the headline.
    smallest   the cheapest purchase open to all.
    """
    for o in options:
        o["_role"] = "other"
    ok = [o for o in options if open_to_all(o)]
    four = [o for o in ok if o["_n"] >= 1 and o["data_gb"] is not None and o["_days"] >= 28]
    best = lambda o: (o["_total"], o["_days"], -o["_n"] * o["price_local"])  # noqa: E731
    head = max(four, key=best) if four else None
    if head:
        head["_role"] = "headline"
    head_gb = head["_total"] if head else 0
    nxt = [o for o in ok if o["_n"] == 0 and o["validity_days"] >= 28
           and (o["data_gb"] is None or o["data_gb"] > head_gb) and not (head and o["data_gb"] is None)]
    if nxt:
        min(nxt, key=lambda o: o["price_local"])["_role"] = "next-step"
    short = [o for o in ok if o["_n"] >= 1 and o["data_gb"] is not None and o["_total"] > head_gb and o["_role"] == "other"]
    if short:
        max(short, key=best)["_role"] = "most-data-under-4-weeks"
    small = [o for o in ok if o["_role"] == "other"]
    if small and min(o["price_local"] for o in small) <= min(o["price_local"] for o in ok):
        min(small, key=lambda o: o["price_local"])["_role"] = "smallest-purchase"
    for o in options:
        if o["_role"] == "other":
            o["_role"] = ("restricted" if not open_to_all(o) else "unlimited" if o["data_gb"] is None else "alternative")


def build_offers(rates: dict[str, float]) -> None:
    if not OFFERS.exists():
        print(f"skip ten-dollars.csv: {OFFERS.relative_to(ROOT)} missing")
        return
    data = json.loads(OFFERS.read_text())
    rows, summary = [], []
    for c in data["countries"]:
        cur = c["currency"]
        rate = rates[cur]
        budget = BUDGET_USD * rate
        for o in c["options"]:
            o["_n"] = count_packages(o, budget)
            o["_days"] = covered_days(o, o["_n"])
            o["_total"] = None if o["data_gb"] is None else round(o["_n"] * o["data_gb"], 3)
            # Would the count change if the dollar were worth 5 percent more or less?
            o["_fx"] = cur != "USD" and (count_packages(o, budget * 0.95) != o["_n"]
                                         or count_packages(o, budget * 1.05) != o["_n"])
        assign_roles(c["options"])
        order = ["headline", "next-step", "most-data-under-4-weeks", "smallest-purchase", "unlimited", "alternative", "restricted"]
        for o in sorted(c["options"], key=lambda o: order.index(o["_role"])):
            sens = []
            if o["_fx"]:
                sens.append("count changes if the rate moves 5%")
            if o["tax_included"] is False:
                sens.append("price excludes taxes")
            conditions = " ".join(x for x in (o["data_rule"], o["conditions"]) if x)
            if o["restriction"]:
                conditions = f"Restricted: {o['restriction']}. " + conditions
            rows.append([
                c["country"], c["iso3"], c["operator"], "yes" if c["operator_is_itu_reference"] else "no", o["_role"],
                o["id"], o["plan_name"], o["plan_type"], f"{o['price_local']:g}", cur, r(budget, 2),
                r(o["price_local"] / rate, 2), r(100 * (o["price_local"] / budget - 1), 1),
                {True: "included", False: "excluded", None: "not stated"}[o["tax_included"]], o["tax_note"],
                "" if o["data_gb"] is None else f"{o['data_gb']:g}", "yes" if o["unlimited"] else "no",
                f"{o['validity_days']:g}", o["repeat_rule"], o["_n"],
                "" if o["_total"] is None else f"{o['_total']:g}", f"{o['_days']:g}", conditions,
                "yes" if o["promotion"] else "no", "; ".join(sens), o["url"], o["retrieved"], o["source_id"],
                "published-offer",
            ])
            if o["_role"] in ("headline", "next-step"):
                summary.append((c["iso3"], o["_role"], o["id"], o["_n"], o["_total"], o["_days"], round(o["price_local"] / rate, 2)))
        if not any(o["_role"] == "headline" for o in c["options"]):
            summary.append((c["iso3"], "headline", "none: USD 10 buys no four-week plan", 0, 0, 0, None))
    write_csv(OUT / "ten-dollars.csv", [
        "country", "iso3", "operator", "operator_is_itu_reference", "role", "offer_id", "plan_name", "plan_type",
        "price_local", "currency", "usd10_in_local", "price_usd", "price_vs_budget_pct", "tax", "tax_note",
        "data_gb", "unlimited", "validity_days", "repeat_rule", "packages_affordable_usd10", "total_gb",
        "total_days", "conditions", "promotion", "sensitivity", "url", "retrieved", "source_id", "kind"], rows)
    for line in sorted(summary):
        print("   ", line)


def main() -> None:
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "fetch":
        for key, url in SOURCES.items():
            print(key, fetch(key, url))
        if OFFERS.exists():
            # Operator pages: plain fetch. Pages drawn by JavaScript (cache keys ending in -r) need
            # scripts/part-08/pricing_render.mjs; their URLs are listed in data/sources/part08-pricing.json.
            seen = set()
            for c in json.loads(OFFERS.read_text())["countries"]:
                for o in c["options"]:
                    if o["cache_key"] not in seen and not o["cache_key"].endswith("-r"):
                        seen.add(o["cache_key"])
                        print(o["cache_key"], fetch(o["cache_key"], o["url"]))
        return
    build_itu()
    rates = read_h10()
    build_fx(rates)
    build_offers(rates)


if __name__ == "__main__":
    main()
