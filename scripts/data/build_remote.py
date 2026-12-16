"""Builds the numbers that the notes on "Beyond the reach of cables" print, from the published records.

Four kinds of number are kept apart: measured by somebody independent, advertised by a provider,
calculated by us from geometry, and chosen by us for teaching. Reads data/raw/remote and
data/calculations/scenes.json, writes src/lib/data/remote.json. No network access. Run it again
after a change of the pictures (first node scripts/data/measure_scenes.mjs).
Run:  python3 scripts/data/build_remote.py
"""

from fractions import Fraction as F

from figures import Book

READ = {"when": "read 2026-12-16"}


def main():
    b = Book("remote")
    n = b.number

    # The aircraft and what is in it.
    b.show("altitude", "flight_altitude", "meter", -1)
    b.quote("aircraft-length", "shapes:dimensions.length of the fuselage", "meter", 0, "decision")
    b.quote("radome-length", "aircraft:model.steered-antenna.parts.radome.size.0", "meter", 1, "decision", scale=1000)
    b.quote("radome-height", "aircraft:model.steered-antenna.parts.radome.size.1", "meter", 1, "decision", scale=1000)

    # Towers for aircraft.
    for key, at in (("cell-from", 70), ("cell-to", 150)):
        b.quote(key, "atg-cell", "count", 0, "published", at)
    b.show("tower-reach", "tower_reach", "kilometer", 0)
    b.show("tower-horizon", "tower_horizon", "kilometer", -1, "calculation")

    # Satellites.
    b.quote("high-altitude", "geo-altitude", "kilometer", 0, "published", **READ)
    b.show("high-distance", "high_distance", "kilometer", -2, "calculation")
    b.show("low-altitude", "low_altitude", "kilometer", 0)
    b.show("low-tilt", "low_tilt", "count", 0)
    b.quote("low-limit", "low-upper-limit", "kilometer", 0, "published", **READ)
    for key, at in (("low-from", 460), ("low-to", 1220)):
        b.quote(key, "low-in-use-2026", "kilometer", 0, "measured", at)
    b.add("low-bridge", 2 * n("footprint-480-25", 841), "kilometer", -2, "calculation", "footprint-480-25", scenes=["low_altitude", "lowest_elevation"])
    b.quote("low-pass", "footprint-480-25", "count", 0, "calculation", 4, scenes=["low_altitude", "lowest_elevation"])
    for key, at in (("dish-from", 11), ("dish-to", 13)):
        b.quote(key, "satellites:model.geostationaryGroundStation.parts.0", "count", 0, "published", at, **READ)
    b.show("gateway-distance", "gateway_distance", "kilometer", -2, "calculation")
    b.show("lapse", "lapse", "count", 0)

    # Delay.
    b.show("high-time", "high_ms", "millisecond", 0, "calculation", sources=["bipm-metre"])
    b.show("low-time", "low_ms", "millisecond", 1, "calculation", sources=["bipm-metre"])
    b.show("high-way", "high_km", "kilometer", -2, "calculation")
    b.show("low-way", "low_km", "kilometer", -1, "calculation")
    b.add("way-ratio", F(str(b.scene["high_km"])) / F(str(b.scene["low_km"])), "count", -1, "calculation", scenes=["high_km", "low_km"])
    b.show("slowed", "slowed", "count", 0)
    b.quote("low-air", "low-air-measured", "millisecond", 0, "measured")
    for key, at in (("other-air-from", 667), ("other-air-to", 839)):
        b.quote(key, "other-air-measured", "count", 0, "measured", at)
    b.quote("high-ground", "geo-ground-measured", "millisecond", 1, "measured")
    b.quote("low-ground", "low-ground-measured", "millisecond", 0, "measured", 56)
    b.quote("new-connection", "several-round-trips", "count", 1, "calculation", "2.8")
    b.add("exchange", b.number("several-round-trips", "2.8") * 1000 / 4, "millisecond", 0, "decision", "several-round-trips")

    # Capacity.
    b.show("capacity", "capacity", "count", 0)
    b.show("passengers", "passengers", "count", 0)
    for active in (1, 10, 50, 100, 200):
        b.show(f"share-{active}", f"share_{active}", "count", 0, "calculation")
    for key, name in (("device-low", "low-one-device"), ("device-high", "geo-one-device"), ("device-towers", "towers-one-device")):
        b.quote(key, name, "count", 0, "measured")
    b.quote("claim", "airline-claim", "count", 0, "advertised")
    for key, at in (("antenna-from", 100), ("antenna-to", 250)):
        b.quote(key, "per-antenna", "count", 0, "advertised", at)

    # The ship, the cabin and the station.
    b.quote("ship-coast", "ship-coast", "kilometer", 0, "calculation")
    b.quote("ship-length", "ships:model.Length overall", "meter", 0, "published", when="2004")
    b.quote("cabin-height", "homes:position.elevationM", "meter", -1, "decision")
    b.quote("cabin-building", "homes:position.note", "kilometer", 0, "calculation", 23, sources=["bc-data-catalogue"])
    for key, name in (("cabin-internet", "net-any"), ("cabin-mobile", "net-mobile"), ("cabin-fiber", "net-fibre")):
        b.quote(key, name, "kilometer", 0, "calculation")
    for key, at in (("power-from", 75), ("power-to", 100)):
        b.quote(key, "terminal-power", "count", 0, "advertised", at, **READ)
    b.quote("station-sky", "geo-station", "count", 1, "calculation")
    b.quote("station-coast", "antarctica:position.note", "kilometer", 0, "calculation", 32)
    b.quote("tilt-limit", "low-53", "count", 1, "calculation", scenes=["low_altitude", "low_tilt"])
    b.quote("high-limit", "geo-latitude-limit", "count", 0, "calculation", "81.3")
    b.add("uncovered", 312, "count", 0, "published", "antarctica:beyondCables.items.3.what", sources=["itu-coverage-2025"], when="2025")
    b.add("uncovered-share", 4, "percent", 0, "published", "antarctica:beyondCables.items.3.what", sources=["itu-coverage-2025"], when="2025")

    s = b.scene
    assert n("geo-altitude") == F(str(s["high_altitude"])) and s["lowest_elevation"] == 25, "the picture uses another orbit than the record"
    b.write()


if __name__ == "__main__":
    main()
