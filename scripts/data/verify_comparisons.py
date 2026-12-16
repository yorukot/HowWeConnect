#!/usr/bin/env python3
"""Recompute every comparison figure from its cited inputs (stdlib only).

Exact rational arithmetic throughout; floats are used only for printing and for
the great-circle distances. Exits nonzero if an assertion or data check fails.

Usage: python3 scripts/data/verify_comparisons.py
"""
import json
import math
import sys
from fractions import Fraction as F
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
failures = []


def check(label, ok, detail=""):
    print(f"  [{'ok' if ok else 'FAIL'}] {label}{' - ' + detail if detail else ''}")
    if not ok:
        failures.append(label)


# --- Inputs (sources: data/sources/*.json) ---------------------------------
DRIVE_MM = F("19.99")            # drive thickness used by the site
EARTH_R = F("6371.0")            # km, volumetric mean radius (NSSDCA)
EARTH_EQ, EARTH_POL = F("6378.137"), F("6356.752")  # km (NSSDCA)
MOON_R = F("1737.4")             # km, volumetric mean radius (NSSDCA)
MOON_D = F("384400")             # km, centre to centre (NASA Space Place; semi-major axis)
MOON_E = F("0.0549")             # orbital eccentricity (NSSDCA)
MOON_PERIGEE, MOON_APOGEE = F(363300), F(405500)    # km, mean values (NSSDCA)
USB_CHAIN = F("525781.25")       # km, supplied claim
LONG_CHAIN = F("4837187.5")      # km, supplied claim


def drives(metres):
    """Exact (fractional) number of drives, and whole drives needed to reach it."""
    n = F(metres) * 1000 / DRIVE_MM
    return n, math.ceil(n)


print("1. Drives stacked at 19.99 mm each")
expected = {2: 101, 20: 1001, 508: 25413, 11_000: 550_276, 400_000: 20_010_006, 2_000_000: 100_050_026}
for metres, want in expected.items():
    exact, whole = drives(metres)
    print(f"  {metres:>9,} m = {float(exact):>18,.3f} drives; {whole:>11,} whole drives reach it")
    check(f"{metres} m", whole == want and whole * DRIVE_MM >= metres * 1000 > (whole - 1) * DRIVE_MM)

print("2. Stack of 10^9 drives")
stack_km = 10**9 * DRIVE_MM / 1_000_000
diam = stack_km / (2 * EARTH_R)
print(f"  height {float(stack_km):,.1f} km = {float(diam):.4f} mean Earth diameters "
      f"({float(stack_km / (2 * EARTH_EQ)):.4f} equatorial); {float(stack_km / MOON_D * 100):.2f}% of the way to the Moon")
check("19,990 km", stack_km == 19990)
check("1.569 Earth diameters", round(float(diam), 3) == 1.569)

print("3. Chains against the mean Earth-Moon distance")
for label, km, want in (("USB chain", USB_CHAIN, 1.3678), ("4,837,187.5 km", LONG_CHAIN, 12.5837)):
    ratio = km / MOON_D
    print(f"  {label}: {float(km):,.2f} km / 384,400 km = {float(ratio):.4f}")
    check(label, round(float(ratio), 4) == want)

print("4. Earth-Moon geometry")
surface = MOON_D - EARTH_R - MOON_R
far_side = MOON_D - EARTH_R + MOON_R
far_side_apogee = MOON_APOGEE - EARTH_R + MOON_R
time_avg = MOON_D * (1 + MOON_E**2 / 2)
print(f"  mean surface to surface {float(surface):,.1f} km; Earth surface to lunar far side {float(far_side):,.1f} km")
print(f"  mean perigee/apogee {int(MOON_PERIGEE):,}/{int(MOON_APOGEE):,} km; time-averaged distance a(1+e^2/2) = {float(time_avg):,.0f} km")
print(f"  USB chain from Earth's near surface ends {float(USB_CHAIN - far_side):,.2f} km beyond the far side "
      f"({float(USB_CHAIN - far_side_apogee):,.2f} km at mean apogee)")
