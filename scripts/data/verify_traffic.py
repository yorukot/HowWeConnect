#!/usr/bin/env python3
"""Recompute the Internet-traffic figures used on the site.

Exact integer / Fraction arithmetic only; floats never enter a calculation.
Sources: data/sources/internet-traffic.json. Notes: research/internet-traffic/README.md.
Exits nonzero if a check fails (explicit checks, so `python -O` cannot skip them).
"""
import sys
from fractions import Fraction as F

GB, TB, EB, ZB = 10**9, 10**12, 10**18, 10**21  # ITU Handbook: decimal prefixes
SECONDS_2026 = 365 * 24 * 60 * 60  # 2026 is not a leap year

# ITU Facts and Figures 2026: rounded values in the text (ZB)
FIXED_ZB, MOBILE_ZB = F("7.5"), F("1.7")
# ITU aggregates workbook, Nov 2026 edition: world, EB, one decimal
FIXED_EB = {2021: F("3976.6"), 2025: F("6606.4"), 2026: F("7508.8")}
MOBILE_EB = {2021: F("751.2"), 2025: F("1487.1"), 2026: F("1732.8")}
# Same workbook, world, GB per subscription per YEAR, 2026
FIXED_GB_SUB, MOBILE_GB_SUB = F("4312.9"), F("199.1")
# ITU aggregates workbook, Nov 2025 edition: its estimate for 2025 (EB)
FF25_FIXED_2025, FF25_MOBILE_2025 = F("7327.3"), F("1502.4")

failures = []


def check(label, ok):
    print(f"  [{'ok' if ok else 'FAIL'}] {label}")
    if not ok:
        failures.append(label)


def dec(x, places=2):
    """Exact decimal string of a nonnegative Fraction, rounded half-up."""
    n = (F(x) * 10**places + F(1, 2)).__floor__()
    whole, frac = divmod(n, 10**places)
    return f"{whole:,}" + (f".{frac:0{places}d}" if places else "")


def signed_pct(new, old):
    change = (new - old) / old * 100
    return ("-" if change < 0 else "+") + dec(abs(change)) + "%"


def rates(label, total_bytes):
    per_s = F(total_bytes) / SECONDS_2026
    print(f"\n{label}: {total_bytes:,} bytes/year")
    print(f"  {dec(per_s, 0)} bytes/s")
    print(f"  {dec(per_s / TB)} TB/s = {dec(per_s / GB)} GB/s = {dec(per_s * 8 / TB)} Tbit/s")
    print(f"  1 TB drives filled:   {dec(per_s / TB)} per second, {dec(F(total_bytes, TB), 0)} per year")
    print(f"  128 GB drives filled: {dec(per_s / (128 * GB))} per second, {dec(F(total_bytes, 128 * GB), 0)} per year")
    return per_s


headline = (FIXED_ZB + MOBILE_ZB) * ZB
unrounded = (FIXED_EB[2026] + MOBILE_EB[2026]) * EB
for total in (headline, unrounded):
    if total.denominator != 1:
        sys.exit("byte totals must be whole numbers")
per_s = rates("Headline, 7.5 ZB + 1.7 ZB", int(headline))
rates("Unrounded, 7508.8 EB + 1732.8 EB", int(unrounded))

print("\nRounding envelope of the sum (7.45-7.55 ZB plus 1.65-1.75 ZB):")
lo, hi = F("9.1") * ZB, F("9.3") * ZB
print(f"  9.1-9.3 ZB = {dec(lo / SECONDS_2026 / TB)}-{dec(hi / SECONDS_2026 / TB)} TB/s")

ff25 = FF25_FIXED_2025 + FF25_MOBILE_2025
ff26 = FIXED_EB[2025] + MOBILE_EB[2025]
print("\nITU estimate for 2025, Nov 2025 edition -> Nov 2026 edition:")
print(f"  fixed  {dec(FF25_FIXED_2025, 1)} -> {dec(FIXED_EB[2025], 1)} EB ({signed_pct(FIXED_EB[2025], FF25_FIXED_2025)})")
print(f"  mobile {dec(FF25_MOBILE_2025, 1)} -> {dec(MOBILE_EB[2025], 1)} EB ({signed_pct(MOBILE_EB[2025], FF25_MOBILE_2025)})")
print(f"  total  {dec(ff25, 1)} -> {dec(ff26, 1)} EB ({signed_pct(ff26, ff25)})")

print("\nChecks:")
check("seconds in 2026 = 31,536,000", SECONDS_2026 == 31_536_000)
check("headline = 9.2e21 bytes exactly", headline == 92 * 10**20)
check("unrounded sum = 9241.6 EB", unrounded == F("9241.6") * EB)
check("unrounded fixed, mobile and sum round to 7.5, 1.7 and 9.2 ZB",
      [dec(x / 1000, 1) for x in (FIXED_EB[2026], MOBILE_EB[2026], unrounded / EB)] == ["7.5", "1.7", "9.2"])
check("headline rate is exactly 9.2e21/31,536,000 bytes/s", per_s * SECONDS_2026 == 92 * 10**20)
check("headline rate rounds to 291.73 TB/s", dec(per_s / TB) == "291.73")
check("headline rate rounds to 291,730.09 GB/s", dec(per_s / GB) == "291,730.09")
check("headline rate fills 2,279.14 drives of 128 GB per second", dec(per_s / (128 * GB)) == "2,279.14")
check("annual GB/subscription / 12 gives ITU's monthly 359 and 16.6 GB (so values are full-year)",
      dec(FIXED_GB_SUB / 12, 0) == "359" and dec(MOBILE_GB_SUB / 12, 1) == "16.6")


def cagr_rounds_to(series, pct):
    """True if the 2021-2026 CAGR rounds to pct (one decimal), tested without roots."""
    ratio, half = series[2026] / series[2021], F("0.05")
    return (1 + (F(pct) - half) / 100) ** 5 <= ratio < (1 + (F(pct) + half) / 100) ** 5


check("2021-2026 growth matches ITU's 13.6% fixed and 18.2% mobile",
      cagr_rounds_to(FIXED_EB, "13.6") and cagr_rounds_to(MOBILE_EB, "18.2"))

if failures:
    sys.exit(f"{len(failures)} check(s) failed")
print("All checks passed.")
