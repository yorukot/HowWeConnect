"""IPv6 for Part 08, Scene 05: exact sizes, how much is delegated, and measured adoption by economy.

1. Exact integers (Python int, written as decimal strings for BigInt in the browser): 2^128, the
   sizes of common prefixes, and how many complete IPv4 spaces (2^32) each prefix holds.
2. What IANA and the RIRs have handed out: IANA's IPv6 global unicast registry and the IPv6 records of
   the five RIR delegated-extended files (fetched by fetch_addresses.py). Counted in /32s and in /48s,
   exactly. This is allocation, not use.
3. Adoption, from ONE source and method: APNIC Labs, "IPv6 capable" and "IPv6 preferred" per economy,
   30-day average, as published on https://stats.labs.apnic.net/ipv6 (the page embeds the whole table),
   and the world time series from https://data1.labs.apnic.net/v6stats/v6region/XA.json (since 2013),
   plus the series of a few economies. Licence in the data files: "(C) APNIC Pty/Ltd. re-use with
   attribution permitted".

Run:    .venv/bin/python -I scripts/part-08/prepare_ipv6.py [--fetch]
        --fetch downloads the APNIC files that are missing (cached in .work/part-08/ipv6/, each in its
        own folder), one request at a time.
Writes  data/processed/part-08/addresses/ipv6-scale.json
        data/processed/part-08/addresses/ipv6-delegated.json
        data/processed/part-08/addresses/ipv6-adoption.csv
        data/processed/part-08/addresses/ipv6-adoption-history.json
"""

import argparse
import collections
import csv
import datetime as dt
import ipaddress
import json
import pathlib
import re
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-08/ipv6"
DL = ROOT / ".work/part-08/addresses/download"
OUT = ROOT / "data/processed/part-08/addresses"
PEOPLE = ROOT / "data/raw/space/people.json"
HEADERS = {"User-Agent": "internet-research/1.0"}
RIRS = ["afrinic", "apnic", "arin", "lacnic", "ripencc"]
HISTORY_ECONOMIES = ["IN", "TW", "US", "CN", "FR", "BR", "NG"]
PAGE = ("apnic-ipv6-page/ipv6.html", "https://stats.labs.apnic.net/ipv6")
# The primary window: the 30 days to 15 November 2026. The later window (16 November to 15 December) holds
# an unexplained break in the Chinese sample (capable fell from about 50 to about 4 percent between 19 November
# and 4 December 2026 while the sample stayed large, then the sample shrank to a tenth), which also moves the
# world value. See research/part-08/ipv6-adoption.md.
PAGE_PRIMARY = ("apnic-ipv6-page-2026-11-15/ipv6.html",
                "https://stats.labs.apnic.net/ipv6/?s=IPv6+Capable&d=15%2F11%2F2026&w=30&t=Auto")
WORLD = ("apnic-v6region-XA/XA.json", "https://data1.labs.apnic.net/v6stats/v6region/XA.json")


def economy_file(cc):
    return (f"apnic-v6economy-{cc}/{cc}.json", f"https://data1.labs.apnic.net/v6stats/v6economy/{cc}.json")


def fetch(target, url):
    import requests

    path = WORK / target
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    response = requests.get(url, headers=HEADERS, timeout=120)
    time.sleep(1.5)
    if response.status_code != 200:
        sys.exit(f"{url}: HTTP {response.status_code}; stop (see BRIEF network rules)")
    path.write_bytes(response.content)
    (path.parent / "fetched.json").write_text(json.dumps({
        "url": url, "retrieved": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "bytes": len(response.content)}, indent=1))
    print(f"fetched {url}")


