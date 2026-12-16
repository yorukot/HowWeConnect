"""Values of "Internet from space" that the site shows, taken from the raw files of the research.

Writes src/lib/data/space.json. Nothing is typed in here that stands in a raw file.
Usage: python3 scripts/data/build_space.py
"""

import json
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw" / "space"
OUT = ROOT / "src" / "lib" / "data" / "space.json"


def read(name: str) -> dict:
    return json.loads((RAW / name).read_text(encoding="utf-8"), parse_float=Decimal)


def requests() -> dict:
    """Web requests from Starlink among 1,000 that reached Cloudflare: a count of requests, not of data."""
    fact = next(f for f in read("traffic.json")["facts"] if f["id"] == "starlink-requests-share-2026")
    if (fact["unit"], fact["kind"]) != ("percent", "observed"):
        raise ValueError("the share of requests has changed its meaning")
    whole = 1000
    count = (Decimal(fact["value"]) / 100 * whole).quantize(Decimal(1), ROUND_HALF_UP)
    return {
        "whole": whole,
        "count": int(count),
        "sharePercent": str(fact["value"]),
        "year": int(fact["period"]),
        "source": fact["source"],
    }


def main() -> None:
    OUT.write_text(json.dumps({"requests": requests()}, indent="\t") + "\n", encoding="utf-8")
    print(OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
