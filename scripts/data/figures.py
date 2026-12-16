"""Figures that the notes print, each with its kind, date, sources and records.

A `Book` reads the raw records of one part of the tour and the numbers of its scenes. A record is
named by its id where it is a fact, such as "plcn-trunk-pair-capacity", and otherwise by its file and
the way to it, such as "cable:deepWater.copper.outerDiameter", where the elements of a list are found
by their id, their name or their number. `digits` says how many decimals are printed; -2 means rounded to hundreds.
"""

import json
import pathlib
import re
from fractions import Fraction as F

from build_facts import dec

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCENES = "data/calculations/scenes.json"
DECIDED = "2026-12-16"
# What somebody measured, what somebody states about himself or others, what a provider promises,
# what follows from such numbers or from geometry, and what we chose.
KINDS = ("measured", "published", "advertised", "calculation", "decision")


def number(x):
    x = F(x)
    return int(x) if x.denominator == 1 else float(dec(x))


def numbers_in(value):
    """All numbers of a record, also those of "1,000 to 1,500" and of a list."""
    if isinstance(value, dict):
        return [n for v in value.values() for n in numbers_in(v)]
    if isinstance(value, list):
        return [n for v in value for n in numbers_in(v)]
    return [F(n.replace(",", "")) for n in re.findall(r"-?\d[\d,]*(?:\.\d+)?", str(value))]


class Book:
    def __init__(self, part):
        self.part = part
        self.files = {p.stem: json.loads(p.read_text()) for p in sorted((ROOT / "data/raw" / part).glob("*.json"))}
        self.scene = json.loads((ROOT / SCENES).read_text())[part]
        self.facts = {}
        for name, file in self.files.items():
            for r in file.get("facts", []):
                assert r["id"] not in self.facts, f"duplicate record {r['id']}"
                self.facts[r["id"]] = r
        self.figures = {}

    def record(self, name):
        if name in self.facts:
            return self.facts[name]
        file, way = name.split(":")
        node = self.files[file]
        for step in way.split("."):
            if isinstance(node, list):
                node = next(n for i, n in enumerate(node) if step == str(i) or isinstance(n, dict) and step in (n.get("id"), n.get("part"), n.get("name")))
            else:
                node = node[step]
        return node if isinstance(node, dict) else {"value": node}

    def sources(self, name):
        s = self.record(name).get("source")
        return [] if s is None else [s] if isinstance(s, str) else s

    def number(self, name, among=None):
        """The number of a record. Of several, the one that is asked for has to be there."""
        found = numbers_in(self.record(name)["value"])
        if among is not None:
            assert F(str(among)) in found, f"{name} does not say {among}"
            return F(str(among))
        assert len(found) == 1, f"{name} holds {len(found)} numbers: say which"
        return found[0]

    def add(self, key, value, unit, digits, kind, *records, sources=(), scenes=(), when=None, scale=1):
        """`scenes` are the numbers of the pictures that it depends on."""
        assert kind in KINDS and key not in self.figures, key
        assert all(s in self.scene for s in scenes), key
        origin = sorted({s for r in records for s in self.sources(r)} | set(sources))
        # Our own calculations stand in the archive, not among the sources.
        origin = [s for s in origin if not s.startswith("own-calculation") and s != "modelling-decision"]
        assert origin or scenes or kind in ("decision", "calculation"), f"{key} has no source"
        period = next((p for r in records if (p := self.record(r).get("period"))), None)
        self.figures[key] = {
            "value": number(value), "unit": unit, "digits": digits, "scale": scale, "kind": kind,
            "date": when or period or DECIDED, "sources": origin, "records": list(records), "scenes": sorted(scenes),
        }

    def quote(self, key, name, unit, digits, kind, among=None, **more):
        """A number as its record gives it."""
        self.add(key, self.number(name, among), unit, digits, kind, name, **more)

    def show(self, key, name, unit, digits, kind="decision", **more):
        """A number of the picture."""
        self.add(key, F(str(self.scene[name])), unit, digits, kind, scenes=[name], **more)

    def write(self):
        out = ROOT / f"src/lib/data/{self.part}.json"
        out.write_text(json.dumps({"figures": self.figures}, indent="\t", ensure_ascii=False) + "\n")
        for key, v in self.figures.items():
            print(f"{key:26} {v['value']:>16} {v['unit']:22} {v['kind']:12} {', '.join(v['records'] or v['scenes'] or v['sources'])}")
