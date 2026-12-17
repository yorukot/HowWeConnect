"""Polite cached fetcher for the Part 08 pricing research.

Every download goes to its own new folder under .work/part-08/pricing/cache/<key>/,
with a meta.json beside it (url, status, date, content type). A URL is fetched
once; later calls read the cache. A refusal (401, 403, 429, robot check) is
recorded in .work/part-08/pricing/refused.json and that host is never asked again.

Usage:
    .venv/bin/python scripts/part-08/pricing_cache.py <key> <url>
"""
from __future__ import annotations

import datetime as dt
import json
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

import requests

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".work" / "part-08" / "pricing" / "cache"
REFUSED = ROOT / ".work" / "part-08" / "pricing" / "refused.json"
UA = "internet-research/1.0"
ROBOT_HINTS = ("captcha", "are you a robot", "access denied", "cf-chl", "just a moment...",
               "attention required", "request unsuccessful. incapsula", "px-captcha")


def _refused() -> dict:
    return json.loads(REFUSED.read_text()) if REFUSED.exists() else {}


def fetch(key: str, url: str, timeout: int = 60) -> Path | None:
    folder = CACHE / key
    meta_path = folder / "meta.json"
    if meta_path.exists():
        meta = json.loads(meta_path.read_text())
        body = folder / meta["file"]
        return body if meta.get("ok") else None
    host = urlparse(url).netloc
    refused = _refused()
    if host in refused:
        print(f"skip {host}: refused earlier ({refused[host]['reason']})", file=sys.stderr)
        return None
    folder.mkdir(parents=True, exist_ok=False)
    resp = requests.get(url, headers={"User-Agent": UA, "Accept-Language": "en,*;q=0.5"},
                        timeout=timeout, allow_redirects=True)
    ctype = resp.headers.get("content-type", "")
    ext = ".html"
    for marker, e in (("pdf", ".pdf"), ("json", ".json"), ("spreadsheet", ".xlsx"),
                      ("excel", ".xlsx"), ("csv", ".csv"), ("zip", ".zip")):
        if marker in ctype:
            ext = e
    if url.lower().split("?")[0].endswith((".xlsx", ".csv", ".pdf", ".zip", ".json")):
        ext = "." + url.lower().split("?")[0].rsplit(".", 1)[1]
    body = folder / ("body" + ext)
    body.write_bytes(resp.content)
    head = resp.content[:20000].decode("utf-8", "ignore").lower()
    robot = resp.status_code in (401, 403, 429) or (ext == ".html" and any(h in head for h in ROBOT_HINTS))
    meta = {"url": url, "final_url": resp.url, "status": resp.status_code, "content_type": ctype,
            "bytes": len(resp.content), "retrieved": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "file": body.name, "ok": resp.ok and not robot}
    meta_path.write_text(json.dumps(meta, indent=1))
    if robot:
        refused[host] = {"reason": f"HTTP {resp.status_code}" + (" robot check" if resp.ok else ""),
                         "url": url, "date": meta["retrieved"]}
        REFUSED.write_text(json.dumps(refused, indent=1))
        print(f"REFUSED {host}: HTTP {resp.status_code}; host blocked from now on", file=sys.stderr)
        return None
    time.sleep(1.0)
    return body if resp.ok else None


if __name__ == "__main__":
    path = fetch(sys.argv[1], sys.argv[2])
    meta = json.loads((CACHE / sys.argv[1] / "meta.json").read_text())
    print(json.dumps(meta), path)