check("surface to surface 376,291.6 km", surface == F("376291.6"))
check("far side at 379,766.4 km", far_side == F("379766.4"))
check("USB chain passes the far side at mean distance", USB_CHAIN > far_side)
check("USB chain passes the far side even at mean apogee", USB_CHAIN > far_side_apogee)
check("mean radius agrees with (2a+b)/3", abs((2 * EARTH_EQ + EARTH_POL) / 3 - EARTH_R) < F("0.02"))

print("5. Building, aircraft and orbit figures")
six_storeys = F("3.3") + F("0.4") + 5 * (F("2.7") + F("0.4"))   # NSW ADG: ceiling + 0.4 m per floor
print(f"  6 storeys = {float(six_storeys)} m to roof level; {float(20 - six_storeys):.1f} m parapet/rooftop makes 20 m")
check("6 storeys fit in 20 m", 19 < six_storeys < 20)
levels = [F("4.2"), F("8.4"), 4 * F("6.3"), 84 * F("4.2"), 5 * F("3.4"), 4 * F("5.8"), F("7.2"), F("10")]
check("Taipei 101 storey heights sum to the 448.0 m roof", sum(levels) == 448, f"{float(sum(levels))} m")
check("448.0 m roof + 60 m spire = 508 m", sum(levels) + 60 == 508)
module_base = sum(levels[:3]) + 19 * F("4.2")
check("eight 33.6 m modules span 117.6-386.4 m", module_base == F("117.6") and module_base + 8 * 8 * F("4.2") == F("386.4"))
fl360_km = 36000 * F("0.3048") / 1000
check("FL360 is about 11 km", abs(fl360_km - 11) < F("0.05"), f"{float(fl360_km):.3f} km")
n = 15.49886674 * 2 * math.pi / 86400                            # rad/s, CelesTrak TLE, epoch 2026-12-15
iss_alt = (398600.4418 / n**2) ** (1 / 3) - float(EARTH_R)
check("ISS mean altitude lies in NASA's 370-460 km range", 370 < iss_alt < 460, f"{iss_alt:.1f} km")
geo = (398600.4418 * (86164.0905 / (2 * math.pi)) ** 2) ** (1 / 3) - float(EARTH_EQ)
check("GEO altitude", abs(geo - 35786) < 1, f"{geo:,.1f} km above the equator")


print("6. Data files")
for name, keys, low in (("network-hubs.json", {"city", "country", "lat", "lon", "note", "sourceUrl"}, 40),):
    rows = json.loads((ROOT / "data/raw" / name).read_text(encoding="utf-8"))
    check(f"{name}: {len(rows)} rows with the agreed keys", len(rows) >= low and all(set(r) == keys for r in rows))
    check(f"{name}: coordinates in range", all(-90 <= p["lat"] <= 90 and -180 <= p["lon"] <= 180 for p in rows))

SOURCE_KEYS = {"id", "title", "publisher", "url", "published", "retrieved", "locator", "values", "definition",
               "license", "redistributable", "limitations", "verifiedBy"}
ids = []
for name in ("physical-comparisons.json", "astronomy.json", "geographic-data.json"):
    rows = json.loads((ROOT / "data/sources" / name).read_text(encoding="utf-8"))
    ids += [r["id"] for r in rows]
    check(f"{name}: {len(rows)} sources with the agreed keys",
          all(set(r) == SOURCE_KEYS and r["verifiedBy"] in ("read on page", "search snippet", "secondary source")
              and all(set(v) == {"quantity", "value", "unit", "note"} for v in r["values"]) for r in rows))
check("source ids are unique", len(ids) == len(set(ids)))

print(f"\n{'FAILED: ' + '; '.join(failures) if failures else 'All checks passed.'}")
sys.exit(1 if failures else 0)
