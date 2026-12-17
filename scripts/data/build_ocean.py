"""Builds the numbers that the notes on "Beneath the ocean" print, from the published records.

Reads data/raw/ocean, data/calculations/scenes.json and src/lib/data/cable-facts.json, writes
src/lib/data/ocean.json. No network access. Run it again after build_cables.py, and after
measure_scenes.mjs when the pictures have changed.
Run:  python3 scripts/data/build_ocean.py
"""

import json
from fractions import Fraction as F

from figures import ROOT, Book

MILLION = 10**6
MILLISECONDS = 1000
CABLE = "cable:deepWater.layersOutsideToInside"


def main():
    b = Book("ocean")
    n = b.number

    # The cable between Taiwan and California.
    for key, name in (("trunk", "plcn-main-trunk-km"), ("branch", "plcn-taiwan-branch-km")):
        b.quote(key, name, "kilometer", 0, "published")
    b.add("longest-way", n("plcn-main-trunk-km") + n("plcn-taiwan-branch-km"), "kilometer", -2, "calculation", "plcn-main-trunk-km", "plcn-taiwan-branch-km")
    b.quote("shortest-way", "plcn-us-taiwan-geodesic-km", "kilometer", -2, "calculation")
    b.show("example", "example", "kilometer", 0)
    b.quote("pairs-built", "plcn-trunk-pairs-built", "count", 0, "published")
    b.quote("pairs-allowed", "plcn-trunk-pairs-operating", "count", 0, "published")
    b.quote("pair-capacity", "plcn-trunk-pair-capacity", "count", 0, "published")
    b.quote("wavelengths", "plcn-channels-per-pair", "count", 0, "published")
    b.quote("wavelength-rate", "plcn-channel-rate", "count", 0, "published")
    b.add("pair-terabytes", n("plcn-trunk-pair-capacity") / 8, "count", 0, "calculation", "plcn-trunk-pair-capacity", scenes=["pair_terabytes"])

    # The way down.
    b.show("depth", "depth", "meter", -2, "calculation", sources=["gebco-2026"])
    b.show("distance", "distance", "kilometer", -1, "calculation", sources=["gebco-2026"])
    b.show("compression", "compression", "count", 0)
    b.quote("daylight-weak", "daylight-significant", "meter", 0, "published")
    b.quote("daylight-gone", "daylight-detected", "meter", 0, "published")
    for key, at in (("buried-from", 1000), ("buried-to", 1500)):
        b.quote(key, "cable-burial-depth", "count", 0, "published", at)
    for key, row, to in (("double-armor-to", 2, 100), ("single-armor-to", 1, 1500), ("no-armor-from", 0, 1000)):
        b.quote(key, f"cable:depthAndBurial.rangesItu.{row}.depth", "meter", 0, "published", to, sources=["itu-g978-2025"], when="2025-05")

    # The cable itself. The report is of 2009.
    of = {"when": "2009"}
    b.quote("sheath", f"{CABLE}.sheath.outerDiameter", "millimeter", 0, "published", **of)
    b.quote("copper", f"{CABLE}.copper.outerDiameter", "millimeter", 1, "published", **of)
    b.quote("tube", f"{CABLE}.tube.outerDiameter", "millimeter", 1, "published", **of)
    b.quote("single-armor", "cable:armored.sa-31.outerDiameter", "millimeter", 0, "published", **of)
    b.quote("double-armor", "cable:armored.da-46.outerDiameter", "millimeter", 0, "published", **of)
    wires = [f"{CABLE}.{ring}.wires.{i}.count" for ring, i in (("wires-inner", 0), ("wires-outer", 0), ("wires-outer", 1))]
    b.add("wires", sum(n(w) for w in wires), "count", 0, "measured", *wires, **of)
    b.quote("fibers", f"{CABLE}.fibers.count", "count", 0, "decision")
    b.quote("fiber", f"{CABLE}.fibers.coatedDiameter", "millimeter", 2, "published", when="read 2026-12-16")
    b.quote("glass", "cable:fiber.claddingDiameter", "millimeter", 3, "published", 125, when="read 2026-12-16", scale=1000)
    b.quote("coin", "cable:comparison.coins.ntd-10.diameter", "millimeter", 0, "published", when="read 2026-12-16")
    hose = "cable:comparison.gardenHose.sizes.0.outer"
    b.quote("hose", hose, "millimeter", 1, "published", sources=["tricoflex-tricogreen"], when="2025-01")
    b.quote("pencil", "cable:comparison.pencil.acrossFlats", "millimeter", 0, "published", when="read 2026-12-16")

    # Light.
    for key, at in (("visible-from", 380), ("visible-to", 700)):
        b.quote(key, "cable:light.visibleLight", "count", 0, "published", at, when="read 2026-12-16")
    for key, band, edge, at in (("band-from", 0, "from", 1530), ("band-to", 1, "to", 1625)):
        b.quote(key, f"cable:light.bands.{band}.{edge}", "count", 0, "published", at, sources=["itu-gsup39-2025"], when="2025-10")
    index = "cable:fiber.groupIndex"
    vacuum = F("299792.458")
    data_sheet = {"sources": ["nist-speed-of-light"], "when": "read 2026-12-16"}
    b.add("vacuum", vacuum, "kilometer-per-second", 0, "published", **data_sheet)
    b.quote("group-index", index, "count", 3, "published", when="read 2026-12-16")
    b.add("glass-speed", vacuum / n(index), "kilometer-per-second", -2, "calculation", index, **data_sheet)
    b.show("round-speed", "fiber_speed", "kilometer-per-second", 0)
    example, rounded = (F(str(b.scene[k])) for k in ("example", "fiber_speed"))
    b.add("time-data-sheet", example * n(index) / vacuum * MILLISECONDS, "millisecond", 1, "calculation", index, scenes=["example"], **data_sheet)
    b.add("time", example / rounded * MILLISECONDS, "millisecond", 0, "calculation", scenes=["example", "fiber_speed"])
    b.add("time-back", 2 * example / rounded * MILLISECONDS, "millisecond", 0, "calculation", scenes=["example", "fiber_speed"])
    b.show("slower", "slower", "count", 0)
    b.quote("symbol", "cable:light.symbolLength", "millimeter", 0, "calculation", when="2025-10")
    for key, at in (("amplifier-from", 70), ("amplifier-to", 100)):
        b.quote(key, "cable:fiber.amplifierSpacing", "count", 0, "published", at, when="2009 and 2021")
    b.quote("amplifier-length", "cable:fiber.amplifierHousing.length", "meter", 0, "published", **of)
    b.quote("amplifier-width", "cable:fiber.amplifierHousing.diameter", "millimeter", 0, "published", **of)

    # All cables.
    b.quote("systems", "stf-systems-operating", "count", 0, "published")
    b.quote("systems-elsewhere", "tg-systems-in-service", "count", 0, "published")
    b.quote("systems-with-length", "stf-length-records", "count", 0, "published")
    b.quote("length", "stf-length-operating", "kilometer", 0, "published")
    b.quote("length-elsewhere", "tg-length-in-service", "count", 1, "published", scale=MILLION)
    b.add("equator", F(str(b.files["statistics"]["calculated"]["equatorKm"])), "kilometer", 0, "calculation", "wgs84-equatorial-radius", sources=["epsg-7030"])
    trips = F(str(b.scene["trips"]))
    assert trips // 1 == round(trips), "the counter gives whole trips"
    b.add("trips", trips // 1, "count", 0, "calculation", "tg-length-in-service", "wgs84-equatorial-radius", scenes=["trips"])
    b.add("trips-reported", n("stf-length-operating") / F(str(b.files["statistics"]["calculated"]["equatorKm"])), "count", 0, "calculation", "stf-length-operating", "wgs84-equatorial-radius")
    # Our own map, as build_cables.py counts it.
    ours = json.loads((ROOT / "src/lib/data/cable-facts.json").read_text())
    b.add("map-systems", ours["cables"], "count", 0, "calculation")
    b.add("map-length", ours["km"], "kilometer", -4, "calculation")
    b.add("map-share", 100 * F(ours["km"]) / n("stf-length-operating"), "percent", 0, "calculation", "stf-length-operating")

    # The longest system.
    b.quote("record", "records:lengths.2africa-complete", "kilometer", 0, "published")
    b.quote("record-core", "records:lengths.2africa-core-2020", "kilometer", 0, "published")
    b.add("record-over-equator", 100 * (n("records:lengths.2africa-complete") / F(str(b.files["records"]["equator"]["value"])) - 1), "percent", 0, "calculation", "records:lengths.2africa-complete", sources=["epsg-7030"])
    b.add("record-more", n("records:lengths.2africa-complete") - F(str(b.files["records"]["equator"]["value"])), "kilometer", 0, "calculation", "records:lengths.2africa-complete", sources=["epsg-7030"])
    b.quote("retired-length", "records:lengths.smw3", "kilometer", 0, "published")
    countries = b.files["records"]["counts2Africa"]
    checked = {"when": b.files["records"]["retrieved"]}
    for key, name in (("countries", "landed"), ("countries-on-map", "landedOnTheMapOfTheConsortium"), ("countries-planned", "planned")):
        b.add(key, countries[name], "count", 0, "calculation", f"records:counts2Africa.{name}", sources=["2africa-site"], **checked)
    b.quote("countries-stated", "records:counts2Africa.published.3", "count", 0, "published", when="2025-11-17")
    b.quote("countries-retired", "records:rivals.smw3.countryCount", "count", 0, "calculation", sources=["smw3-operator"], **checked)

    # Capacity of cables that land in the United States, in terabits per second.
    lit = b.files["traffic"]["series"]["values"]["2025"]
    for i, region in enumerate(("atlantic", "pacific", "americas")):
        b.add(f"lit-{region}", F(str(lit[i])), "count", 0, "published", f"traffic:series.values.2025.{i}", sources=["fcc-capacity-2025"], when="2025-12-31", scale=1000)
        b.quote(f"held-{region}", f"held-{region}-2025", "count", 0, "published", scale=1000)

    assert n("plcn-trunk-pair-capacity") == F(str(b.scene["pair_terabits"])), "the picture shows another capacity"
    b.write()


if __name__ == "__main__":
    main()
