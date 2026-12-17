"""Who holds the largest IPv4 registrations today, checked through RDAP, and how they compare with countries.

Input: .work/part-08/addresses/holders-by-opaque-id.json (written by prepare_ipv4.py: the sums of all
allocated and assigned IPv4 records per RIR holder record, "opaque-id", in the delegated-extended files),
the RIR files themselves, the ARIN and RIPE NCC transfer logs, and ipv4-countries.csv.

The RIR statistics format says: "All records in the file with the same opaque-id are registered to the
same resource holder." The file does not name the holder. So, for each of the largest holders, a few of
its records are looked up in the RDAP service of the RIR (no account): the largest record, every
record of a full /8, and one record chosen at random. The holder is named only if all samples return
the same registrant. Responses are cached in .work/part-08/addresses/rdap/ and not fetched again.

Also looked up: the famous early /8 holders named in the IANA /8 table, to see who holds them now.

Writes data/processed/part-08/addresses/ipv4-holders.json.

Run:    .venv/bin/python -I scripts/part-08/check_holders.py [--top N] [--offline]
Network: rdap.arin.net, rdap.db.ripe.net, rdap.apnic.net, rdap.lacnic.net, rdap.afrinic.net
(one request per sample, 1.5 s apart; stops using a service after HTTP 403 or 429).
"""

import argparse
import collections
import csv
import datetime as dt
import ipaddress
import json
import pathlib
import random
import sys
import time

import requests

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-08/addresses"
DL = WORK / "download"
CACHE = WORK / "rdap"
OUT = ROOT / "data/processed/part-08/addresses"
HEADERS = {"User-Agent": "internet-research/1.0", "Accept": "application/rdap+json"}
RDAP = {
    "arin": "https://rdap.arin.net/registry/ip/",
    "ripencc": "https://rdap.db.ripe.net/ip/",
    "apnic": "https://rdap.apnic.net/ip/",
    "lacnic": "https://rdap.lacnic.net/rdap/ip/",
    "afrinic": "https://rdap.afrinic.net/rdap/ip/",
}
BLOCKED = set()

# Early /8 holders named in IANA's /8 table, or known from it. Looked up by their first address.
LEGACY = ["3.0.0.0/8", "6.0.0.0/8", "7.0.0.0/8", "9.0.0.0/8", "11.0.0.0/8", "12.0.0.0/8", "13.0.0.0/8",
          "15.0.0.0/8", "16.0.0.0/8", "17.0.0.0/8", "18.0.0.0/8", "19.0.0.0/8", "20.0.0.0/8",
          "21.0.0.0/8", "22.0.0.0/8", "25.0.0.0/8", "26.0.0.0/8", "28.0.0.0/8", "29.0.0.0/8", "30.0.0.0/8",
          "33.0.0.0/8", "34.0.0.0/8", "35.0.0.0/8", "38.0.0.0/8", "40.0.0.0/8", "44.0.0.0/8", "48.0.0.0/8",
          "51.0.0.0/8", "52.0.0.0/8", "53.0.0.0/8", "54.0.0.0/8", "55.0.0.0/8", "56.0.0.0/8", "57.0.0.0/8",
          "214.0.0.0/8", "215.0.0.0/8"]


def first_cidr(start, size):
    first = ipaddress.IPv4Address(start)
    last = ipaddress.IPv4Address(int(first) + size - 1)
    return str(next(ipaddress.summarize_address_range(first, last)))


def rdap(registry, cidr, offline):
    path = CACHE / registry / (cidr.replace("/", "_") + ".json")
    if path.exists():
        return json.loads(path.read_text())
    if offline or registry in BLOCKED:
        return None
    url = RDAP[registry] + cidr
    try:
        response = requests.get(url, headers=HEADERS, timeout=60)
    except requests.RequestException as error:
        print(f"  failed {url}: {error}", file=sys.stderr)
        return None
    time.sleep(1.5)
    if response.status_code in (403, 429):
        print(f"  {registry} answered {response.status_code}; no more requests to it", file=sys.stderr)
        BLOCKED.add(registry)
        return None
    if response.status_code != 200:
        print(f"  {url}: HTTP {response.status_code}", file=sys.stderr)
        return {"_status": response.status_code, "_url": url}
    data = response.json()
    data["_url"] = url
    data["_retrieved"] = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data))
    return data


