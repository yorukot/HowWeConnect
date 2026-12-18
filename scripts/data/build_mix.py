"""Rebuild the archived download shares for the retired chapter.

Every share is a printed volume divided by all downloads of the same network, so that 100 %
uses the same denominator throughout each network. The percentages printed beside the applications are kept for
comparison: they are shares of a smaller total that the report does not define.
Reads data/raw/traffic-mix and writes data/processed/traffic-mix.json. No network access.
Run:  python3 scripts/data/build_mix.py
"""

import json
import pathlib
from decimal import Decimal
from fractions import Fraction as F

from build_facts import dec

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/traffic-mix"
SOURCE = "sandvine-gipr-2024-traffic-mix"
RESIDUAL = "other"
# 1 GB is taken as 1,000 MB; the report does not define its units.
MEGABYTES = {"KB": F(1, 1000), "MB": F(1), "GB": F(1000)}
UNITS = {"MB": "megabyte", "GB": "gigabyte"}

# id: (raw table, decimals of a percentage that the rounding of the volumes supports)
DISTRIBUTIONS = {
    "content-mobile": ("content-mobile-downstream", 1),
    "apps-mobile": ("application-mobile-downstream", 1),
    "apps-fixed": ("application-fixed-downstream", 0),
}
# Table with all downloads of a network, and the unit in which the total is given.
TOTALS = {"mobile": ("category-mobile-downstream", "MB"), "fixed": ("category-fixed-downstream", "GB")}
# Far below 0.01 %: kept in the raw table, counted as part of the rest.
TINY = {"machine-to-machine", "ar-vr"}

# Figures that the story states, id: (distribution, rows added up, decimals shown)
FIGURES = {
    "streaming": ("content-mobile", ["on-demand-streaming", "live-streaming"], 0),
    "on-demand": ("content-mobile", ["on-demand-streaming"], 0),
    "live": ("content-mobile", ["live-streaming"], 0),
    "messaging": ("content-mobile", ["messaging"], 0),
    "top-apps": ("apps-mobile", ["youtube", "facebook", "tiktok"], 1),
    "meta": ("apps-mobile", ["facebook", "instagram", "whatsapp"], 1),
    "alphabet": ("apps-mobile", ["youtube"], 1),
    "bytedance": ("apps-mobile", ["tiktok"], 1),
    "top-companies": ("apps-mobile", ["facebook", "instagram", "whatsapp", "youtube", "tiktok"], 1),
    "netflix-mobile": ("apps-mobile", ["netflix"], 0),
    "netflix-fixed": ("apps-fixed", ["netflix"], 0),
    "social-mobile": ("apps-mobile", ["facebook", "tiktok", "instagram", "snapchat"], 0),
    "social-fixed": ("apps-fixed", ["facebook", "tiktok", "instagram", "snapchat"], 0),
}

# Names of products and companies are the same in every language. The report prints
# "Tik Tok" and "X (Twitter)".
NAMES = {
    "youtube": "YouTube",
    "facebook": "Facebook",
    "tiktok": "TikTok",
    "instagram": "Instagram",
    "snapchat": "Snapchat",
    "netflix": "Netflix",
    "disney-plus": "Disney+",
    "whatsapp": "WhatsApp",
    "telegram": "Telegram",
    "x": "X",
    "amazon-prime": "Amazon Prime",
    "xbox-live": "Xbox Live",
    "meta": "Meta",
    "alphabet": "Alphabet",
    "bytedance": "ByteDance",
    "snap": "Snap",
    "netflix-inc": "Netflix",
    "disney": "Disney",
    "telegram-owner": "Telegram",
    "x-corp": "X Corp.",
    "amazon": "Amazon",
    "microsoft": "Microsoft",
}


def read(name):
    return json.loads((RAW / f"{name}.json").read_text(), parse_float=Decimal)


def parse(printed):
    """A printed volume such as "1.9 GB": megabytes, decimals, unit."""
    number, unit = printed.split()
    return F(number) * MEGABYTES[unit], len(number.partition(".")[2]), unit


def number(x):
    """A JSON number with as many digits as the exact value has, up to twelve."""
    x = F(x)
    return int(x) if x.denominator == 1 else float(dec(x))


def volume(megabytes, digits, unit):
    return {"value": number(megabytes / MEGABYTES[unit]), "unit": UNITS[unit], "digits": digits}


