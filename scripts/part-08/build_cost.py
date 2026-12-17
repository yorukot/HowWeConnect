"""Scene 03 of Part 08, "How much does the Internet cost?": the numbers the site shows.

Reads the processed tables of the research (pricing and affordability) and writes
src/lib/data/divide-cost.json. Every value keeps the ids of the source records it comes from.
ITU's price tables are read from .work/part-08/pricing/processed/, where prepare_pricing.py keeps
them: ITU's terms do not allow passing them on, so only the values the scene shows are written here.
Nothing is fetched and no number is typed here, except where the drawing stands on the globe,
which is a place for the picture (a capital city), not data.

Run: .venv/bin/python -I scripts/part-08/build_cost.py
"""

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PRICING = ROOT / "data/processed/part-08/pricing"
ITU = ROOT / ".work/part-08/pricing/processed"
OFFERS = ROOT / "data/raw/part-08/pricing/mobile-offers.json"
AFFORD = ROOT / "data/processed/part-08/affordability"
SOURCES = ROOT / "data/sources"
OUT = ROOT / "src/lib/data/divide-cost.json"

# Where each country's drawing stands: its capital. A place for the picture, not a value.
PLACES = {
    "TWN": ("TW", 25.03, 121.56),
    "JPN": ("JP", 35.68, 139.69),
    "SGP": ("SG", 1.35, 103.82),
    "IND": ("IN", 28.61, 77.21),
    "THA": ("TH", 13.75, 100.50),
    "ZAF": ("ZA", -25.75, 28.19),
    "DEU": ("DE", 52.52, 13.40),
    "MEX": ("MX", 19.43, -99.13),
    "BRA": ("BR", -15.79, -47.88),
    "USA": ("US", 38.90, -77.04),
    "GBR": ("GB", 51.51, -0.13),
    "IDN": ("ID", -6.21, 106.85),
    "PAK": ("PK", 33.69, 73.05),
    "MLI": ("ML", 12.64, -8.00),
    "BFA": ("BF", 12.37, -1.52),
}

# The rule of the USD 10 test (`assign_roles` in prepare_pricing.py): a purchase counts if it lasts this
# many days or more, the four weeks of ITU's baskets. Checked against the roles below, not typed as data.
MIN_DAYS = 28

# The income groups of ITU's Facts and Figures, in the order the scene goes through them.
GROUPS = [
    ("high", "High-income"),
    ("upperMiddle", "Upper-middle-income"),
    ("lowerMiddle", "Lower-middle-income"),
    ("low", "Low-income"),
]


