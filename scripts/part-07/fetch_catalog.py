"""Downloads the catalogues of satellites behind Part 07, each file once, and keeps copies where that is allowed.

- CelesTrak: orbital elements of all active satellites (OMM fields as CSV), the satellite catalogue
  (SATCAT), and the groups that are used to check classes and networks.
- GCAT, Jonathan McDowell's General Catalog of Artificial Space Objects: payload classes, programs,
  the list of active satellites and the current state of all objects.

CelesTrak asks its users to download a file only when it is needed and at most once per update (two
hours), and to stop at the first answer that is not "200 OK". This script does both: it skips what it
already has, and an unexpected answer ends the run. Do not put it in a loop. The Starlink group is left
out on purpose, because CelesTrak asks not to download it next to the list of active satellites, which
contains it.

Downloads:   .work/part-07/a/raw/<id>/<file>, with manifest.json; not part of the repository
Kept copies: data/raw/space/catalog/<file>.xz, with manifest.json (address, time, size, SHA-256 of all files).
             Elements: the US Space Command approves redistribution with citation. GCAT: CC BY 4.0. CelesTrak
             states no terms for what it adds itself, the groups and the status of satellites in SATCAT, so
             those files are not kept; their counts are in data/processed/space/counts.json.

Run:  python3 -I scripts/part-07/fetch_catalog.py            downloads what is missing
      python3 -I scripts/part-07/fetch_catalog.py --refresh  a new snapshot; refuses if the last is younger than 2 h
"""

import argparse
import datetime
import gzip
import hashlib
import json
import lzma
import pathlib
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-07/a/raw"
KEPT = ROOT / "data/raw/space/catalog"
AGENT = "internet-research/1.0"
PAUSE = 5  # seconds between two requests
MIN_AGE = datetime.timedelta(hours=2)

GP = "https://celestrak.org/NORAD/elements/gp.php?GROUP={}&FORMAT=csv"
GCAT = "https://planet4589.org/space/gcat/tsv/{}.tsv"

# id: (file, address)
FILES = {
    "active": ("celestrak-active.csv", GP.format("active")),
    "satcat": ("celestrak-satcat.csv", "https://celestrak.org/pub/satcat.csv"),
    **{
        f"group-{g}": (f"celestrak-group-{g}.csv", GP.format(g))
        for g in ("gnss", "weather", "resource", "science", "oneweb", "kuiper", "qianfan", "hulianwang")
    },
    "gcat-active": ("gcat-active.tsv", GCAT.format("derived/active")),
    "gcat-current": ("gcat-current.tsv", GCAT.format("derived/currentcat")),
    "gcat-payloads": ("gcat-payloads.tsv", GCAT.format("cat/psatcat")),
    "gcat-payloads-100k": ("gcat-payloads-100k.tsv", GCAT.format("cat/psatcat100k")),
    "gcat-orgs": ("gcat-orgs.tsv", GCAT.format("tables/orgs")),
}
KEEP = {"active", "gcat-active", "gcat-current", "gcat-payloads", "gcat-payloads-100k", "gcat-orgs"}


def now():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)


def fetch(url):
    """Body and Last-Modified of one address. Redirects are not followed: an address that moved is for a person to look at."""

    class Stay(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *_):
            return None

    request = urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept-Encoding": "gzip"})
    with urllib.request.build_opener(Stay).open(request, timeout=120) as r:
        if r.status != 200:
            raise RuntimeError(f"{r.status} for {url}")
        body = r.read()
        if r.headers.get("Content-Encoding") == "gzip":
            body = gzip.decompress(body)
        return body, r.headers.get("Last-Modified")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--refresh", action="store_true", help="download everything again")
    args = parser.parse_args()

    WORK.mkdir(parents=True, exist_ok=True)
    KEPT.mkdir(parents=True, exist_ok=True)
    path = WORK / "manifest.json"
    manifest = json.loads(path.read_text()) if path.exists() else {}
    if args.refresh and manifest:
        last = max(datetime.datetime.fromisoformat(m["retrieved"]) for m in manifest.values())
        if now() - last < MIN_AGE:
            sys.exit(f"The last download was at {last:%Y-%m-%d %H:%M} UTC. CelesTrak updates every two hours: wait.")

    for key, (name, url) in FILES.items():
        target = WORK / key / name
        if target.exists() and key in manifest and not args.refresh:
            continue
        try:
            body, modified = fetch(url)
        except (urllib.error.HTTPError, urllib.error.URLError, RuntimeError, TimeoutError) as e:
            sys.exit(f"{key}: {e}. Stopped. Do not run again before you know why: {url}")
        if len(body) < 200 or body[:1] == b"<":
            sys.exit(f"{key}: the answer is not a table: {body[:200]!r}. Stopped.")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
        manifest[key] = {
            "file": name,
            "url": url,
            "retrieved": now().isoformat(),
            "lastModified": modified,
            "bytes": len(body),
            "sha256": hashlib.sha256(body).hexdigest(),
        }
        path.write_text(json.dumps(manifest, indent="\t") + "\n")
        print(f"{key:20} {len(body):>10,} bytes")
        time.sleep(PAUSE)

    for key, entry in manifest.items():
        entry["kept"] = key in KEEP
        if key not in KEEP:
            continue
        packed = KEPT / f"{entry['file']}.xz"
        body = (WORK / key / entry["file"]).read_bytes()
        if not packed.exists() or lzma.decompress(packed.read_bytes()) != body:
            packed.write_bytes(lzma.compress(body, preset=9 | lzma.PRESET_EXTREME))
    (KEPT / "manifest.json").write_text(json.dumps(manifest, indent="\t") + "\n")


if __name__ == "__main__":
    main()