def total_of(table, unit):
    """All downloads per subscriber and day. The mobile total is printed as 1.6 GB, too coarse
    to divide by, so its rows are added up and rounded to the whole megabytes they are printed in."""
    printed, digits, _ = parse(table["printedVolumeTotal"])
    if unit == "GB":
        return printed, digits
    added = F(round(sum(parse(r["perSubscriberPrinted"])[0] for r in table["rows"])))
    assert abs(added - printed) <= MEGABYTES["GB"] / 10**digits / 2, "rows and printed total disagree"
    return added, 0


def compute(report, ownership):
    tables = {t["id"]: t for t in report["tables"]}
    totals = {}
    for network, (table, unit) in TOTALS.items():
        megabytes, digits = total_of(tables[table], unit)
        totals[network] = {"megabytes": megabytes, "digits": digits, "unit": unit, "table": tables[table]["reference"]}

    distributions, rows_of = {}, {}
    for key, (table_id, digits) in DISTRIBUTIONS.items():
        table = tables[table_id]
        total = totals[table["network"]]
        rows = {}
        for row in table["rows"]:
            megabytes, decimals, unit = parse(row["perSubscriberPrinted"])
            assert megabytes == F(row["perSubscriberMB"]), f"{table_id}: {row['id']} is converted wrongly"
            if row["id"] in TINY:
                assert megabytes / total["megabytes"] < F(1, 10**4), f"{row['id']} is not tiny"
            elif row["id"] != RESIDUAL:
                rows[row["id"]] = (megabytes, {**volume(megabytes, decimals, unit), "printedShare": row["share"]})
        rest = total["megabytes"] - sum(v for v, _ in rows.values())
        assert rest > 0, f"{table_id}: more than everything"
        rows[RESIDUAL] = (rest, {**volume(rest, total["digits"], total["unit"]), "printedShare": None})
        rows_of[key] = {i: v for i, (v, _) in rows.items()}
        distributions[key] = {
            "source": SOURCE,
            "table": table["reference"],
            "page": table["page"],
            "dimension": table["dimension"],
            "network": table["network"],
            "digits": digits,
            "total": {**volume(total["megabytes"], total["digits"], total["unit"]), "table": total["table"]},
            "shares": [[i, number(v * 100 / total["megabytes"])] for i, v in rows_of[key].items()],
            "volumes": {i: v for i, (_, v) in rows.items()},
        }

    figures = {}
    for key, (distribution, ids, digits) in FIGURES.items():
        total = totals[distributions[distribution]["network"]]
        added = sum(rows_of[distribution][i] for i in ids)
        figures[key] = {
            "distribution": distribution,
            "rows": ids,
            "share": number(added * 100 / total["megabytes"]),
            "digits": digits,
            "volume": volume(added, total["digits"], total["unit"]),
        }

    listed = {i for d in ("apps-mobile", "apps-fixed") for i in rows_of[d]} - {RESIDUAL}
    owner = {r["id"]: r["parentId"] for r in ownership}
    assert listed <= set(owner), f"no ownership record: {sorted(listed - set(owner))}"
    owners = {i: owner[i] for d in ("apps-mobile", "apps-fixed") for i in rows_of[d] if owner.get(i)}
    # Everything with an owner has a proper name; the other groups are described by the locale files.
    named = set(owners) | set(owners.values())
    assert named == set(NAMES), f"names out of step: {sorted(named ^ set(NAMES))}"
    return {
        "period": "2023",
        "residual": RESIDUAL,
        "distributions": distributions,
        "owners": owners,
        "figures": figures,
        "names": NAMES,
    }


def main():
    mix = compute(read("sandvine-gipr-2024"), read("ownership"))
    out = ROOT / "data/processed/traffic-mix.json"
    out.write_text(json.dumps(mix, indent="\t", ensure_ascii=False) + "\n")
    for key, d in mix["distributions"].items():
        print(f"{key}: {d['table']} over {d['total']['value']} {d['total']['unit']} ({d['total']['table']})")
        for i, share in d["shares"]:
            v = d["volumes"][i]
            print(f"  {i:22} {v['value']:>8} {v['unit']:9} {share:8.3f} %  printed {v['printedShare'] or '-'}")
    for key, f in mix["figures"].items():
        print(f"{key:16} {f['share']:8.3f} %  {f['volume']['value']} {f['volume']['unit']}")


if __name__ == "__main__":
    main()
