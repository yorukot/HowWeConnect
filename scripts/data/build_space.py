"""Values of "Internet from space" that the site shows, taken from the raw files of the research.

Writes src/lib/data/space.json. Nothing is typed in here that stands in a raw file.
Usage: python3 scripts/data/build_space.py
"""

import json
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw" / "space"
CATALOG = ROOT / "data" / "processed" / "space"
OUT = ROOT / "src" / "lib" / "data" / "space.json"
PURPOSES = ("navigation", "weather", "observation", "science", "communications", "broadband")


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


def catalog() -> dict:
    """How many satellites the catalogue of one day lists as active, and to which networks they belong."""
    counts = json.loads((CATALOG / "counts.json").read_text(encoding="utf-8"))
    orbits = json.loads((CATALOG / "orbits.json").read_text(encoding="utf-8"))
    operators = json.loads((CATALOG / "operators.json").read_text(encoding="utf-8"))["networks"]
    networks = {n["id"]: n["counts"]["onScreen"]["value"] for n in operators if n["role"] == "main"}
    largest = max(networks, key=networks.get)
    share = Decimal(networks[largest]) / counts["active"] * 100
    if not 62 < share < 70:
        raise ValueError(f"{share:.1f} percent are not about two of three: the sentence has to change")
    return {
        "date": orbits["epoch"][:10],
        "active": counts["active"],
        "drawn": orbits["count"],
        "withoutElements": counts["activeWithoutElements"],
        # A satellite with two purposes counts for both, as in the picture.
        "purposes": {k: counts["any"][k] for k in PURPOSES},
        "networks": networks,
        "largest": largest,
        "largestPercent": str(share.quantize(Decimal("0.1"), ROUND_HALF_UP)),
        "source": "celestrak-copy-2026-12-16",
    }


def main() -> None:
    values = {"catalog": catalog(), "requests": requests()}
    OUT.write_text(json.dumps(values, indent="\t") + "\n", encoding="utf-8")
    print(OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
