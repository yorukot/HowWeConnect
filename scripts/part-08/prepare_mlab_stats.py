"""Country medians of Measurement Lab (M-Lab) NDT tests, July to September 2026, as a cross-check of
the Ookla values in prepare_performance.py. Not used for the globe: NDT does not separate fixed from
mobile connections and measures one TCP stream, so its values are a different quantity.

Source: M-Lab "Monthly Stats" (https://measurementlab.net/data/stats), pre-computed percentiles of
NDT7 tests per country and month, public files on Google Cloud Storage that need no account.
Licence: M-Lab releases its data under CC0 1.0 ("No Rights Reserved").

The files are Apache Parquet. pyarrow is not installed in this project, so this script carries a
small reader for what these files use: one row group, PLAIN or dictionary encoding, data pages of
version 1 or 2, Snappy, gzip or no compression, flat schema. It refuses anything else.

Inputs, downloaded with --fetch into .work/part-08/performance/mlab/ and, being CC0 and small (about
260 kB in all), kept with their manifest in data/raw/part-08/performance/mlab/:
  {downloads,uploads}_by_country-2026-{07,08,09}.parquet
  .work/part-08/performance/natural-earth/ne_10m_admin_0_countries.geojson (ISO alpha-2 to alpha-3;
  fetched by prepare_performance.py --fetch)
Output:
  data/processed/part-08/performance/mlab-countries.csv

Run:  .venv/bin/python -I scripts/part-08/prepare_mlab_stats.py --fetch
      .venv/bin/python -I scripts/part-08/prepare_mlab_stats.py
"""

import argparse
import csv
import datetime
import gzip
import hashlib
import json
import pathlib
import struct
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/part-08/performance/mlab"
KEPT = ROOT / "data/raw/part-08/performance/mlab"
COUNTRIES = ROOT / ".work/part-08/performance/natural-earth/ne_10m_admin_0_countries.geojson"
OUT = ROOT / "data/processed/part-08/performance/mlab-countries.csv"
AGENT = "internet-research/1.0"
BASE = "https://storage.googleapis.com/mlab-sandbox-iqb-us-central1/cache/v1/{start}/{end}/{slice}/data.parquet"
MONTHS = ("2026-07", "2026-08", "2026-09")
SLICES = ("downloads_by_country", "uploads_by_country")
SOURCE_ID = "mlab-monthly-stats-2026q3"
PERCENTILES = ("p25", "p50", "p75")


def files():
    for month in MONTHS:
        year, number = map(int, month.split("-"))
        start = f"{year}{number:02d}01T000000Z"
        end = f"{year + number // 12}{number % 12 + 1:02d}01T000000Z"
        for slice_ in SLICES:
            kind = slice_.split("_")[0]
            yield month, kind, f"{kind}_by_country-{month}.parquet", BASE.format(start=start, end=end, slice=slice_)