def rows(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def number(text):
    value = float(text)
    return int(value) if value.is_integer() else value


def ids(text):
    return [s.strip() for s in text.replace(";", ",").split(",") if s.strip()]


def source_records():
    """All source records of the archive; the population of Part 07 chose the economies of the working time."""
    records = {}
    for path in sorted(SOURCES.glob("*.json")):
        if path.name == "manifest.json":
            continue
        for record in json.loads(path.read_text(encoding="utf-8")):
            records.setdefault(record["id"], record)
    return records


def value_of(record, starts):
    """A value of a source record, found by the beginning of its quantity."""
    found = [v for v in record["values"] if v["quantity"].startswith(starts)]
    assert len(found) == 1, (record["id"], starts, len(found))
    return found[0]


def daily_rules():
    """How each offer gives its data, as the operator's page says it: "2 GB per day for 90 days plus 20 GB once"."""
    rules = {}
    for country in json.loads(OFFERS.read_text(encoding="utf-8"))["countries"]:
        for o in country["options"]:
            m = re.match(r"(\d+(?:\.\d+)?) GB per day for (\d+) days(?: plus (\d+(?:\.\d+)?) GB once)?", o.get("data_rule") or "")
            if m:
                day, days, once = number(m[1]), int(m[2]), number(m[3] or 0)
                assert day * days + once == o["data_gb"], o["id"]
                rules[o["id"]] = {"gb": day, "days": days, "once": once}
    return rules


DAILY = daily_rules()


def offer(row):
    return {
        "offer": row["offer_id"],
        "plan": row["plan_name"],
        "gb": number(row["data_gb"]),
        "days": number(row["validity_days"]),
        "price": number(row["price_local"]),
        "currency": row["currency"],
        "usd": number(row["price_usd"]),
        "tax": row["tax"],
        # A daily allowance is never one block of data: so much a day, and what comes once.
        "daily": DAILY.get(row["offer_id"]),
    }


def ten_dollars(fx_source):
    table = rows(PRICING / "ten-dollars.csv")
    countries = []
    for iso3 in dict.fromkeys(r["iso3"] for r in table):
        own = [r for r in table if r["iso3"] == iso3]
        role = {r["role"]: r for r in own if r["role"] in ("headline", "next-step", "most-data-under-4-weeks")}
        first = own[0]
        headline = role.get("headline")
        code, lat, lon = PLACES[iso3]
        entry = {
            "iso3": iso3,
            "code": code,
            "place": [lat, lon],
            "operator": first["operator"],
            "largest": first["operator_is_itu_reference"] == "yes",
            "url": first["url"],
            "retrieved": first["retrieved"],
            "headline": offer(headline) if headline else None,
            "next": offer(role["next-step"]) if "next-step" in role else None,
            # Without a plan of four weeks, the most data for a shorter time, for the notes.
            "short": offer(role["most-data-under-4-weeks"])
            if not headline and "most-data-under-4-weeks" in role
            else None,
            "sources": list(dict.fromkeys([*(r["source_id"] for r in role.values()), fx_source])),
        }
        if headline:
            assert int(headline["total_days"]) >= MIN_DAYS, iso3
        if entry["short"]:
            assert entry["short"]["days"] < MIN_DAYS, iso3
        if headline:
            assert number(headline["total_gb"]) == entry["headline"]["gb"], iso3
            assert float(headline["price_usd"]) <= 10, iso3
        if entry["next"]:
            assert entry["next"]["usd"] > 10, iso3
        countries.append(entry)
    return countries


def tier(group):
    """The speeds of one of ITU's groups of comparable fixed plans; None for a group with a cap."""
    closed = re.fullmatch(r"(\d+)-(\d+) Mbit/s; no cap", group)
    if closed:
        return {"from": int(closed[1]), "to": int(closed[2])}
    open_ = re.fullmatch(r"(\d+) Mbit/s or more; no cap", group)
    if open_:
        return {"from": int(open_[1]), "to": None}
    return None


def home(codes):
    """ITU's fixed-broadband basket of 2025 for the countries of the USD 10 test."""
    out = []
    for r in rows(ITU / "itu-baskets.csv"):
        if r["basket"] != "fixed-broadband-5gb" or r["iso3"] not in codes:
            continue
        cap = r["plan_data_allowance_gb"]
        out.append(
            {
                "iso3": r["iso3"],
                "code": PLACES[r["iso3"]][0],
                "place": list(PLACES[r["iso3"]][1:]),
                "mbps": number(r["fixed_speed_mbps"]),
                "cap": None if cap == "Unlimited" else number(cap),
                "usd": number(r["price_usd"]),
                "installPct": number(r["fixed_connection_charge_pct_of_monthly_fee"]),
                "group": r["fixed_comparability_group"],
                # Plans are compared only within one group; one with a cap is in none.
                "tier": tier(r["fixed_comparability_group"]),
                "year": int(r["year"]),
                "sources": ids(r["source_ids"]),
            }
        )
    return sorted(out, key=lambda e: (e["group"], e["usd"]))


def income(records):
    table = rows(AFFORD / "income-groups.csv")
    pick = lambda basket, group: next(
        r for r in table if r["basket"] == basket and r["group"] == group and r["year"] == "2026"
    )
    groups = []
    for key, name in GROUPS:
        r = pick("mobile-data-only-5gb", name)
        fixed = pick("fixed-broadband-5gb", name)
        groups.append(
            {
                "id": key,
                "pct": number(r["median_pct_of_monthly_gni_pc"]),
                "units": int(r["units_of_1000"]),
                "ratio": number(r["ratio_to_high_income"]),
                "fixedPct": number(fixed["median_pct_of_monthly_gni_pc"]),
                "fixedUnits": int(fixed["units_of_1000"]),
                "sources": ids(r["source_id"]),
            }
        )
    for g in groups:
        assert g["units"] == round(g["pct"] * 10), g
    low = next(r for r in table if r["basket"] == "mobile-data-only-5gb" and r["group"] == "Low-income" and r["year"] == "2026")
    target = next(r for r in table if r["group"] == "Affordability target")
    world = pick("mobile-data-only-5gb", "World")
    meets = value_of(records["itu-ff2026-affordability"], "Economies meeting the 2 percent target, data-only mobile")
    meets_fixed = value_of(records["itu-ff2026-affordability"], "Economies meeting the 2 percent target, fixed")
    basket = re.fullmatch(r"mobile-data-only-(\d+)gb", low["basket"])
    fixed_basket = re.fullmatch(r"fixed-broadband-(\d+)gb", pick("fixed-broadband-5gb", "Low-income")["basket"])
    assert basket and fixed_basket, low["basket"]
    return {
        "year": 2026,
        "units": 1000,
        # The least data a month of ITU's data-only mobile basket, from the name of the basket.
        "basketGb": int(basket[1]),
        "fixedBasketGb": int(fixed_basket[1]),
        "economies": int(low["economies_in_world_median"]),
        "groups": groups,
        "world": {"pct": number(world["median_pct_of_monthly_gni_pc"]), "sources": ids(world["source_id"])},
        "ratio": {
            "value": number(low["ratio_to_high_income"]),
            "min": number(low["ratio_min_from_rounding"]),
            "max": number(low["ratio_max_from_rounding"]),
            "sources": ids(low["source_id"]),
        },
        "target": {
            "pct": number(target["median_pct_of_monthly_gni_pc"]),
            "units": int(target["units_of_1000"]),
            "meets": int(meets["value"].split()[0]) if isinstance(meets["value"], str) else int(meets["value"]),
            "of": int(str(meets["unit"]).split()[-1]),
            "meetsFixed": int(meets_fixed["value"]) if not isinstance(meets_fixed["value"], str) else int(meets_fixed["value"].split()[0]),
            "ofFixed": int(str(meets_fixed["unit"]).split()[-1]),
            "sources": ids(target["source_id"]),
        },
    }


def shown_minutes(minutes):
    """As the scene says it: to five minutes below ten hours, to the hour above. The surveys allow no more."""
    return 5 * round(minutes / 5) if minutes < 600 else 60 * round(minutes / 60)


def work():
    out = []
    for r in rows(AFFORD / "working-time.csv"):
        minutes = int(r["working_time_minutes"])
        assert abs(float(r["working_time_hours"]) * 60 - minutes) < 1, r["iso3"]
        price, wage = float(r["price_lcu"]), float(r["median_hourly_earnings_lcu"])
        assert abs(price / wage * 60 - minutes) < 1, r["iso3"]
        # The same survey one year earlier, where there is one: how much the result moves.
        before = r["median_hourly_earnings_year_before_lcu"]
        minutes_before = round(price / float(before) * 60) if before else None
        if before:
            assert abs(float(r["working_time_hours_at_pay_of_year_before"]) * 60 - minutes_before) < 1, r["iso3"]
        out.append(
            {
                "iso3": r["iso3"],
                "code": PLACES[r["iso3"]][0],
                "group": r["income_group_fy2027"],
                "gb": number(r["allowance_gb"]),
                "price": number(r["price_lcu"]),
                "currency": r["currency"].split("(")[-1].rstrip(")"),
                "wage": number(r["median_hourly_earnings_lcu"]),
                "wageYear": int(r["median_hourly_year"]),
                "minutes": minutes,
                "shown": shown_minutes(minutes),
                "shownYearBefore": shown_minutes(minutes_before) if before else None,
                "employeesPct": number(r["employees_share_of_employment_pct"]),
                "sources": list(dict.fromkeys([r["price_source_id"], r["wage_source_id"], *ids(r["other_source_ids"])])),
            }
        )
    return sorted(out, key=lambda e: e["minutes"])


def main():
    records = source_records()
    fx = rows(PRICING / "fx-h10-2026-12-11.csv")
    fx_source = fx[0]["source_id"]
    usd = next(r for r in fx if r["currency"] == "USD")
    medians = rows(ITU / "itu-basket-medians.csv")
    world = next(
        r
        for r in medians
        if r["basket_code"] == "i271mb_5GB" and r["unit"] == "USD" and r["group"] == "World" and r["year"] == "2025"
    )
    prices = [
        float(r["price_usd"])
        for r in rows(ITU / "itu-baskets.csv")
        if r["basket"] == "mobile-data-5gb" and r["year"] == "2025" and r["price_usd"]
    ]
    median = float(world["median"])
    below, at, above = (sum(p < median for p in prices), sum(p == median for p in prices), sum(p > median for p in prices))
    assert below < len(prices) / 2 and above < len(prices) / 2, (below, at, above)
    ten = ten_dollars(fx_source)
    data = {
        "checked": "2026-12-17",
        "budget": {
            "usd": number(usd["usd10_in_local"]),
            "rateDate": usd["date"],
            "sources": [fx_source],
        },
        "rule": {"minDays": MIN_DAYS, "sources": ["itu-ipb-manual-2025"]},
        "worldMedian": {
            "usd": number(world["median"]),
            "year": 2025,
            # Economies with a price in US dollars, and how many lie below, at and above the median.
            "economies": len(prices),
            "below": below,
            "at": at,
            "above": above,
            "sources": ["itu-ipb-2008-2025", "itu-ipb-2025-baskets"],
        },
        "ten": ten,
        "home": home({c["iso3"] for c in ten}),
        "income": income(records),
        "work": work(),
    }
    used = set()

    def walk(node):
        if isinstance(node, dict):
            used.update(node.get("sources", []))
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(data)
    missing = sorted(used - set(records))
    assert not missing, f"unknown sources: {missing}"
    OUT.write_text(json.dumps(data, indent="\t", ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(ten)} countries, {len(data['home'])} fixed plans, {len(data['work'])} economies, {len(used)} sources")


if __name__ == "__main__":
    main()
