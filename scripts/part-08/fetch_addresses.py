"""Download the public address registries that Part 08 (Scene 05) is built from.

Every file goes into its own new folder below .work/part-08/addresses/download/<name>/, together with
a small JSON note (URL, time, size, SHA-256). A file that is already there is not fetched again,
unless --refresh is given. One request per file, one after the other, with a pause between them.

The files:
  IANA   IPv4 /8 registry, IPv4 and IPv6 special-purpose registries, IPv6 address space,
         IPv6 global unicast allocations, IPv4 recovered address space (all CSV)
  RIRs   the five "delegated-<rir>-extended-latest" statistics files and their transfer logs
  NRO    the combined "nro-delegated-stats" file, if present

Run:    .venv/bin/python scripts/part-08/fetch_addresses.py [--refresh] [--only NAME ...]
Network: iana.org, ftp.arin.net, ftp.ripe.net, ftp.apnic.net, ftp.lacnic.net, ftp.afrinic.net.
"""

import argparse
import datetime as dt
import hashlib
import json
import pathlib
import sys
import time

import requests

ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = ROOT / ".work/part-08/addresses/download"
HEADERS = {"User-Agent": "internet-research/1.0"}

FILES = {
    # IANA registries (CSV exports of the protocol registries)
    "iana-ipv4-address-space": "https://www.iana.org/assignments/ipv4-address-space/ipv4-address-space.csv",
    "iana-ipv4-special": "https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry-1.csv",
    "iana-ipv4-recovered": "https://www.iana.org/assignments/ipv4-recovered-address-space/ipv4-recovered-address-space-2.csv",
    "iana-ipv6-address-space": "https://www.iana.org/assignments/ipv6-address-space/ipv6-address-space-1.csv",
    "iana-ipv6-special": "https://www.iana.org/assignments/iana-ipv6-special-registry/iana-ipv6-special-registry-1.csv",
    "iana-ipv6-unicast": "https://www.iana.org/assignments/ipv6-unicast-address-assignments/ipv6-unicast-address-assignments.csv",
    "iana-multicast": "https://www.iana.org/assignments/multicast-addresses/multicast-addresses-1.csv",
    # RIR statistics exchange format, extended
    "arin-extended": "https://ftp.arin.net/pub/stats/arin/delegated-arin-extended-latest",
    "ripencc-extended": "https://ftp.ripe.net/pub/stats/ripencc/delegated-ripencc-extended-latest",
    "apnic-extended": "https://ftp.apnic.net/stats/apnic/delegated-apnic-extended-latest",
    "lacnic-extended": "https://ftp.lacnic.net/pub/stats/lacnic/delegated-lacnic-extended-latest",
    "afrinic-extended": "https://ftp.afrinic.net/pub/stats/afrinic/delegated-afrinic-extended-latest",
    # NRO combined file (all five RIRs plus IANA and IETF space)
    "nro-delegated": "https://ftp.ripe.net/pub/stats/ripencc/nro-stats/latest/nro-delegated-stats",
    "nro-conflicts": "https://ftp.ripe.net/pub/stats/ripencc/nro-stats/latest/conflicts",
    "nro-delegated-iana": "https://ftp.ripe.net/pub/stats/ripencc/nro-stats/latest/delegated-iana",
    # Transfer logs (JSON, common format of the RIRs)
    "arin-transfers": "https://ftp.arin.net/pub/stats/arin/transfers/transfers_latest.json",
    "ripencc-transfers": "https://ftp.ripe.net/pub/stats/ripencc/transfers/transfers_latest.json",
    "apnic-transfers": "https://ftp.apnic.net/transfers/apnic/transfer-apnic-latest",
    "lacnic-transfers": "https://ftp.lacnic.net/pub/stats/lacnic/transfers/transfers_latest.json",
    "afrinic-transfers": "https://ftp.afrinic.net/stats/afrinic/transfers/transfers_latest.json",
}


def fetch(name, url, refresh):
    folder = BASE / name
    target = folder / url.rsplit("/", 1)[-1]
    note = folder / "fetched.json"
    if target.exists() and not refresh:
        print(f"cached  {name}")
        return True
    folder.mkdir(parents=True, exist_ok=True)
    try:
        response = requests.get(url, headers=HEADERS, timeout=120)
    except requests.RequestException as error:
        print(f"failed  {name}: {error}", file=sys.stderr)
        return False
    if response.status_code != 200:
        print(f"refused {name}: HTTP {response.status_code}", file=sys.stderr)
        note.write_text(json.dumps({"url": url, "status": response.status_code,
                                    "retrieved": dt.datetime.now(dt.timezone.utc).isoformat()}, indent=1))
        return False
    target.write_bytes(response.content)
    note.write_text(json.dumps({
        "url": url,
        "status": response.status_code,
        "retrieved": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "bytes": len(response.content),
        "sha256": hashlib.sha256(response.content).hexdigest(),
        "lastModified": response.headers.get("Last-Modified"),
    }, indent=1))
    print(f"fetched {name}: {len(response.content):,} bytes")
    return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--only", nargs="*")
    args = parser.parse_args()
    names = args.only or list(FILES)
    for name in names:
        fetch(name, FILES[name], args.refresh)
        time.sleep(1.5)


if __name__ == "__main__":
    main()