def vcard_name(entity):
    for item in (entity.get("vcardArray") or [None, []])[1]:
        if item[0] == "fn":
            return item[3]
    return None


def registrant(data):
    """Registrant (holder) of an RDAP ip network: handle and name.

    ARIN and LACNIC name one registrant entity. RIPE NCC lists maintainers with the role "registrant"
    too; the organisation is the one whose vCard kind is "org". APNIC often gives no registrant entity;
    then the first line of the network's remarks (its "descr") is kept as a weaker hint.
    """
    if not data or "_status" in data:
        return None
    found = []

    def walk(entities):
        for entity in entities or []:
            roles = entity.get("roles") or []
            if "registrant" in roles:
                card = (entity.get("vcardArray") or [None, []])[1]
                kind = next((item[3] for item in card if item[0] == "kind"), None)
                found.append({"handle": entity.get("handle"), "name": vcard_name(entity), "kind": kind})
            walk(entity.get("entities"))

    walk(data.get("entities"))
    orgs = [f for f in found if f["kind"] == "org"]
    chosen = orgs[0] if orgs else (found[0] if found else None)
    if chosen:
        chosen = {"handle": chosen["handle"], "name": chosen["name"]}
    descr = None
    for remark in data.get("remarks") or []:
        lines = remark.get("description") or []
        if lines:
            descr = " / ".join(lines[:3])
            break
    events = {e.get("eventAction"): e.get("eventDate") for e in data.get("events") or []}
    return {
        "network": data.get("handle"),
        "name": data.get("name"),
        "range": f"{data.get('startAddress')} - {data.get('endAddress')}",
        "type": data.get("type"),
        "country": data.get("country"),
        "registrant": chosen,
        "descr": descr,
        "registered": events.get("registration"),
        "lastChanged": events.get("last changed"),
        "url": data.get("_url"),
        "retrieved": data.get("_retrieved"),
    }


def rir_records():
    records = collections.defaultdict(list)
    for rir in RDAP:
        with open(DL / f"{rir}-extended/delegated-{rir}-extended-latest", encoding="utf-8", errors="replace") as handle:
            for line in handle:
                parts = line.rstrip("\n").split("|")
                if len(parts) < 8 or parts[2] != "ipv4" or parts[6] not in ("allocated", "assigned"):
                    continue
                records[(parts[0], parts[7])].append((parts[3], int(parts[4]), parts[5], parts[1]))
    return records


def holders_in(records_by_holder, prefix):
    """Holder groups with records inside the prefix, largest first: [(key, addresses inside, largest record)]."""
    net = ipaddress.IPv4Network(prefix)
    lo, hi = int(net.network_address), int(net.broadcast_address) + 1
    inside = []
    for key, records in records_by_holder.items():
        total, largest = 0, None
        for record in records:
            s = int(ipaddress.IPv4Address(record[0]))
            e = s + record[1]
            overlap = min(e, hi) - max(s, lo)
            if overlap > 0:
                total += overlap
                if largest is None or record[1] > largest[1]:
                    largest = record
        if total:
            inside.append((key, total, largest))
    inside.sort(key=lambda item: -item[1])
    return inside


TRANSFERS = None


def transfers_touching(prefix):
    """Transfers in the ARIN and RIPE NCC logs whose transferred ranges overlap the prefix."""
    global TRANSFERS
    if TRANSFERS is None:
        TRANSFERS = []
        for name in ("arin-transfers", "ripencc-transfers"):
            data = json.loads((DL / name / "transfers_latest.json").read_text())
            for t in data["transfers"]:
                for item in (t.get("ip4nets") or {}).get("transfer_set") or []:
                    a = int(ipaddress.IPv4Address(".".join(str(int(x)) for x in item["start_address"].split("."))))
                    b = int(ipaddress.IPv4Address(".".join(str(int(x)) for x in item["end_address"].split("."))))
                    TRANSFERS.append((a, b, t, name))
    net = ipaddress.IPv4Network(prefix)
    lo, hi = int(net.network_address), int(net.broadcast_address)
    hits = []
    for a, b, t, name in TRANSFERS:
        if a <= hi and b >= lo:
            hits.append({
                "date": t.get("transfer_date", "")[:10], "type": t.get("type"),
                "from": (t.get("source_organization") or {}).get("name"),
                "to": (t.get("recipient_organization") or {}).get("name"),
                "fromRir": t.get("source_rir"), "toRir": t.get("recipient_rir"),
                "range": f"{ipaddress.IPv4Address(a)} - {ipaddress.IPv4Address(b)}",
                "addresses": b - a + 1, "log": name,
            })
    hits.sort(key=lambda h: h["date"])
    return hits


