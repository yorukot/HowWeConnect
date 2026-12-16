#!/usr/bin/env python3
"""Recompute every storage-device figure with exact arithmetic.

Standard library only. All lengths are held as integers in micrometres (um) or
as Fractions, so no result depends on floating point. Prints the results and
exits with status 1 if any assertion fails.

Run: python3 scripts/data/verify_storage.py
"""

from __future__ import annotations

import sys
from fractions import Fraction as F

# --- Units (SI decimal prefixes, as both vendors use them for capacity) -----
GB = 10**9
TB = 10**12
ZB = 10**21
UM_PER_MM = 1_000
UM_PER_M = 1_000_000
UM_PER_KM = 1_000_000_000

# --- Vendor dimensions, in micrometres --------------------------------------
HDD_HEIGHT_DATASHEET = 19_990  # ST1000DM010 data sheets DS1900.x and DS2131.2 (max)
HDD_HEIGHT_MANUAL_C = 20_170  # product manual 100804187 Rev. C (max)
HDD_HEIGHT_MANUAL_H = 20_200  # product manual 100804187 Rev. D to H (max)
HDD_DEPTH = 146_990
HDD_WIDTH = 101_600
HDD_SECTORS = 1_953_525_168
HDD_SECTOR_BYTES = 512
USB_LENGTH = 67_300  # Kingston DTX data sheet, cap on, loop included
USB_CAPACITY = 128 * GB

MULTIPLIER = F(92, 10)  # the 9.2x versions

failures: list[str] = []


def check(label: str, actual, expected) -> None:
    ok = actual == expected
    print(f"  [{'ok' if ok else 'FAIL'}] {label}: {show(actual)}")
    if not ok:
        failures.append(f"{label}: got {actual}, expected {expected}")


def show(value) -> str:
    if isinstance(value, bool):
        return str(value)
    if isinstance(value, int):
        return f"{value:,}"
    if isinstance(value, F):
        if value.denominator == 1:
            return f"{value.numerator:,}"
        return f"{float(value):,.6f} (exactly {value.numerator}/{value.denominator})"
    return str(value)


def ceil_div(a: int, b: int) -> int:
    return -(-a // b)


def km(um: int | F) -> F:
    return F(um) / UM_PER_KM


def main() -> int:
    print("1. Drive counts")
    drives = F(ZB, TB)
    check("1 ZB / 1 TB (drives)", drives, F(10**9))
    sticks = F(ZB, USB_CAPACITY)
    check("1 ZB / 128 GB (USB drives)", sticks, F(7_812_500_000))

    print("\n2. Capacity of one ST1000DM010")
    real_bytes = HDD_SECTORS * HDD_SECTOR_BYTES
    check("guaranteed sectors x 512 B (bytes)", real_bytes, 1_000_204_886_016)
    check("surplus over 10^12 B (bytes)", real_bytes - TB, 204_886_016)
    fewest = 999_795_156
    check("drives for 1 ZB at the guaranteed byte count", ceil_div(ZB, real_bytes), fewest)
    check("that count holds 1 ZB and one drive fewer does not",
          (fewest - 1) * real_bytes < ZB <= fewest * real_bytes, True)

    print("\n3. Stack of 10^9 drives, lying flat")
    check("at 19.99 mm (km)", km(HDD_HEIGHT_DATASHEET * int(drives)), F(19_990))
    check("at 20.17 mm, manual Rev. C (km)", km(HDD_HEIGHT_MANUAL_C * int(drives)), F(20_170))
    check("at 20.20 mm, manual Rev. H (km)", km(HDD_HEIGHT_MANUAL_H * int(drives)), F(20_200))
    spread = F(HDD_HEIGHT_MANUAL_H - HDD_HEIGHT_DATASHEET, HDD_HEIGHT_DATASHEET)
    check("20.20 mm relative to 19.99 mm (fraction)", spread, F(21, 1999))

    print("\n4. Drives needed to reach a height (rounded up to a whole drive)")
    targets = [
        # name, metres, expected at 19.99 mm, expected at 20.20 mm
        ("508 m", 508, 25_413, 25_149),
        ("11 km", 11_000, 550_276, 544_555),
        ("400 km", 400_000, 20_010_006, 19_801_981),
        ("2,000 km", 2_000_000, 100_050_026, 99_009_901),
    ]
    for name, metres, want_ds, want_man in targets:
        um = metres * UM_PER_M
        check(f"{name} at 19.99 mm", ceil_div(um, HDD_HEIGHT_DATASHEET), want_ds)
        check(f"{name} at 20.20 mm", ceil_div(um, HDD_HEIGHT_MANUAL_H), want_man)

    print("\n5. Chain of 128 GB USB drives, end to end")
    check("7,812,500,000 x 67.3 mm (km)", km(USB_LENGTH * int(sticks)), F(525_781_250, 1000))

    print("\n6. The 9.2x versions")
    drives92 = drives * MULTIPLIER
    check("drives", drives92, F(9_200_000_000))
    check("stack at 19.99 mm (km)", km(HDD_HEIGHT_DATASHEET * drives92), F(183_908))
    check("stack at 20.20 mm (km)", km(HDD_HEIGHT_MANUAL_H * drives92), F(185_840))
    sticks92 = sticks * MULTIPLIER
    check("USB drives", sticks92, F(71_875_000_000))
    check("chain at 67.3 mm (km)", km(USB_LENGTH * sticks92), F(4_837_187_500, 1000))

    print("\n7. Geometry cross-checks (um)")
    check("5.787 in to um, rounded", round(F(5787, 1000) * 25_400), HDD_DEPTH)
    check("0.787 in to um, rounded to 10", round(F(787, 1000) * 2_540) * 10, HDD_HEIGHT_DATASHEET)
    check("1.122 in to um, rounded to 10 (manual prints 30.99 mm)",
          round(F(1122, 1000) * 2_540) * 10, 28_500)
    check("0.783 in to um, rounded to 10 (manual Fig. 6 prints 19.99 mm)",
          round(F(783, 1000) * 2_540) * 10, 19_890)
    # SATA plug: datum B centre is 20.68 mm from the drive centreline.
    blade_near_edge = F(HDD_WIDTH, 2) - 20_680 - F(33_390, 2)
    check("drive edge to power blade edge", blade_near_edge, F(13_425))
    check("power blade width", F(33_390, 2) + 5_080 - F(2_410, 2), F(20_570))
    check("signal blade width", F(33_390, 2) - 5_080 - F(2_410, 2), F(10_410))
    check("power contacts P1 to P15 span", 14 * 1_270, 17_780)
    check("signal contacts S1 to S7 span", 6 * 1_270, 7_620)
    check("bottom hole to rear edge via SATA datum C", 36_380 + 4_900, 41_280)
    check("side hole to rear edge via SATA datum C", 23_600 + 4_900, 28_500)
    check("bottom holes: edge + spacing + edge", 3_175 + 95_250 + 3_175, HDD_WIDTH)

    print()
    if failures:
        print(f"{len(failures)} assertion(s) failed:")
        for line in failures:
            print("  -", line)
        return 1
    print("All assertions passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
