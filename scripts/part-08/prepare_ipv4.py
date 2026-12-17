"""The whole IPv4 address space as one table of ranges, for the Hilbert map of Part 08, Scene 05.

Reads the files that fetch_addresses.py stored in .work/part-08/addresses/download/:
  - IANA IPv4 address space registry (/8 table)
  - IANA IPv4 special-purpose address registry
  - the five RIR "delegated-<rir>-extended-latest" files
  - the NRO combined file "nro-delegated-stats" and NRO "delegated-iana" (to settle the few ranges that
    two RIRs report at the same time, to find the IANA-held recovered /24s, and as a second count)
the population of 2026 from data/processed/part-08/population/country-year.csv (UN WPP 2024, source id
un-wpp-2024-countries, prepared by the population work of Part 08), and the World Bank names and ISO codes
in data/raw/space/people.json.

Every address gets exactly one row:
  1. special-purpose (IANA special-purpose registry; the most specific entry wins where they nest),
  2. else multicast or future use (IANA /8 table, 224/4 and 240/4),
  3. else the RIR record (allocated, assigned, available, reserved),
  4. else IANA-held (recovered, not yet redistributed).
Ranges with equal attributes next to each other are merged. The script stops with an error unless the
rows cover 0 .. 2^32-1 exactly once.

Writes (data/processed/part-08/addresses/):
  ipv4-ranges.csv            start,size,category,registry,country,status,date (one row per merged range)
  ipv4-slash8.json           the 256 /8s with IANA designation, date and status, and what the RIRs now
                             report inside each
  ipv4-special.json          special-purpose ranges, with RFCs, flags, nesting and overlaps with RIR data
  ipv4-summary.json          totals, the coverage check, the NRO comparison, sizes of the files
  ipv4-countries.csv         registered IPv4 by country of registration, with population and per person
  ipv4-grid16.json           one cell per /16 (256 x 256), for the distant view
  hilbert-test-vectors.json  address -> (x, y) on the 65,536 x 65,536 curve, for tests of the site
and, not shipped, .work/part-08/addresses/holders-by-opaque-id.json (for check_holders.py) and
.work/part-08/addresses/ipv4-ranges-compact.csv (the ranges without dates, merged further).

Run:    .venv/bin/python -I scripts/part-08/prepare_ipv4.py
No network access.
"""

import collections
import csv
import gzip
import io
import ipaddress
import json
import pathlib
import random
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
DL = ROOT / ".work/part-08/addresses/download"
OUT = ROOT / "data/processed/part-08/addresses"
WORK = ROOT / ".work/part-08/addresses"
PEOPLE = ROOT / "data/raw/space/people.json"
WPP = ROOT / "data/processed/part-08/population/country-year.csv"
TOTAL = 2**32
RIRS = ["afrinic", "apnic", "arin", "lacnic", "ripencc"]

# Categories. "group" is the coarse class that Scene 05 reveals step by step (SPEC 12.3).
CATEGORIES = {
    "registered": ("unicast", "Allocated or assigned by a Regional Internet Registry"),
    "rir-available": ("unicast", "Held by a Regional Internet Registry, free to be delegated"),
    "rir-reserved": ("unicast", "Held by a Regional Internet Registry, reserved (returned, quarantined or kept for a policy)"),
    "iana-available": ("unicast", "Held by IANA, recovered and not yet passed to a registry"),
    "this-network": ("other-reserved", "\"This network\" (0.0.0.0/8)"),
    "private": ("private", "Private use, RFC 1918"),
    "shared": ("other-reserved", "Shared address space for carrier-grade NAT, RFC 6598"),
    "loopback": ("loopback", "Loopback"),
    "link-local": ("link-local", "Link local"),
    "ietf-protocol": ("other-reserved", "IETF protocol assignments (192.0.0.0/24)"),
    "documentation": ("documentation", "Documentation (TEST-NET-1, -2, -3)"),
    "benchmarking": ("documentation", "Benchmarking tests, RFC 2544"),
    "special-service": ("other-reserved", "Special-purpose global services (AS112, AMT, former 6to4 relay)"),
    "multicast": ("multicast", "Multicast, RFC 5771"),
    "future-use": ("other-reserved", "Reserved for future use (former class E)"),
    "broadcast": ("other-reserved", "Limited broadcast, 255.255.255.255"),
}