# Registrant handles that RDAP showed to belong to one organisation (checked by name and address in the
# RDAP answers; see research/part-08/ipv4-allocation.md). A holder record counts towards the
# organisation only if every sampled record has one of these registrants.
ORGANISATIONS = {
    # DoD Network Information Center; Headquarters, USAISC (US Army, Fort Huachuca); Navy Network
    # Information Center; Marine Corps Cyberspace Operations Group.
    "US Department of Defense": {"DNIC", "HEADQU-3", "NNICN-1", "UNOC"},
    "Amazon": {"AMAZO-4", "AT-88-Z", "AMAZON-4"},
}
# Holder records that get more random samples, because the narrative may use them.
DEEP = {"45fe880b68a8f2850ebdcfdc57b4556c", "20c786e8edd8", "4a8a91b5b89d", "81e05477cc28", "c1e8d3f619ee",
        "ce4419bfa21e", "45f7e8d5-4fa", "2b929477-8cd"}


def is_deep(opaque):
    return any(opaque.startswith(d) for d in DEEP)


def handle_of(sample):
    rdap_info = sample["rdap"] or {}
    return (rdap_info.get("registrant") or {}).get("handle")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--top", type=int, default=50)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()

    holders = json.loads((WORK / "holders-by-opaque-id.json").read_text())
    records = rir_records()
    countries = list(csv.DictReader(open(OUT / "ipv4-countries.csv", encoding="utf-8")))
    rng = random.Random(17)

    results = []
    for rank, holder in enumerate(holders[: args.top], 1):
        key = (holder["registry"], holder["opaque"])
        own = sorted(records[key], key=lambda r: -r[1])
        samples = [own[0]] + [r for r in own[1:] if r[1] >= 1 << 24]
        rest = [r for r in own if r not in samples]
        extra = (8 if is_deep(holder["opaque"]) else 1) if rank <= 30 else 1
        samples += rng.sample(rest, min(extra, len(rest)))
        print(f"{holder['registry']} {holder['opaque'][:10]} {holder['addresses']:,}: {len(samples)} samples", flush=True)
        looked = []
        for start, size, date, cc in samples:
            cidr = first_cidr(start, size)
            info = registrant(rdap(holder["registry"], cidr, args.offline))
            looked.append({"record": f"{start} +{size}", "query": cidr, "date": date, "rdap": info})
        handles = [handle_of(x) for x in looked]
        consistent = None not in handles and len(set(handles)) == 1
        organisation = None
        for name, members in ORGANISATIONS.items():
            if None not in handles and set(handles) <= members:
                organisation = name
        first = (looked[0]["rdap"] or {}).get("registrant") or {}
        results.append({
            "rank": rank,
            "registry": holder["registry"],
            "opaqueId": holder["opaque"],
            "registered": holder["addresses"],
            "records": holder["records"],
            "countryOfRegistration": holder["countries"],
            "holderHandle": first.get("handle"),
            "holderName": first.get("name"),
            "descr": (looked[0]["rdap"] or {}).get("descr"),
            "registrantHandlesSeen": sorted({h for h in handles if h}),
            "samplesAgree": consistent,
            "organisation": organisation,
            "samples": looked,
        })

    legacy = []
    for prefix in LEGACY:
        inside = holders_in(records, prefix)
        rows = []
        for key, total, largest in inside[:3]:
            cidr = first_cidr(largest[0], largest[1])
            info = registrant(rdap(key[0], cidr, args.offline))
            rows.append({"registry": key[0], "opaqueId": key[1], "addressesInThisSlash8": total,
                         "largestRecord": {"start": largest[0], "size": largest[1], "date": largest[2],
                                           "country": largest[3]},
                         "rdap": info})
        covered = sum(item[1] for item in inside)
        legacy.append({
            "prefix": prefix,
            "holderGroupsInside": len(inside),
            "registeredInside": covered,
            "largestHolders": rows,
            "transfers": transfers_touching(prefix),
        })
        print(f"{prefix}: {len(inside)} holders; " + "; ".join(
            f"{(r['rdap'] or {}).get('registrant')} {r['addressesInThisSlash8']:,}" for r in rows), flush=True)

    def compare(total):
        below = [c for c in countries if int(c["registered"]) < total]
        above = [c["country"] for c in countries if int(c["registered"]) >= total]
        return len(below), above

    for item in results:
        item["countriesWithLess"], item["countriesWithMoreOrEqual"] = compare(item["registered"])

    organisations = []
    for name in ORGANISATIONS:
        members = [r for r in results if r["organisation"] == name]
        total = sum(r["registered"] for r in members)
        individually = sum(int(s["record"].split("+")[1]) for r in members for s in r["samples"])
        less, above = compare(total)
        organisations.append({
            "organisation": name,
            "holderRecords": [{"registry": r["registry"], "opaqueId": r["opaqueId"], "registered": r["registered"],
                               "handles": r["registrantHandlesSeen"], "samples": len(r["samples"])} for r in members],
            "registered": total,
            "checkedRecordByRecord": individually,
            "checkedRecords": sum(len(r["samples"]) for r in members),
            "countriesWithLess": less,
            "countriesWithMoreOrEqual": above,
            "note": "Lower bound: only the holder records among the largest that RDAP tied to this organisation.",
        })

    document = {
        "title": "Largest IPv4 holder records of the RIRs, with RDAP checks",
        "definition": "registered = sum of the allocated and assigned IPv4 records with one opaque-id in one RIR's "
                      "delegated-extended file (16 December 2026). The RIR format says all records with one "
                      "opaque-id are registered to the same resource holder. In APNIC's file a holder can be a "
                      "National Internet Registry (JPNIC, KRNIC, CNNIC, TWNIC ...) that registers the space "
                      "further, so such records are not one organisation.",
        "countriesCompared": len(countries),
        "organisations": organisations,
        "holders": results,
        "legacySlash8": legacy,
    }
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / "ipv4-holders-full.json").write_text(json.dumps(document, indent=1))

    # Shipped version: facts only (no contact data, no remarks), transfers of a /16 or more.
    def slim(info):
        if not info:
            return None
        return {k: info.get(k) for k in ("network", "name", "range", "type", "registrant", "registered", "url",
                                         "retrieved")}

    for item in results:
        item.pop("descr", None)
        for sample in item["samples"]:
            sample["rdap"] = slim(sample["rdap"])
    for item in legacy:
        for row in item["largestHolders"]:
            row["rdap"] = slim(row["rdap"])
        item["transfersCount"] = len(item["transfers"])
        pairs = {}
        for t in item["transfers"]:
            key = (t["from"], t["to"], t["type"])
            entry = pairs.setdefault(key, {"from": t["from"], "to": t["to"], "type": t["type"], "entries": 0,
                                           "addresses": 0, "first": t["date"], "last": t["date"]})
            entry["entries"] += 1
            entry["addresses"] += t["addresses"]
            entry["first"], entry["last"] = min(entry["first"], t["date"]), max(entry["last"], t["date"])
        item["transfers"] = sorted((e for e in pairs.values() if e["addresses"] >= 1 << 20),
                                   key=lambda e: -e["addresses"])
    document["note"] = ("Transfers: entries of the ARIN and RIPE NCC transfer logs that touch the /8, summed per "
                        "(from, to, type); only pairs with at least 1,048,576 addresses are listed. Both logs "
                        "list some inter-RIR transfers, and a range can be transferred more than once, so the sums "
                        "can count an address twice. transfersCount counts all entries.")
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "ipv4-holders.json").write_text(json.dumps(document, indent=1))


if __name__ == "__main__":
    main()
