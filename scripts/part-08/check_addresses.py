"""Checks the shipped address tables of Part 08 a second time, from the files alone.

Reads only data/processed/part-08/addresses/ and data/raw/part-08/addresses/ (no download, no other
script). Exits with an error on the first failed check.

  - ipv4-ranges.csv covers 0 .. 2^32-1 exactly once, in order;
  - known addresses fall into the right category (private, loopback, multicast, broadcast, ...);
  - every special-purpose prefix of the raw IANA registry is labelled as special in the ranges;
  - category totals and country totals agree with ipv4-summary.json and ipv4-countries.csv;
  - every /16 cell of ipv4-grid16.json agrees with the ranges on its main category;
  - the Hilbert test vectors agree with an independent recursive implementation;
  - the IPv6 numbers are exact.

Run:    .venv/bin/python -I scripts/part-08/check_addresses.py
"""

import collections
import csv
import ipaddress
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
P = ROOT / "data/processed/part-08/addresses"
RAW = ROOT / "data/raw/part-08/addresses"
TOTAL = 2**32


def fail(message):
    sys.exit(f"FAILED: {message}")


def hilbert_recursive(n, d):
    """Hilbert d -> (x, y) by explicit recursion over quadrants (another form than prepare_ipv4.py)."""
    if n == 1:
        return 0, 0
    half = n // 2
    quadrant, rest = divmod(d, half * half)
    x, y = hilbert_recursive(half, rest)
    if quadrant == 0:
        return y, x
    if quadrant == 1:
        return x, y + half
    if quadrant == 2:
        return x + half, y + half
    return 2 * half - 1 - y, half - 1 - x


def main():
    rows = []
    with open(ROOT / ".work/part-08/addresses/processed/ipv4-ranges.csv", newline="") as handle:
        for row in csv.DictReader(handle):
            rows.append((int(row["start"]), int(row["size"]), row["category"], row["registry"], row["country"],
                         row["status"], row["date"]))
    position = 0
    for start, size, *_ in rows:
        if start != position or size <= 0:
            fail(f"gap or overlap at {ipaddress.IPv4Address(position)}")
        position += size
    if position != TOTAL:
        fail(f"ranges end at {position}")
    print(f"ok  {len(rows):,} ranges cover 2^32 = {TOTAL:,} exactly once")

    starts = [r[0] for r in rows]

    def at(address):
        import bisect
        value = int(ipaddress.IPv4Address(address))
        return rows[bisect.bisect_right(starts, value) - 1]

    expected = {"10.1.2.3": "private", "172.31.255.255": "private", "192.168.1.1": "private",
                "127.0.0.1": "loopback", "169.254.10.10": "link-local", "100.64.0.1": "shared",
                "0.0.0.0": "this-network", "224.0.0.1": "multicast", "239.255.255.250": "multicast",
                "240.0.0.1": "future-use", "255.255.255.255": "broadcast", "192.0.2.1": "documentation",
                "198.51.100.1": "documentation", "203.0.113.1": "documentation", "198.18.0.1": "benchmarking",
                "192.0.0.9": "ietf-protocol", "8.8.8.8": "registered", "17.1.2.3": "registered"}
    for address, category in expected.items():
        got = at(address)[2]
        if got != category:
            fail(f"{address} is {got}, expected {category}")
    if at("17.1.2.3")[3:5] != ("arin", "US"):
        fail("17.0.0.0/8 should be ARIN, US")
    print(f"ok  {len(expected)} known addresses in the right category")

    with open(RAW / "iana-ipv4-special-registry-1.csv", newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            for block in row["Address Block"].split(","):
                block = block.split("[")[0].strip()
                net = ipaddress.IPv4Network(block)
                for probe in (net.network_address, net.broadcast_address):
                    if at(str(probe))[2] in ("registered", "rir-available", "rir-reserved", "iana-available"):
                        fail(f"{block} at {probe} is not labelled special")
    print("ok  every IANA special-purpose prefix is special in the ranges")

    summary = json.loads((P / "ipv4-summary.json").read_text())
    totals = collections.Counter()
    by_country = collections.Counter()
    for start, size, category, registry, country, status, date in rows:
        totals[category] += size
        if category == "registered":
            by_country[country] += size
    for category, item in summary["categories"].items():
        if totals[category] != item["addresses"]:
            fail(f"category {category}: {totals[category]} against {item['addresses']}")
    with open(P / "ipv4-countries.csv", newline="") as handle:
        table = {row["country"]: int(row["registered"]) for row in csv.DictReader(handle)}
    if table != dict(by_country):
        fail("country totals differ from the ranges")
    if sum(table.values()) != summary["registered"]:
        fail("country totals do not add up to the registered total")
    print(f"ok  category and country totals agree ({len(table)} economies, {summary['registered']:,} registered)")

    grid = json.loads((P / "ipv4-grid16.json").read_text())
    cells = collections.defaultdict(collections.Counter)
    for start, size, category, *_ in rows:
        position, end = start, start + size
        while position < end:
            cell = position >> 16
            stop = min(end, (cell + 1) << 16)
            cells[cell][category] += stop - position
            position = stop
    names = grid["dictionaries"]["category"]
    for cell in range(1 << 16):
        top = max(cells[cell].values())
        if cells[cell][names[grid["category"][cell]]] != top:
            fail(f"grid cell {cell} main category")
    print("ok  65,536 grid cells agree with the ranges")

    vectors = json.loads((P / "hilbert-test-vectors.json").read_text())
    for point in vectors["points"]:
        if hilbert_recursive(65536, point["index"]) != (point["x"], point["y"]):
            fail(f"Hilbert vector {point['address']}")
    for k in range(256):
        hx, hy = hilbert_recursive(65536, k << 24)
        if (hx >> 12, hy >> 12) != hilbert_recursive(16, k):
            fail(f"/8 {k} not on the order-4 curve")
    print(f"ok  {len(vectors['points'])} Hilbert vectors agree with a recursive implementation")

    scale = json.loads((P / "ipv6-scale.json").read_text())["facts"]
    checks = {"ipv6Total": 2**128, "ipv6OverIpv4": 2**96, "slash64Addresses": 2**64, "slash64InIpv4Spaces": 2**32,
              "globalUnicastAddresses": 2**125, "ipv4Total": 2**32}
    for key, value in checks.items():
        if int(scale[key]) != value:
            fail(f"ipv6 {key}")
    if scale["ipv6TotalGrouped"] != "340,282,366,920,938,463,463,374,607,431,768,211,456":
        fail("grouped 2^128")
    print("ok  IPv6 numbers exact")


if __name__ == "__main__":
    main()