SPECIAL_CATEGORY = {
    '"This network"': "this-network",
    '"This host on this network"': "this-network",
    "Private-Use": "private",
    "Shared Address Space": "shared",
    "Loopback": "loopback",
    "Link Local": "link-local",
    "IETF Protocol Assignments": "ietf-protocol",
    "IPv4 Service Continuity Prefix": "ietf-protocol",
    "IPv4 dummy address": "ietf-protocol",
    "Port Control Protocol Anycast": "ietf-protocol",
    "Traversal Using Relays around NAT Anycast": "ietf-protocol",
    "NAT64/DNS64 Discovery": "ietf-protocol",
    "Documentation (TEST-NET-1)": "documentation",
    "Documentation (TEST-NET-2)": "documentation",
    "Documentation (TEST-NET-3)": "documentation",
    "Benchmarking": "benchmarking",
    "AS112-v4": "special-service",
    "Direct Delegation AS112 Service": "special-service",
    "AMT": "special-service",
    "Deprecated (6to4 Relay Anycast)": "special-service",
    "6a44-relay anycast address": "special-service",
    "Reserved": "future-use",
    "Limited Broadcast": "broadcast",
}

# Names for codes that the World Bank file does not have (ISO 3166-1 short names, or the RIR meaning).
EXTRA_NAMES = {
    "TW": "Taiwan", "EU": "European Union (RIPE NCC code, no single country)", "AP": "Asia-Pacific (APNIC code, no single economy)",
    "JE": "Jersey", "GG": "Guernsey", "AX": "Aland Islands", "RE": "Reunion", "GP": "Guadeloupe",
    "MQ": "Martinique", "GF": "French Guiana", "YT": "Mayotte", "PM": "Saint Pierre and Miquelon",
    "BL": "Saint Barthelemy", "WF": "Wallis and Futuna", "NF": "Norfolk Island", "CK": "Cook Islands",
    "NU": "Niue", "TK": "Tokelau", "AI": "Anguilla", "MS": "Montserrat", "FK": "Falkland Islands",
    "SH": "Saint Helena", "IO": "British Indian Ocean Territory", "BQ": "Bonaire, Sint Eustatius and Saba",
    "VA": "Vatican", "EH": "Western Sahara", "CX": "Christmas Island", "CC": "Cocos (Keeling) Islands",
    "NR": "Nauru", "TV": "Tuvalu", "AQ": "Antarctica", "GS": "South Georgia and the South Sandwich Islands",
    "UM": "United States Minor Outlying Islands", "BV": "Bouvet Island", "HM": "Heard Island and McDonald Islands",
    "TF": "French Southern Territories", "PN": "Pitcairn", "SJ": "Svalbard and Jan Mayen", "KP": "North Korea",
    "ER": "Eritrea", "CI": "Cote d'Ivoire",
}


def ip(text):
    return int(ipaddress.IPv4Address(text))


def dotted(number):
    return str(ipaddress.IPv4Address(number))


# --------------------------------------------------------------------------------------------------
# Hilbert curve of order 16 (65,536 x 65,536). The classic iterative mapping (Hilbert 1891; the form of
# Warren, "Hacker's Delight", and of the Wikipedia article "Hilbert curve"): position 0 at (0, 0), the
# last position at (65535, 0). x grows to the right, y downwards when drawn with y as the row.
def rotate(side, x, y, rx, ry):
    if ry == 0:
        if rx == 1:
            x, y = side - 1 - x, side - 1 - y
        x, y = y, x
    return x, y


def d2xy(order_side, d):
    x = y = 0
    side = 1
    t = d
    while side < order_side:
        rx = 1 & (t >> 1)
        ry = 1 & (t ^ rx)
        x, y = rotate(side, x, y, rx, ry)
        x += side * rx
        y += side * ry
        t >>= 2
        side <<= 1
    return x, y


def xy2d(order_side, x, y):
    d = 0
    side = order_side >> 1
    while side > 0:
        rx = 1 if (x & side) else 0
        ry = 1 if (y & side) else 0
        d += side * side * ((3 * rx) ^ ry)
        x, y = rotate(order_side, x, y, rx, ry)
        side >>= 1
    return d