# --------------------------------------------------------------------------------------------------
def scale():
    total = 2**128
    ipv4 = 2**32
    rows = []
    for length, label in [(128, "one address"), (96, "a /96: as many addresses as all of IPv4"),
                          (88, "a /88"), (80, "a /80"),
                          (64, "a /64: one subnet (RFC 4291: 64-bit interface identifiers)"),
                          (56, "a /56: 256 subnets of /64"), (48, "a /48: 65,536 subnets of /64"),
                          (32, "a /32: the unit in which RIR totals are counted"),
                          (12, "a /12: the size of IANA's recent blocks to RIRs (e.g. 2400::/12 to APNIC)"),
                          (3, "2000::/3: where IANA assigns global unicast today"), (0, "the whole IPv6 space")]:
        size = 2 ** (128 - length)
        rows.append({
            "prefix": f"/{length}",
            "label": label,
            "addresses": str(size),
            "power": f"2^{128 - length}",
            "ipv4Spaces": str(size // ipv4) if size >= ipv4 else None,
            "ipv4SpacesPower": f"2^{128 - length - 32}" if size >= ipv4 else None,
            "fractionOfIpv4Space": None if size >= ipv4 else f"2^-{32 - (128 - length)}",
        })
    facts = {
        "ipv4Total": str(ipv4),
        "ipv6Total": str(total),
        "ipv6TotalGrouped": f"{total:,}",
        "ipv6OverIpv4": str(total // ipv4),
        "ipv6OverIpv4Power": "2^96",
        "slash96EqualsIpv4": 2 ** (128 - 96) == ipv4,
        "slash64InIpv4Spaces": str(2**64 // ipv4),
        "slash64Addresses": str(2**64),
        "slash48Subnets64": str(2 ** (64 - 48)),
        "globalUnicastShare": "1/8 (2000::/3)",
        "globalUnicastAddresses": str(2**125),
    }
    # Self-checks of the arithmetic.
    assert facts["ipv6Total"] == "340282366920938463463374607431768211456"
    assert int(facts["ipv6OverIpv4"]) * ipv4 == total
    assert 2**64 // ipv4 == ipv4  # a /64 holds 2^32 IPv4 spaces
    return {"facts": facts, "prefixes": rows,
            "notes": ["Numbers are exact integers written as decimal strings; parse them with BigInt.",
                      "A theoretical count. Not every address can be used: a /64 is one subnet, ISPs hand out "
                      "/48 to /64 per customer, and only 2000::/3 (one eighth) is open to global unicast today."]}


def delegated():
    iana = []
    with open(DL / "iana-ipv6-unicast/ipv6-unicast-address-assignments.csv", newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            net = ipaddress.IPv6Network(row["Prefix"].strip())
            iana.append({"prefix": str(net), "designation": row["Designation"].strip(), "date": row["Date"].strip(),
                         "status": row["Status"].strip(), "slash32s": 2 ** (32 - net.prefixlen) if net.prefixlen <= 32 else 0})
    to_rirs = collections.Counter()
    for row in iana:
        if row["status"] == "ALLOCATED" and row["designation"] in ("AFRINIC", "APNIC", "ARIN", "LACNIC", "RIPE NCC"):
            to_rirs[row["designation"]] += row["slash32s"]

    per_rir = collections.defaultdict(lambda: collections.Counter())
    per_country = collections.defaultdict(lambda: collections.Counter())
    for rir in RIRS:
        with open(DL / f"{rir}-extended/delegated-{rir}-extended-latest", encoding="utf-8", errors="replace") as handle:
            for line in handle:
                parts = line.rstrip("\n").split("|")
                if len(parts) < 7 or parts[2] != "ipv6" or parts[-1] == "summary" or parts[3] == "*":
                    continue
                length, status = int(parts[4]), parts[6]
                slash64s = 2 ** (64 - length)
                per_rir[rir][status] += slash64s
                per_rir[rir][status + "Records"] += 1
                if status in ("allocated", "assigned"):
                    per_country[parts[1]]["slash64s"] += slash64s
                    per_country[parts[1]]["records"] += 1
    slash32 = 2**32  # /64s in a /32
    registries = {}
    for rir, counter in per_rir.items():
        registered = counter["allocated"] + counter["assigned"]
        registries[rir] = {"registeredSlash64s": str(registered), "registeredSlash32Equivalent": registered / slash32,
                           "records": counter["allocatedRecords"] + counter["assignedRecords"],
                           "availableSlash32Equivalent": counter["available"] / slash32,
                           "reservedSlash32Equivalent": counter["reserved"] / slash32}
    countries = {cc: {"registeredSlash32Equivalent": c["slash64s"] / slash32, "registeredSlash64s": str(c["slash64s"]),
                      "records": c["records"]} for cc, c in sorted(per_country.items())}
    world = sum(c["slash64s"] for c in per_country.values())
    return {
        "definition": "IPv6 allocated or assigned by the RIRs (delegated-extended files, 16 December 2026), "
                      "counted in /64 subnets (exact) and in /32 equivalents. Allocation, not use: a delegated "
                      "prefix says nothing about how many people reach the Internet over IPv6.",
        "ianaToRirsSlash32s": dict(to_rirs),
        "ianaToRirsShareOfAllIpv6": sum(to_rirs.values()) / 2**32,
        "registeredWorldSlash64s": str(world),
        "registeredWorldSlash32Equivalent": world / slash32,
        "registeredWorldShareOfAllIpv6": world / 2**64,
        "registries": registries,
        "countries": countries,
        "iana": iana,
    }


# --------------------------------------------------------------------------------------------------
ROW = re.compile(r'\["<a href=\\"/ipv6/([A-Z]{2})\\">[A-Z]{2}</a>","<a href=\\"/ipv6/[A-Z]{2}\\">([^<]*)</a>(.*?)",'
                 r'\{v: ([0-9.]+), f:\'[^\']*\'\}, \{v: ([0-9.]+), f: \'[^\']*\'\},(\d+)\]')


def adoption_table(page):
    html = (WORK / page[0]).read_text(encoding="utf-8", errors="replace")
    window = re.search(r"between '(\d\d/\d\d/\d{4})' and '(\d\d/\d\d/\d{4})'", html)
    start = html.index("['CC', 'Country', 'IPv6 Capable', 'IPv6 Preferred','Samples']")
    section = html[start:html.index("]);", start)]
    rows = []
    for match in ROW.finditer(section):
        cc, name, regions, capable, preferred, samples = match.groups()
        region_names = re.findall(r">([^<]+)</a>", regions)
        rows.append({"cc": cc, "name": name, "subregion": region_names[0] if region_names else "",
                     "region": region_names[1] if len(region_names) > 1 else "",
                     "capable": float(capable), "preferred": float(preferred), "samples": int(samples)})
    world = re.search(r'XA</a>","<a href=\\"/ipv6/XA\\">World</a>",\{v: ([0-9.]+), f:\'[^\']*\'\}, '
                      r'\{v: ([0-9.]+), f: \'[^\']*\'\},(\d+)\]', html)
    period = None
    if window:
        a, b = (dt.datetime.strptime(x, "%d/%m/%Y").date().isoformat() for x in window.groups())
        period = {"start": a, "end": b}
    return rows, {"capable": float(world.group(1)), "preferred": float(world.group(2)), "samples": int(world.group(3))}, period


def series(path, label):
    data = json.loads((WORK / path).read_text())
    copyright_text = data.get("copyright")
    by_date = {row["date"]: row for row in data["data"]}
    dates = sorted(by_date)
    points = []
    # The 30-day smoothed value on the 1st of January and July of every year, and the last day.
    wanted = [d for d in dates if d[5:] in ("01-01", "07-01")] + [d for d in dates if d == "2026-11-15"] + [dates[-1]]
    for date in sorted(set(wanted)):
        row = by_date[date]["30"]
        points.append({"date": date, "capable": round(row["capable_pc"], 2), "preferred": round(row["preferred_pc"], 2)})
    return {"label": label, "first": dates[0], "last": dates[-1], "copyright": copyright_text,
            "smoothing": "30-day simple smoothing as published in the file ('30')", "points": points}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    if args.fetch:
        fetch(*PAGE)
        fetch(*PAGE_PRIMARY)
        fetch(*WORLD)
        for cc in HISTORY_ECONOMIES:
            fetch(*economy_file(cc))

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "ipv6-scale.json").write_text(json.dumps(scale(), indent=1))
    dele = delegated()
    (OUT / "ipv6-delegated.json").write_text(json.dumps(dele, indent=1))

    rows, world, period = adoption_table(PAGE_PRIMARY)
    later_rows, later_world, later_period = adoption_table(PAGE)
    later = {r["cc"]: r for r in later_rows}
    people = {e["iso2"]: e for e in json.loads(PEOPLE.read_text())["economies"]}
    flagged = []
    with open(OUT / "ipv6-adoption.csv", "w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(["cc", "iso3", "name", "subregion", "region", "ipv6_capable_pct", "ipv6_preferred_pct",
                         "samples", "period_start", "period_end", "low_sample", "later_capable_pct", "later_samples",
                         "later_period_end", "change_points", "unstable", "ipv6_registered_slash32_equivalent"])
        for row in sorted(rows, key=lambda r: r["cc"]):
            iso3 = people.get(row["cc"], {}).get("code", "")
            registered = dele["countries"].get(row["cc"], {}).get("registeredSlash32Equivalent")
            nxt = later.get(row["cc"])
            change = nxt["capable"] - row["capable"] if nxt else None
            low = row["samples"] < 10000
            unstable = change is not None and abs(change) >= 10 and not low
            if unstable:
                flagged.append((row["cc"], row["capable"], nxt["capable"], row["samples"], nxt["samples"]))
            writer.writerow([row["cc"], iso3, row["name"], row["subregion"], row["region"], f"{row['capable']:.2f}",
                             f"{row['preferred']:.2f}", row["samples"], period["start"], period["end"],
                             int(low), f"{nxt['capable']:.2f}" if nxt else "", nxt["samples"] if nxt else "",
                             later_period["end"], f"{change:.2f}" if change is not None else "", int(unstable),
                             f"{registered:.6f}" if registered is not None else ""])

    history = {"source": "apnic-labs-ipv6-series",
               "world": series(WORLD[0], "World (XA)"),
               "economies": {cc: series(economy_file(cc)[0], cc) for cc in HISTORY_ECONOMIES
                             if (WORK / economy_file(cc)[0]).exists()},
               "worldTableValue": {"period": period, **world},
               "worldTableValueLater": {"period": later_period, **later_world},
               "notes": ["Points are the file's 30-day smoothed values on 1 January and 1 July, on 15 November 2026 "
                         "(end of the primary window) and on the last day.",
                         "China (CN): between 19 November and 4 December 2026 the measured share fell to about 4 "
                         "percent while the daily sample stayed above 1 million; from 5 December the sample fell to "
                         "about 100,000 a day at about 54 percent. The points after 15 November 2026 are not "
                         "comparable with the earlier ones."],
               "unstableBetweenWindows": [{"cc": f[0], "capable": f[1], "laterCapable": f[2], "samples": f[3],
                                           "laterSamples": f[4]} for f in flagged]}
    (OUT / "ipv6-adoption-history.json").write_text(json.dumps(history, indent=1))

    small = [r for r in rows if r["samples"] < 10000]
    print(f"economies {len(rows)} (samples < 10000: {len(small)}); world {world}; period {period}")
    print(f"later window {later_period}: world {later_world}; changed by 10 points or more: {flagged}")
    print(f"IPv6 registered: {dele['registeredWorldSlash32Equivalent']:.0f} /32 equivalents, "
          f"{dele['registeredWorldShareOfAllIpv6'] * 100:.4f}% of all IPv6; IANA to RIRs {dele['ianaToRirsSlash32s']}")


if __name__ == "__main__":
    main()
