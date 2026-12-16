"""Builds the shares of "Who is using it?" from the published records, exactly.

Every distribution has its own total: people, mobile connections, SIM cards, mobile data or
requests. None of them can be turned into another, so each names its records and its period.
Printed percentages are kept as printed, even where rounding makes them add up to 100.1.
Reads data/raw/machines and writes src/lib/data/users.json. No network access.
Run:  python3 scripts/data/build_users.py
"""

import json
import pathlib
import re
from fractions import Fraction as F

from build_facts import dec

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/machines"
SCALES = {"thousand": 10**3, "million": 10**6, "billion": 10**9}
BILLION, MILLION = 10**9, 10**6


def load():
    records = {}
    for name in ("connected", "bots"):
        for r in json.loads((RAW / f"{name}.json").read_text())["records"]:
            assert r["id"] not in records, f"duplicate record {r['id']}"
            records[r["id"]] = r
    return records


RECORDS = load()


def value(record):
    """The published number in whole units: people, connections, gigabytes, requests or percent."""
    r = RECORDS[record]
    digits = re.sub(r"[\s,]", "", str(r["value"]).removeprefix("around "))
    return F(digits) * SCALES.get(r["unit"].split()[0], 1)


def number(x):
    x = F(x)
    return int(x) if x.denominator == 1 else float(dec(x))


def percent(part, *others):
    part = value(part)
    return part * 100 / (part + sum(value(o) for o in others))


def row(record, scale=None, digits=0):
    """Where a row comes from, and the published amount if it is more than a percentage."""
    if record is None:
        return {"record": None, "source": None, "reference": None, "amount": None}
    r = RECORDS[record]
    amount = None if scale is None else {"value": number(value(record)), "scale": scale, "digits": digits}
    return {"record": record, "source": r["source"], "reference": r["reference"], "amount": amount}


def printed(*rows):
    """Percentages as the source prints them; a row without a record is what they leave of 100."""
    known = sum(value(record) for _, record in rows if record)
    return [(i, value(record) if record else 100 - known, row(record)) for i, record in rows]


def distribution(source, period, digits, rows, units=100):
    """`digits` are the decimals of the shares that the published values support."""
    records = [RECORDS[r["record"]] for _, _, r in rows if r["record"]]
    assert source in {r["source"] for r in records}
    # The records about bots have no status: they are counts of requests.
    kinds = {r.get("status", "measured") for r in records}
    assert len(kinds) == 1, "an estimate and a measurement in one picture"
    return {
        "source": source,
        "period": period,
        "observed": records[0]["period"],
        "kind": kinds.pop(),
        "digits": digits,
        "units": units,
        "shares": [[i, number(share)] for i, share, _ in rows],
        "rows": {i: r for i, _, r in rows},
    }


def distributions():
    personal, machines = "mobile-subscriptions-2026", "iot-cellular-2026"
    other_cards, machine_cards = "belgium-sims-2024", "belgium-m2m-sims-2024"
    other_data, machine_data = "belgium-mobile-traffic-2024", "belgium-m2m-traffic-2024"
    return {
        "people-online": distribution(
            "itu-aggregates-nov-2026-people", "2026", 1,
            printed(("online", "people-online-2026-share"), ("offline", None)),
        ),
        "mobile-connections": distribution(
            "ericsson-mobility-report-nov-2026-devices", "2026", 0,
            [
                ("personal", percent(personal, machines), row(personal, BILLION, 2)),
                ("machines", percent(machines, personal), row(machines, BILLION, 1)),
            ],
        ),
        "belgium-sims": distribution(
            "bipt-market-2024", "2024", 0,
            [
                ("machines", percent(machine_cards, other_cards), row(machine_cards, MILLION, 2)),
                ("personal", percent(other_cards, machine_cards), row(other_cards, MILLION, 2)),
            ],
        ),
        # One of a hundred units would be more than three times the share of the machines.
        "belgium-data": distribution(
            "bipt-market-2024", "2024", 2,
            [
                ("machines", percent(machine_data, other_data), row(machine_data, MILLION, 2)),
                ("personal", percent(other_data, machine_data), row(other_data, MILLION, 0)),
            ],
            units=1000,
        ),
        "page-requests": distribution(
            "cloudflare-radar-2025-year-in-review-bots", "2025", 1,
            printed(
                ("people", "cf-2025-html-human"),
                ("other-bots", "cf-2025-html-non-ai-bot"),
                ("googlebot", "cf-2025-html-googlebot"),
                ("ai-bots", "cf-2025-html-ai-bot"),
            ),
        ),
        "all-requests": distribution(
            "cloudflare-who-is-crawling-2025", "2025", 0,
            printed(("machines", "cf-2025-all-bots"), ("people", None)),
        ),
        "crawler-purpose": distribution(
            "cloudflare-crawl-to-click-2025", "2024–2025", 0,
            printed(
                ("training", "cf-2025-purpose-training"),
                ("search", "cf-2025-purpose-search"),
                ("user-action", "cf-2025-purpose-user-action"),
            ),
        ),
    }