def prefix_rect(start, length):
    """Bounding rectangle (x, y, width, height) of an aligned prefix on the 65,536 curve."""
    size = 1 << (32 - length)
    if length % 2 == 0:
        side = 1 << ((32 - length) // 2)
        x, y = d2xy(65536, start)
        return (x - x % side, y - y % side, side, side)
    half = size // 2
    a = prefix_rect(start, length + 1)
    b = prefix_rect(start + half, length + 1)
    x0, y0 = min(a[0], b[0]), min(a[1], b[1])
    x1, y1 = max(a[0] + a[2], b[0] + b[2]), max(a[1] + a[3], b[1] + b[3])
    return (x0, y0, x1 - x0, y1 - y0)


def check_hilbert():
    """The properties the site relies on. Raises if one fails."""
    rng = random.Random(8)
    # 1. The /8s lie on the order-4 curve, each in a 4096 x 4096 square.
    for k in range(256):
        cx, cy = d2xy(16, k)
        for offset in (0, (1 << 24) - 1, rng.randrange(1 << 24), rng.randrange(1 << 24)):
            x, y = d2xy(65536, (k << 24) + offset)
            assert (x >> 12, y >> 12) == (cx, cy), (k, offset)
    # 1b. Likewise every /16 is a 256 x 256 square at d2xy(256, i) times 256.
    for i in list(range(0, 1 << 16, 97)) + [(1 << 16) - 1]:
        x, y = d2xy(65536, (i << 16) + rng.randrange(1 << 16))
        assert (x >> 8, y >> 8) == d2xy(256, i), i
    # 2. Inverse mapping.
    for _ in range(20000):
        d = rng.randrange(TOTAL)
        x, y = d2xy(65536, d)
        assert 0 <= x < 65536 and 0 <= y < 65536
        assert xy2d(65536, x, y) == d
    # 3. Consecutive addresses are neighbours.
    for _ in range(20000):
        d = rng.randrange(TOTAL - 1)
        (x0, y0), (x1, y1) = d2xy(65536, d), d2xy(65536, d + 1)
        assert abs(x0 - x1) + abs(y0 - y1) == 1
    # 4. Every aligned prefix of even length fills a square; odd length a 2:1 rectangle.
    for length in range(0, 33):
        for _ in range(30):
            start = rng.randrange(TOTAL) >> (32 - length) << (32 - length) if length else 0
            x, y, w, h = prefix_rect(start, length)
            assert w * h == 1 << (32 - length), (length, w, h)
            for probe in (start, start + (1 << (32 - length)) - 1, start + rng.randrange(1 << (32 - length))):
                px, py = d2xy(65536, probe)
                assert x <= px < x + w and y <= py < y + h
    # 5. Corner cases.
    assert d2xy(65536, 0) == (0, 0)
    assert d2xy(65536, TOTAL - 1) == (65535, 0)
    return True


def test_vectors():
    names = ["0.0.0.0", "0.0.0.1", "0.255.255.255", "1.0.0.0", "1.1.1.1", "8.8.8.8", "10.0.0.1", "17.0.0.0",
             "17.255.255.255", "100.64.0.0", "127.0.0.1", "169.254.1.1", "172.16.0.0", "192.0.2.1",
             "192.168.1.1", "198.51.100.7", "203.0.113.200", "224.0.0.1", "240.0.0.0", "255.255.255.255"]
    rng = random.Random(32)
    names += [dotted(rng.randrange(TOTAL)) for _ in range(20)]
    vectors = []
    for name in names:
        x, y = d2xy(65536, ip(name))
        vectors.append({"address": name, "index": ip(name), "x": x, "y": y})
    rects = []
    for cidr in ["0.0.0.0/0", "0.0.0.0/1", "128.0.0.0/1", "0.0.0.0/2", "17.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12",
                 "192.168.0.0/16", "100.64.0.0/10", "224.0.0.0/4", "240.0.0.0/4", "44.192.0.0/10", "203.0.113.0/24",
                 "8.8.8.0/24", "255.255.255.255/32"]:
        net = ipaddress.IPv4Network(cidr)
        x, y, w, h = prefix_rect(int(net.network_address), net.prefixlen)
        rects.append({"prefix": cidr, "x": x, "y": y, "width": w, "height": h})
    return {
        "curve": "Hilbert curve of order 16 on a 65,536 x 65,536 grid, iterative form (Warren, Hacker's Delight; "
                 "Wikipedia 'Hilbert curve', functions d2xy/xy2d/rot). Index = 32-bit address as an unsigned integer. "
                 "Index 0 is at (0, 0); index 2^32-1 at (65535, 0).",
        "properties": [
            "Each /8 is a 4,096 x 4,096 square; the /8 number k sits at d2xy(16, k) times 4,096.",
            "Each /16 is a 256 x 256 square; the /16 number i sits at d2xy(256, i) times 256.",
            "A prefix of even length p is a square of side 2^((32-p)/2); of odd length a rectangle of 2:1.",
            "Neighbouring addresses are neighbouring cells.",
        ],
        "points": vectors,
        "prefixes": rects,
    }


# --------------------------------------------------------------------------------------------------
def read_iana_slash8():
    rows = []
    with open(DL / "iana-ipv4-address-space/ipv4-address-space.csv", newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            number = int(row["Prefix"].split("/")[0])
            rows.append({
                "slash8": number,
                "prefix": f"{number}.0.0.0/8",
                "designation": row["Designation"].strip(),
                "date": row["Date"].strip(),
                "status": row["Status [1]"].strip(),
                "whois": row["WHOIS"].strip() or None,
                "note": row["Note"].strip() or None,
            })
    assert [r["slash8"] for r in rows] == list(range(256))
    return rows


def read_special():
    entries = []
    with open(DL / "iana-ipv4-special/iana-ipv4-special-registry-1.csv", newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            blocks = re.sub(r"\[\d+\]", "", row["Address Block"]).split(",")
            for block in blocks:
                net = ipaddress.IPv4Network(block.strip())
                name = row["Name"].strip()
                entries.append({
                    "prefix": str(net),
                    "start": int(net.network_address),
                    "size": net.num_addresses,
                    "name": name,
                    "category": SPECIAL_CATEGORY[name],
                    "rfc": row["RFC"].strip(),
                    "allocated": row["Allocation Date"].strip(),
                    "terminated": None if row["Termination Date"].strip() in ("", "N/A") else row["Termination Date"].strip(),
                    "source": row["Source"].strip() or None,
                    "destination": row["Destination"].strip() or None,
                    "forwardable": row["Forwardable"].strip() or None,
                    "globallyReachable": row["Globally Reachable"].strip() or None,
                    "reservedByProtocol": row["Reserved-by-Protocol"].strip() or None,
                })
    # Nesting: the parent is the smallest other entry that contains it.
    for entry in entries:
        parents = [o for o in entries if o is not entry and o["start"] <= entry["start"]
                   and entry["start"] + entry["size"] <= o["start"] + o["size"] and o["size"] > entry["size"]]
        entry["parent"] = min(parents, key=lambda o: o["size"])["prefix"] if parents else None
    return entries


def read_rir():
    records, headers = [], {}
    for rir in RIRS:
        path = DL / f"{rir}-extended/delegated-{rir}-extended-latest"
        with open(path, encoding="utf-8", errors="replace") as handle:
            for line in handle:
                if line.startswith("#") or not line.strip():
                    continue
                parts = line.rstrip("\n").split("|")
                if parts[0][:1].isdigit():  # version line: version|registry|serial|records|startdate|enddate|UTCoffset
                    headers[rir] = {"version": parts[0], "serial": parts[2], "records": int(parts[3]),
                                    "endDate": parts[5]}
                    continue
                if len(parts) < 7 or parts[2] != "ipv4" or parts[-1] == "summary":
                    continue
                start, size = ip(parts[3]), int(parts[4])
                records.append({
                    "registry": parts[0], "country": parts[1], "start": start, "size": size,
                    "date": parts[5], "status": parts[6], "opaque": parts[7] if len(parts) > 7 else "",
                })
    return records, headers


def read_nro():
    rows = []
    with open(DL / "nro-delegated/nro-delegated-stats", encoding="utf-8", errors="replace") as handle:
        header = None
        for line in handle:
            parts = line.rstrip("\n").split("|")
            if header is None and parts[0][:1].isdigit():
                header = {"version": parts[0], "serial": parts[2], "endDate": parts[5]}
                continue
            if len(parts) < 7 or parts[2] != "ipv4" or parts[3] == "*":
                continue
            rows.append((ip(parts[3]), int(parts[4]), parts[0], parts[1], parts[5], parts[6]))
    rows.sort()
    return rows, header


def lookup(sorted_rows, address):
    """Row of the sorted, non-overlapping NRO table that holds the address."""
    lo, hi = 0, len(sorted_rows)
    while lo < hi:
        mid = (lo + hi) // 2
        if sorted_rows[mid][0] <= address:
            lo = mid + 1
        else:
            hi = mid
    row = sorted_rows[lo - 1] if lo else None
    return row if row and row[0] <= address < row[0] + row[1] else None


def build():
    slash8 = read_iana_slash8()
    special = read_special()
    rir, rir_headers = read_rir()
    nro, nro_header = read_nro()

    # ---- elementary intervals --------------------------------------------------------------------
    cuts = {0, TOTAL}
    for row in slash8:
        cuts.add(row["slash8"] << 24)
    for entry in special:
        cuts.update((entry["start"], entry["start"] + entry["size"]))
    for rec in rir:
        cuts.update((rec["start"], rec["start"] + rec["size"]))
    cuts = sorted(cuts)

    # Sweep with active sets.
    events = collections.defaultdict(lambda: ([], []))
    for i, entry in enumerate(special):
        events[entry["start"]][0].append(("s", i))
        events[entry["start"] + entry["size"]][1].append(("s", i))
    for i, rec in enumerate(rir):
        events[rec["start"]][0].append(("r", i))
        events[rec["start"] + rec["size"]][1].append(("r", i))

    active_special, active_rir = set(), set()
    pieces = []
    overlaps_rir = []
    overlaps_special_rir = []
    for a, b in zip(cuts, cuts[1:]):
        opened, closed = events.get(a, ([], []))
        for kind, i in closed:
            (active_special if kind == "s" else active_rir).discard(i)
        for kind, i in opened:
            (active_special if kind == "s" else active_rir).add(i)
        top8 = slash8[a >> 24]
        chosen_rir = None
        if len(active_rir) > 1:
            candidates = [rir[i] for i in active_rir]
            nro_row = lookup(nro, a)
            pick = [c for c in candidates if nro_row and c["registry"] == nro_row[2]]
            chosen_rir = pick[0] if pick else sorted(candidates, key=lambda c: c["registry"])[0]
            overlaps_rir.append({
                "start": dotted(a), "size": b - a,
                "records": [{k: c[k] for k in ("registry", "country", "date", "status")} for c in candidates],
                "kept": chosen_rir["registry"], "rule": "registry named by the NRO combined file" if pick else "first by name",
            })
        elif active_rir:
            chosen_rir = rir[next(iter(active_rir))]

        if active_special:
            entry = min((special[i] for i in active_special), key=lambda e: e["size"])
            if chosen_rir:
                overlaps_special_rir.append({"start": dotted(a), "size": b - a, "special": entry["prefix"],
                                             "registry": chosen_rir["registry"], "country": chosen_rir["country"],
                                             "status": chosen_rir["status"], "date": chosen_rir["date"]})
            pieces.append([a, b - a, entry["category"], "iana", "", "reserved", entry["allocated"].replace("-", "") + "01"])
        elif top8["designation"] in ("Multicast", "Future use"):
            category = "multicast" if top8["designation"] == "Multicast" else "future-use"
            if chosen_rir:
                overlaps_special_rir.append({"start": dotted(a), "size": b - a, "special": category,
                                             "registry": chosen_rir["registry"]})
            pieces.append([a, b - a, category, "iana", "", "reserved", top8["date"].replace("-", "") + "01"])
        elif chosen_rir:
            status = chosen_rir["status"]
            category = {"allocated": "registered", "assigned": "registered", "available": "rir-available",
                        "reserved": "rir-reserved"}[status]
            country = chosen_rir["country"] if category == "registered" else ""
            pieces.append([a, b - a, category, chosen_rir["registry"], country, status, chosen_rir["date"]])
        else:
            nro_row = lookup(nro, a)
            if nro_row and nro_row[2] == "iana" and nro_row[5] == "available":
                pieces.append([a, b - a, "iana-available", "iana", "", "available", nro_row[4]])
            else:
                pieces.append([a, b - a, "unaccounted", "", "", "", ""])

    # ---- merge -----------------------------------------------------------------------------------
    def merge(rows, key):
        out = []
        for row in rows:
            if out and key(out[-1]) == key(row) and out[-1][0] + out[-1][1] == row[0]:
                out[-1][1] += row[1]
            else:
                out.append(list(row))
        return out

    full = merge(pieces, lambda r: tuple(r[2:]))
    compact = merge([r[:6] for r in full], lambda r: tuple(r[2:6]))

    # ---- coverage check --------------------------------------------------------------------------
    def coverage(rows):
        position = 0
        for row in rows:
            if row[0] != position:
                return False, f"gap or overlap at {dotted(position)}"
            if row[1] <= 0:
                return False, f"empty row at {dotted(row[0])}"
            position += row[1]
        return position == TOTAL, f"ends at {position}"

    ok_full, why_full = coverage(full)
    ok_compact, why_compact = coverage(compact)
    unaccounted = sum(r[1] for r in full if r[2] == "unaccounted")
    check = {
        "rowsFull": len(full),
        "rowsCompact": len(compact),
        "sumFull": sum(r[1] for r in full),
        "sumCompact": sum(r[1] for r in compact),
        "expected": TOTAL,
        "contiguousNoOverlapFull": ok_full,
        "contiguousNoOverlapCompact": ok_compact,
        "detail": [why_full, why_compact],
        "unaccountedAddresses": unaccounted,
        "rirRecordsOverlappingEachOther": overlaps_rir,
        "specialRangesAlsoInRirFiles": overlaps_special_rir,
    }
    if not (ok_full and ok_compact and check["sumFull"] == TOTAL and unaccounted == 0):
        print(json.dumps(check, indent=1)[:3000], file=sys.stderr)
        sys.exit("coverage check failed")

    return slash8, special, rir, rir_headers, nro, nro_header, full, compact, check


def summarise(slash8, special, rir, rir_headers, nro, nro_header, full, compact, check):
    by_category = collections.Counter()
    by_registry_status = collections.defaultdict(collections.Counter)
    by_country = collections.defaultdict(lambda: collections.Counter())
    by_group = collections.Counter()
    for start, size, category, registry, country, status, date in full:
        by_category[category] += size
        by_group[CATEGORIES[category][0]] += size
        by_registry_status[registry][status] += size
        if category == "registered":
            by_country[country][status] += size
            by_country[country]["registered"] += size
            by_country[country]["registry:" + registry] += size

    # NRO comparison (its status "assigned" means allocated or assigned).
    nro_counter = collections.defaultdict(collections.Counter)
    for start, size, registry, country, date, status in nro:
        nro_counter[registry][status] += size
    comparison = {}
    for registry in RIRS:
        ours = by_registry_status[registry]
        comparison[registry] = {
            "thisTableRegistered": ours["allocated"] + ours["assigned"],
            "nroAssigned": nro_counter[registry]["assigned"],
            "difference": ours["allocated"] + ours["assigned"] - nro_counter[registry]["assigned"],
        }

    # Per /8: what the RIR records now say inside it.
    per8 = collections.defaultdict(lambda: collections.Counter())
    for start, size, category, registry, country, status, date in full:
        position = start
        end = start + size
        while position < end:
            k = position >> 24
            stop = min(end, (k + 1) << 24)
            per8[k][category if category != "registered" else "registered:" + registry] += stop - position
            position = stop
    for row in slash8:
        counter = per8[row["slash8"]]
        row["now"] = dict(sorted(counter.items(), key=lambda kv: -kv[1]))

    return by_category, by_group, by_registry_status, by_country, comparison


# ISO 3166 alpha-3 for two-letter codes that the World Bank list lacks (or spells differently).
EXTRA_ISO3 = {
    "TW": "TWN", "RE": "REU", "GP": "GLP", "MQ": "MTQ", "GF": "GUF", "YT": "MYT", "JE": "JEY", "GG": "GGY",
    "AX": "ALA", "PM": "SPM", "BL": "BLM", "WF": "WLF", "NF": "NFK", "CK": "COK", "NU": "NIU", "TK": "TKL",
    "AI": "AIA", "MS": "MSR", "FK": "FLK", "SH": "SHN", "IO": "IOT", "BQ": "BES", "VA": "VAT", "EH": "ESH",
    "AQ": "ATA", "CX": "CXR", "CC": "CCK", "NR": "NRU", "TV": "TUV", "KP": "PRK", "ER": "ERI", "CI": "CIV",
}


def population():
    """iso2 -> (name, population, iso3, source id).

    Population of 2026 from the table of Part 08 (data/processed/part-08/population/country-year.csv,
    UN World Population Prospects 2024, source id un-wpp-2024-countries), so that every per-person
    value of Part 08 shares one denominator. Names from the World Bank list in data/raw/space/people.json.
    """
    economies = json.loads(PEOPLE.read_text())["economies"]
    iso3_of = {e["iso2"]: e["code"] for e in economies}
    names = {e["iso2"]: e["name"] for e in economies}
    iso3_of.update(EXTRA_ISO3)
    iso3_of["XK"] = "XKX"
    wpp = {}
    if WPP.exists():
        with open(WPP, newline="", encoding="utf-8") as handle:
            for row in csv.DictReader(handle):
                if row["year"] == "2026":
                    wpp[row["iso3"]] = (int(row["population"]), row["source"])
    table = {}
    for iso2, iso3 in iso3_of.items():
        pop, source = wpp.get(iso3, (None, None))
        table[iso2] = (names.get(iso2) or EXTRA_NAMES.get(iso2), pop, iso3, source)
    return table


def holders(rir, full):
    """Sum of IPv4 per (registry, opaque id): the holder records of the RIR files."""
    totals = collections.defaultdict(lambda: {"addresses": 0, "records": 0, "countries": collections.Counter(),
                                              "largest": None})
    for rec in rir:
        if rec["status"] not in ("allocated", "assigned") or not rec["opaque"]:
            continue
        key = (rec["registry"], rec["opaque"])
        item = totals[key]
        item["addresses"] += rec["size"]
        item["records"] += 1
        item["countries"][rec["country"]] += rec["size"]
        if item["largest"] is None or rec["size"] > item["largest"][1]:
            item["largest"] = (dotted(rec["start"]), rec["size"], rec["date"])
    ranked = sorted(totals.items(), key=lambda kv: -kv[1]["addresses"])
    out = []
    for (registry, opaque), item in ranked[:80]:
        out.append({"registry": registry, "opaque": opaque, "addresses": item["addresses"], "records": item["records"],
                    "countries": dict(item["countries"]), "largestRecord": item["largest"]})
    return out


def grid16(full):
    """One cell per /16 (65,536 cells = the 256 x 256 grid of the distant view): the attributes that cover
    most of the cell's 65,536 addresses, and the share of the cell that is registered."""
    cells = 1 << 16
    cover = [collections.Counter() for _ in range(cells)]
    for start, size, category, registry, country, status, date in full:
        position, end = start, start + size
        while position < end:
            cell = position >> 16
            stop = min(end, (cell + 1) << 16)
            year = int(date[:4]) if category == "registered" and date[:4].isdigit() else 0
            cover[cell][(category, registry, country, year)] += stop - position
            position = stop
    categories, registries, countries = [], [], []
    index = {"category": {}, "registry": {}, "country": {}}

    def code(kind, value, table):
        if value not in index[kind]:
            index[kind][value] = len(table)
            table.append(value)
        return index[kind][value]

    out = {"category": [], "registry": [], "country": [], "year": [], "registeredPer256": []}
    for counter in cover:
        assert sum(counter.values()) == 65536
        by_category, by_registry, by_country, by_year = (collections.Counter() for _ in range(4))
        registered = 0
        for (category, registry, country, year), n in counter.items():
            by_category[category] += n
            by_registry[registry] += n
            if category == "registered":
                registered += n
                by_country[country] += n
                by_year[year] += n
        out["category"].append(code("category", by_category.most_common(1)[0][0], categories))
        out["registry"].append(code("registry", by_registry.most_common(1)[0][0], registries))
        out["country"].append(code("country", by_country.most_common(1)[0][0] if by_country else "", countries))
        out["year"].append(by_year.most_common(1)[0][0] if by_year else 0)
        out["registeredPer256"].append(round(registered * 256 / 65536))
    return {
        "description": "One cell per /16, in address order (cell i = addresses i*65536 .. i*65536+65535). Each "
                       "attribute is the one that covers the most addresses of the cell (ties: first seen). "
                       "Place cell i on the 256 x 256 Hilbert curve with d2xy(256, i).",
        "dictionaries": {"category": categories, "registry": registries, "country": countries},
        **out,
    }


def main():
    check_hilbert()
    slash8, special, rir, rir_headers, nro, nro_header, full, compact, check = build()
    by_category, by_group, by_registry_status, by_country, comparison = summarise(
        slash8, special, rir, rir_headers, nro, nro_header, full, compact, check)
    OUT.mkdir(parents=True, exist_ok=True)

    sizes = {}

    def write_csv(name, header, rows, folder=OUT):
        buffer = io.StringIO()
        writer = csv.writer(buffer, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)
        data = buffer.getvalue().encode()
        folder.mkdir(parents=True, exist_ok=True)
        (folder / name).write_bytes(data)
        sizes[name] = {"bytes": len(data), "gzipBytes": len(gzip.compress(data, 9)), "rows": len(rows)}

    # Merged ranges of every registry: kept out of the repository (RIPE NCC's copyright allows its data only unmodified).
    write_csv("ipv4-ranges.csv", ["start", "size", "category", "registry", "country", "status", "date"], full, folder=WORK / "processed")
    # The same without dates (fewer rows); not shipped, the site can merge the full table itself.
    write_csv("ipv4-ranges-compact.csv", ["start", "size", "category", "registry", "country", "status"], compact,
              folder=WORK)

    people = population()
    countries = []
    world_registered = sum(by_country[c]["registered"] for c in by_country)
    for code, counter in by_country.items():
        name, pop, iso3, pop_source = people.get(code, (EXTRA_NAMES.get(code), None, None, None))
        registries = {k.split(":", 1)[1]: v for k, v in counter.items() if k.startswith("registry:")}
        countries.append({
            "country": code, "name": name, "iso3": iso3,
            "registered": counter["registered"],
            "allocated": counter["allocated"], "assigned": counter["assigned"],
            "registries": "+".join(sorted(registries, key=lambda r: -registries[r])),
            "shareOfRegistered": counter["registered"] / world_registered,
            "population2026": pop,
            "populationSource": pop_source,
            "perPerson": counter["registered"] / pop if pop else None,
        })
    countries.sort(key=lambda c: -c["registered"])
    for rank, country in enumerate(countries, 1):
        country["rank"] = rank
    write_csv("ipv4-countries.csv",
              ["rank", "country", "name", "iso3", "registered", "allocated", "assigned", "registries",
               "share_of_registered", "population_2026", "registered_per_person", "population_source"],
              [[c["rank"], c["country"], c["name"] or "", c["iso3"] or "", c["registered"], c["allocated"],
                c["assigned"], c["registries"], f"{c['shareOfRegistered']:.8f}",
                c["population2026"] if c["population2026"] is not None else "",
                f"{c['perPerson']:.6f}" if c["perPerson"] is not None else "", c["populationSource"] or ""]
               for c in countries])

    special_out = []
    for entry in special:
        item = {k: v for k, v in entry.items() if k not in ("start",)}
        item["start"] = entry["start"]
        special_out.append(item)
    special_out.append({"prefix": "224.0.0.0/4", "start": ip("224.0.0.0"), "size": 1 << 28, "name": "Multicast",
                        "category": "multicast", "rfc": "[RFC 5771] (IANA IPv4 address space registry, 224/8 to 239/8)",
                        "allocated": "1981-09", "parent": None,
                        "note": "Not in the special-purpose registry; IANA's /8 table marks it Multicast, RESERVED."})
    text = json.dumps({"source": "iana-ipv4-special-registry; iana-ipv4-address-space", "categories": CATEGORIES,
                       "entries": special_out}, indent=1)
    (OUT / "ipv4-special.json").write_text(text)
    sizes["ipv4-special.json"] = {"bytes": len(text.encode())}

    text = json.dumps({"source": "iana-ipv4-address-space; RIR delegated-extended files", "slash8": slash8}, indent=1)
    (OUT / "ipv4-slash8.json").write_text(text)
    sizes["ipv4-slash8.json"] = {"bytes": len(text.encode())}

    text = json.dumps(grid16(full), separators=(",", ":"))
    (OUT / "ipv4-grid16.json").write_text(text)
    sizes["ipv4-grid16.json"] = {"bytes": len(text.encode()), "gzipBytes": len(gzip.compress(text.encode(), 9))}

    vectors = test_vectors()
    text = json.dumps(vectors, indent=1)
    (OUT / "hilbert-test-vectors.json").write_text(text)
    sizes["hilbert-test-vectors.json"] = {"bytes": len(text.encode())}

    cidr_blocks = 0
    for start, size, *_ in full:
        first, last = ipaddress.IPv4Address(start), ipaddress.IPv4Address(start + size - 1)
        cidr_blocks += sum(1 for _ in ipaddress.summarize_address_range(first, last))
    sizes["ipv4-ranges.csv"]["alignedBlocks"] = cidr_blocks

    registered = by_category["registered"]
    special_total = sum(v for k, v in by_category.items() if CATEGORIES[k][0] != "unicast")
    summary = {
        "title": "IPv4 address space: totals and checks",
        "files": {"rir": rir_headers, "nro": nro_header},
        "total": TOTAL,
        "categories": {k: {"addresses": v, "group": CATEGORIES[k][0], "label": CATEGORIES[k][1],
                           "share": v / TOTAL} for k, v in sorted(by_category.items(), key=lambda kv: -kv[1])},
        "groups": {k: {"addresses": v, "share": v / TOTAL} for k, v in sorted(by_group.items(), key=lambda kv: -kv[1])},
        "registered": registered,
        "notForPublicUnicast": special_total,
        "registryStatus": {r: dict(c) for r, c in sorted(by_registry_status.items())},
        "registeredByRegistry": {r: by_registry_status[r]["allocated"] + by_registry_status[r]["assigned"] for r in RIRS},
        "nroComparison": comparison,
        "countriesWithRegistered": len(countries),
        "worldPopulation2026SumOfEconomies": sum(c["population2026"] or 0 for c in countries),
        "registeredPerPersonWorld": registered / sum(c["population2026"] or 0 for c in countries),
        "economiesWithoutPopulation": [c["country"] for c in countries if not c["population2026"]],
        "check": check,
        "hilbertCheck": "passed",
        "sizes": sizes,
        "notes": [
            "registered = allocated + assigned in the RIR files. ARIN reports all of its delegations as "
            "'allocated', so the split between allocated and assigned is not comparable between registries.",
            "country = the country of registration that the RIR records, not where the addresses are used.",
            "special-purpose ranges take precedence over RIR records that cover the same addresses "
            "(see check.specialRangesAlsoInRirFiles), as in the NRO combined file.",
        ],
    }
    (OUT / "ipv4-summary.json").write_text(json.dumps(summary, indent=1))

    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / "holders-by-opaque-id.json").write_text(json.dumps(holders(rir, full), indent=1))

    print(f"rows {len(full):,} (compact {len(compact):,}); registered {registered:,}; "
          f"special/multicast/reserved {special_total:,}")
    for name, size in sizes.items():
        print(f"  {name}: {size}")


if __name__ == "__main__":
    main()
