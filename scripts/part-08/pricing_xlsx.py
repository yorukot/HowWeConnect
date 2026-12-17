"""Minimal .xlsx reader (standard library only; openpyxl is not installed).

read_xlsx(path) -> {sheet name: list of rows, each a list of cell values}
Numbers come back as float, text as str, empty cells as None.
"""
from __future__ import annotations

import re
import zipfile
import xml.etree.ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def _col(ref: str) -> int:
    letters = re.match(r"[A-Z]+", ref).group(0)
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_xlsx(path) -> dict[str, list[list]]:
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", NS):
                shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        target = {r.get("Id"): r.get("Target") for r in rels}
        out = {}
        for sh in wb.find("m:sheets", NS):
            t = target[sh.get(REL)]
            t = t.lstrip("/")
            name = t if t.startswith("xl/") else "xl/" + t
            root = ET.fromstring(z.read(name))
            rows = []
            for row in root.iter("{%s}row" % NS["m"]):
                vals: dict[int, object] = {}
                for c in row.findall("m:c", NS):
                    typ = c.get("t")
                    v = c.find("m:v", NS)
                    if typ == "s" and v is not None:
                        val = shared[int(v.text)]
                    elif typ == "inlineStr":
                        val = "".join(x.text or "" for x in c.iter("{%s}t" % NS["m"]))
                    elif typ in ("str", "e") and v is not None:
                        val = v.text
                    elif typ == "b" and v is not None:
                        val = bool(int(v.text))
                    elif v is not None and v.text is not None:
                        try:
                            val = float(v.text)
                        except ValueError:
                            val = v.text
                    else:
                        val = None
                    vals[_col(c.get("r"))] = val
                rnum = int(row.get("r")) - 1
                while len(rows) < rnum:
                    rows.append([])
                width = max(vals) + 1 if vals else 0
                rows.append([vals.get(i) for i in range(width)])
            out[sh.get("name")] = rows
        return out
