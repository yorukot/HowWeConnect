"""Rough PDF text extraction with the standard library only (no PDF tools are installed).

Inflates FlateDecode streams and decodes text-showing operators, using each font's
ToUnicode CMap when one exists. Good enough to read and quote definitions; check numbers
against the page images where possible.
Usage: .venv/bin/python -I scripts/part-08/pricing_pdftext.py <file.pdf> [--shift N] > out.txt
--shift N adds N to every character code below 0x5e (some PDFs, such as TRAI press release
166/2026, use a font whose glyph codes are the Latin codes minus 29 and give no ToUnicode map).
"""
from __future__ import annotations

import re
import sys
import zlib


def streams(data: bytes):
    for m in re.finditer(rb"(\d+) 0 obj(.*?)stream\r?\n", data, re.S):
        start = m.end()
        end = data.find(b"endstream", start)
        head = m.group(2)
        raw = data[start:end]
        if b"FlateDecode" in head:
            try:
                raw = zlib.decompress(raw)
            except zlib.error:
                try:
                    raw = zlib.decompressobj().decompress(raw)
                except zlib.error:
                    continue
        yield int(m.group(1)), head, raw


def parse_cmap(raw: bytes) -> dict[int, str]:
    out = {}
    for block in re.findall(rb"beginbfchar(.*?)endbfchar", raw, re.S):
        for a, b in re.findall(rb"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>", block):
            try:
                out[int(a, 16)] = bytes.fromhex(b.decode()).decode("utf-16-be", "ignore")
            except ValueError:
                pass
    for block in re.findall(rb"beginbfrange(.*?)endbfrange", raw, re.S):
        for a, b, c in re.findall(rb"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>", block):
            lo, hi, base = int(a, 16), int(b, 16), int(c, 16)
            for i in range(lo, min(hi, lo + 5000) + 1):
                try:
                    out[i] = chr(base + i - lo)
                except ValueError:
                    pass
    return out


def main(path: str) -> None:
    data = open(path, "rb").read()
    objs = {}
    for num, head, raw in streams(data):
        objs[num] = (head, raw)
    cmaps = {n: parse_cmap(raw) for n, (h, raw) in objs.items() if b"begincmap" in raw}
    # font object -> ToUnicode object
    font_cmap = {}
    for m in re.finditer(rb"(\d+) 0 obj\s*<<(.*?)>>", data, re.S):
        tu = re.search(rb"/ToUnicode (\d+) 0 R", m.group(2))
        if tu and int(tu.group(1)) in cmaps:
            font_cmap[int(m.group(1))] = cmaps[int(tu.group(1))]
    # resource name -> font object (global, approximate)
    name_font = {}
    for m in re.finditer(rb"/Font\s*<<(.*?)>>", data, re.S):
        for n, o in re.findall(rb"/(\w+) (\d+) 0 R", m.group(1)):
            name_font.setdefault(n.decode(), int(o))
    for num, (head, raw) in sorted(objs.items()):
        if b"BT" not in raw or b"begincmap" in raw:
            continue
        cmap = None
        width = 1
        lines = []
        cur = []
        for tok in re.finditer(rb"/(\w+)\s+[\d.]+\s+Tf|\[(.*?)\]\s*TJ|\((.*?)(?<!\\)\)\s*Tj|<([0-9A-Fa-f]+)>\s*Tj|(T\*|Td|TD|ET|')", raw, re.S):
            if tok.group(1):
                f = name_font.get(tok.group(1).decode())
                cmap = font_cmap.get(f)
                width = 2 if cmap and max(cmap, default=0) > 255 else 1
            elif tok.group(5):
                if cur:
                    lines.append("".join(cur))
                    cur = []
            else:
                parts = []
                if tok.group(2) is not None:
                    for s in re.finditer(rb"\((.*?)(?<!\\)\)|<([0-9A-Fa-f]+)>|(-?\d+\.?\d*)", tok.group(2), re.S):
                        if s.group(3) and float(s.group(3)) < -200:
                            parts.append(" ")
                        elif s.group(1) is not None:
                            parts.append(("lit", s.group(1)))
                        elif s.group(2) is not None:
                            parts.append(("hex", s.group(2)))
                elif tok.group(3) is not None:
                    parts.append(("lit", tok.group(3)))
                else:
                    parts.append(("hex", tok.group(4)))
                for p in parts:
                    if p == " ":
                        cur.append(" ")
                        continue
                    kind, b = p
                    if kind == "lit":
                        b = re.sub(rb"\\([nrtbf()\\])", lambda m: {b"n": b"\n", b"r": b"", b"t": b"\t", b"b": b"", b"f": b""}.get(m.group(1), m.group(1)), b)
                        b = re.sub(rb"\\(\d{3})", lambda m: bytes([int(m.group(1), 8)]), b)
                    else:
                        b = bytes.fromhex(b.decode() + ("0" if len(b) % 2 else ""))
                    if cmap:
                        codes = [int.from_bytes(b[i:i + width], "big") for i in range(0, len(b), width)]
                        cur.append("".join(cmap.get(c, "") for c in codes))
                    else:
                        cur.append(b.decode("latin-1"))
        if cur:
            lines.append("".join(cur))
        text = "\n".join(l for l in lines if l.strip())
        if text.strip():
            print(f"=== stream {num}")
            print(text)


if __name__ == "__main__":
    if "--shift" in sys.argv:
        import contextlib
        import io
        shift = int(sys.argv[sys.argv.index("--shift") + 1])
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            main(sys.argv[1])
        text = buf.getvalue()
        out = "".join(chr(ord(c) + shift) if 3 <= ord(c) <= 0x5D and c not in "\n=" else c for c in text)
        out = out.replace("\x00", "")
        sys.stdout.write(re.sub(r"[ \t]+", " ", out))
    else:
        main(sys.argv[1])