def fact(x, unit, digits, *records, scale=1):
    """A number that only the notes use. `unit` is percent, count, gigabyte or megabyte."""
    return {"value": number(x), "unit": unit, "digits": digits, "scale": scale, "records": list(records)}


def as_printed(record, unit, digits, scale=1):
    return fact(value(record), unit, digits, record, scale=scale)


def revision(record):
    """How far the next edition cut the wider count for the same year, from the note of the record."""
    before, after = re.search(r"from ([\d.]+) to ([\d.]+) million", RECORDS[record]["notes"]).groups()
    return F(after) / F(before)


def context():
    cards, others = "belgium-m2m-sims-2024", "belgium-sims-2024"
    data, other_data = "belgium-m2m-traffic-2024", "belgium-mobile-traffic-2024"
    revised = value(cards) * revision(cards)
    devices = ["mobile-subscriptions-2026", "smartphone-subscriptions-2026", "mobile-pc-tablet-router-2026"]
    bots = ["cf-2025-html-non-ai-bot", "cf-2025-html-googlebot", "cf-2025-html-ai-bot"]
    wiki = ["wikimedia-2026h2-user", "wikimedia-2026h2-spider", "wikimedia-2026h2-automated"]
    per_card = value(data) * 1000 / value(cards) / 12
    per_other_card = value(other_data) / value(others) / 12
    return {
        "online-high-income": as_printed("people-online-2026-high-share", "percent", 0),
        "online-upper-middle-income": as_printed("people-online-2026-upper-middle-share", "percent", 0),
        "online-lower-middle-income": as_printed("people-online-2026-lower-middle-share", "percent", 0),
        "online-low-income": as_printed("people-online-2026-low-share", "percent", 0),
        "covered": as_printed("people-covered-3g-2026", "percent", 1),
        "surveyed": as_printed("people-survey-reporting", "percent", 0),
        "other-subscriptions": fact(value(devices[0]) - value(devices[1]) - value(devices[2]), "count", 0, *devices, scale=MILLION),
        "machines-germany": fact(percent("germany-sim-m2m-2025", "germany-sim-people-2025"), "percent", 0, "germany-sim-m2m-2025", "germany-sim-people-2025"),
        "machines-china": fact(percent("china-iot-2026-10", "china-phones-2026-10"), "percent", 0, "china-iot-2026-10", "china-phones-2026-10"),
        "things-iot-analytics": as_printed("iot-analytics-2026", "count", 1, BILLION),
        "things-ericsson": as_printed("iot-total-2026", "count", 1, BILLION),
        "belgium-revised": fact(revised * 100 / (revised + value(others)), "percent", 0, cards, others),
        "data-per-machine": fact(per_card, "megabyte", 0, data, cards),
        "data-per-other-card": fact(per_other_card, "gigabyte", 1, other_data, others),
        "machines-pages": fact(sum(value(b) for b in bots), "percent", 1, *bots),
        "wikimedia-people": fact(percent(*wiki), "percent", 0, *wiki),
        "training-2026": as_printed("cf-2026-purpose-training", "percent", 0),
        "user-action-fastly": as_printed("fastly-2026-05-ai-fetchers", "percent", 0),
    }


def main():
    users = {
        "distributions": distributions(),
        "figures": {
            "peopleOnline": number(value("people-online-2026")),
            "peopleOffline": number(value("people-offline-2026-report")),
        },
        "context": {
            k: {**v, "sources": sorted({RECORDS[r]["source"] for r in v["records"]})} for k, v in context().items()
        },
    }
    out = ROOT / "src/lib/data/users.json"
    out.write_text(json.dumps(users, indent="\t", ensure_ascii=False) + "\n")
    for key, d in users["distributions"].items():
        print(f"{key}: {d['kind']}, {d['observed']}, {d['source']}")
        for i, share in d["shares"]:
            print(f"  {i:12} {share:8.3f} %  {d['rows'][i]['record'] or 'the rest, our calculation'}")
    for key, v in users["context"].items():
        print(f"{key:28} {v['value']:>14} {v['unit']}")


if __name__ == "__main__":
    main()