def fetch():
    WORK.mkdir(parents=True, exist_ok=True)
    KEPT.mkdir(parents=True, exist_ok=True)
    manifest_path = KEPT / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    for _, _, name, url in files():
        path = WORK / name
        if not path.exists():
            request = urllib.request.Request(url, headers={"User-Agent": AGENT})
            with urllib.request.urlopen(request, timeout=60) as response:
                if response.status != 200:
                    sys.exit(f"stopped: {url} answered {response.status}")
                path.write_bytes(response.read())
            time.sleep(1)
        modified = datetime.datetime.fromtimestamp(path.stat().st_mtime, datetime.timezone.utc)
        manifest[path.name] = {"url": url, "retrieved": modified.isoformat(timespec="seconds"),
                               "bytes": path.stat().st_size,
                               "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                               "licence": "CC0 1.0 (M-Lab data catalog)"}
        (KEPT / name).write_bytes(path.read_bytes())
    manifest_path.write_text(json.dumps(manifest, indent=1) + "\n")


# --- Thrift compact protocol, enough for the Parquet footer and page headers ---

class Thrift:
    def __init__(self, data, pos=0):
        self.data, self.pos = data, pos

    def byte(self):
        self.pos += 1
        return self.data[self.pos - 1]

    def varint(self):
        shift = result = 0
        while True:
            b = self.byte()
            result |= (b & 0x7F) << shift
            if not b & 0x80:
                return result
            shift += 7

    def zigzag(self):
        n = self.varint()
        return (n >> 1) ^ -(n & 1)

    def value(self, kind):
        if kind in (1, 2):
            return kind == 1
        if kind == 3:
            return struct.unpack("b", bytes([self.byte()]))[0]
        if kind in (4, 5, 6):
            return self.zigzag()
        if kind == 7:
            self.pos += 8
            return struct.unpack("<d", self.data[self.pos - 8 : self.pos])[0]
        if kind == 8:
            n = self.varint()
            self.pos += n
            return self.data[self.pos - n : self.pos]
        if kind in (9, 10):
            head = self.byte()
            size, element = head >> 4, head & 0x0F
            if size == 15:
                size = self.varint()
            if element in (1, 2):  # booleans in a list are one byte each
                return [self.byte() == 1 for _ in range(size)]
            return [self.value(element) for _ in range(size)]
        if kind == 11:
            size = self.varint()
            if not size:
                return {}
            types = self.byte()
            return {self.value(types >> 4): self.value(types & 0x0F) for _ in range(size)}
        if kind == 12:
            return self.struct()
        raise ValueError(f"thrift type {kind}")

    def struct(self):
        fields, last = {}, 0
        while True:
            head = self.byte()
            if head == 0:
                return fields
            delta, kind = head >> 4, head & 0x0F
            last = last + delta if delta else self.zigzag()
            fields[last] = self.value(kind)


def snappy(data):
    out = bytearray()
    reader = Thrift(data)
    length = reader.varint()
    pos = reader.pos
    while pos < len(data):
        tag = data[pos]
        pos += 1
        kind = tag & 3
        if kind == 0:
            n = tag >> 2
            if n >= 60:
                extra = n - 59
                n = int.from_bytes(data[pos : pos + extra], "little")
                pos += extra
            n += 1
            out += data[pos : pos + n]
            pos += n
            continue
        if kind == 1:
            n = ((tag >> 2) & 7) + 4
            offset = ((tag >> 5) << 8) | data[pos]
            pos += 1
        elif kind == 2:
            n = (tag >> 2) + 1
            offset = int.from_bytes(data[pos : pos + 2], "little")
            pos += 2
        else:
            n = (tag >> 2) + 1
            offset = int.from_bytes(data[pos : pos + 4], "little")
            pos += 4
        for _ in range(n):  # copies may overlap themselves
            out.append(out[-offset])
    assert len(out) == length
    return bytes(out)


def hybrid(data, pos, end, width, count):
    """RLE / bit-packed hybrid decoder."""
    values = []
    reader = Thrift(data, pos)
    byte_width = (width + 7) // 8
    while len(values) < count and reader.pos < end:
        head = reader.varint()
        if head & 1:
            groups = head >> 1
            raw = int.from_bytes(data[reader.pos : reader.pos + groups * width], "little")
            reader.pos += groups * width
            values += [(raw >> (i * width)) & ((1 << width) - 1) for i in range(groups * 8)]
        else:
            value = int.from_bytes(data[reader.pos : reader.pos + byte_width], "little")
            reader.pos += byte_width
            values += [value] * (head >> 1)
    return values[:count]


def plain(data, kind, count):
    if kind == 5:
        return list(struct.unpack(f"<{count}d", data[: 8 * count]))
    if kind == 2:
        return list(struct.unpack(f"<{count}q", data[: 8 * count]))
    if kind == 1:
        return list(struct.unpack(f"<{count}i", data[: 4 * count]))
    if kind == 6:
        values, pos = [], 0
        for _ in range(count):
            n = struct.unpack("<I", data[pos : pos + 4])[0]
            values.append(data[pos + 4 : pos + 4 + n].decode())
            pos += 4 + n
        return values
    raise ValueError(f"parquet type {kind}")


def read_parquet(path):
    data = path.read_bytes()
    assert data[:4] == b"PAR1" and data[-4:] == b"PAR1"
    footer_length = struct.unpack("<I", data[-8:-4])[0]
    meta = Thrift(data, len(data) - 8 - footer_length).struct()
    schema = meta[2]
    optional = {e[4].decode(): e.get(3, 0) == 1 for e in schema[1:]}
    assert all(e.get(5, 0) == 0 for e in schema[1:]), "nested schema"
    table = {}
    for group in meta[4]:
        for chunk in group[1]:
            cm = chunk[3]
            kind, codec, name, total = cm[1], cm[4], cm[3][0].decode(), cm[5]
            assert codec in (0, 1, 2), f"codec {codec}"
            pos = cm.get(11, cm[9])
            if 11 in cm and cm[11] > 0:
                pos = min(cm[11], cm[9])
            dictionary, values = None, []
            while len(values) < total:
                reader = Thrift(data, pos)
                header = reader.struct()
                body = data[reader.pos : reader.pos + header[3]]
                pos = reader.pos + header[3]
                page_type = header[1]
                if page_type == 3:  # data page v2: levels are not compressed
                    h = header[8]
                    levels = h[5] + h.get(6, 0)
                    count, nulls, encoding = h[1], h.get(2, 0), h[4]
                    raw = body[levels:]
                    if h.get(7, True) and codec:
                        raw = snappy(raw) if codec == 1 else gzip.decompress(raw)
                    defined = hybrid(body, 0, h[5], 1, count) if optional[name] and h[5] else [1] * count
                else:
                    raw = body if codec == 0 else snappy(body) if codec == 1 else gzip.decompress(body)
                    if page_type == 2:
                        dictionary = plain(raw, kind, header[7][1])
                        continue
                    h = header[5]
                    count, encoding = h[1], h[2]
                    if optional[name]:
                        n = struct.unpack("<I", raw[:4])[0]
                        defined = hybrid(raw, 4, 4 + n, 1, count)
                        raw = raw[4 + n :]
                    else:
                        defined = [1] * count
                present = sum(defined)
                if encoding == 0:
                    page = plain(raw, kind, present)
                elif encoding in (2, 8):
                    indices = hybrid(raw, 1, len(raw), raw[0], present)
                    page = [dictionary[i] for i in indices]
                else:
                    raise ValueError(f"encoding {encoding}")
                it = iter(page)
                values += [next(it) if d else None for d in defined]
            table.setdefault(name, []).extend(values)
    lengths = {len(v) for v in table.values()}
    assert len(lengths) == 1 and lengths.pop() == meta[3], "row count"
    return table


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    if args.fetch:
        fetch()
        return
    alpha3 = {}
    for feature in json.loads(COUNTRIES.read_text())["features"]:
        p = feature["properties"]
        if p["ISO_A2_EH"] != "-99" and p["ISO_A3_EH"] != "-99":
            alpha3.setdefault(p["ISO_A2_EH"], p["ISO_A3_EH"])
    # ISO codes of places that Natural Earth draws as part of another country, and Kosovo
    alpha3.update({"XK": "XKX", "BQ": "BES", "GF": "GUF", "GP": "GLP", "MQ": "MTQ", "RE": "REU", "SJ": "SJM",
                   "TK": "TKL", "YT": "MYT"})
    rows = []
    for month, kind, name, _ in files():
        table = read_parquet(KEPT / name)
        metrics = [("download", "Mbps")] if kind == "downloads" else [("upload", "Mbps")]
        if kind == "downloads":
            metrics.append(("latency", "ms"))  # minimum RTT
        for i, code in enumerate(table["country_code"]):
            for metric, unit in metrics:
                # The latency columns run the other way (p25 above p75 in nearly every row): M-Lab
                # seems to rank them by quality. Only their median is kept, which is the same either way.
                for p in PERCENTILES if metric != "latency" else ("p50",):
                    value = table[f"{metric}_{p}"][i]
                    rows.append({
                        "iso3": alpha3.get(code, ""), "iso2": code, "month": month,
                        "metric": metric if metric != "latency" else "min_rtt",
                        "statistic": p, "value": "" if value is None else round(value, 2 if unit == "Mbps" else 1),
                        "unit": unit, "tests": table["sample_count"][i], "source_id": SOURCE_ID,
                    })
    rows.sort(key=lambda r: (r["iso3"] or "~" + r["iso2"], r["metric"], r["statistic"], r["month"]))
    with open(OUT, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), "rows", len({r["iso2"] for r in rows}), "countries", file=sys.stderr)


if __name__ == "__main__":
    main()
