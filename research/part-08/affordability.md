# Can you afford it?

Checked on 2026-12-17. Values: `data/processed/part-08/affordability/income-groups.csv`. Source records, named in square brackets: `data/sources/part08-affordability.json`. Build: `scripts/part-08/prepare_affordability.py`.

## Result

**ITU's latest figures are those of Facts and Figures 2026** [itu-ff2026-affordability]. They give the median price of a standard plan as a share of average income. The four values in SPEC §10.4 are correct for 2026. We read them again in the report; we did not copy them from SPEC.

Data-only mobile broadband basket (at least 5 GB a month), median price as a percent of monthly GNI per capita:

| Income group | 2026 | 2025 | Units of 1,000 (2026) | Times high-income |
|---|---:|---:|---:|---:|
| High-income | 0.4 | 0.4 | 4 | 1 |
| Upper-middle-income | 1.2 | 1.4 | 12 | 3 |
| Lower-middle-income | 2.8 | 3.1 | 28 | 7 |
| Low-income | 8.0 | 8.8 | 80 | 20 |
| World | 1.2 | 1.3 | 12 | 3 |

Fixed broadband basket (at least 5 GB a month, at least 256 kbit/s), same unit:

| Income group | 2026 | 2025 | Units of 1,000 (2026) | Times high-income |
|---|---:|---:|---:|---:|
| High-income | 0.9 | 1.0 | 9 | 1 |
| Upper-middle-income | 2.5 | 2.6 | 25 | 2.8 |
| Lower-middle-income | 6.2 | 7.2 | 62 | 6.9 |
| Low-income | 25.3 | 28.0 | 253 | 28 |
| World | 2.3 | 2.5 | 23 | 2.6 |

**"Twenty times" is supported, as "about twenty times".** 8.0 / 0.4 = 20. ITU writes the same: "Subscribers in low-income economies spend about 20 times as much" (p. 19). The printed values are rounded to 0.1. Rounding alone allows anything from 17.7 (7.95 / 0.45) to 23.0 (8.05 / 0.35). So write "about twenty times", never "exactly".

## The 1,000-unit picture (SPEC §10.5)

1,000 units = one month of average income per person (GNI per capita / 12). One unit = 0.1 percent.

| On screen | Mobile plan takes |
|---|---:|
| High-income economies | 4 units |
| Upper-middle-income | 12 units |
| Lower-middle-income | 28 units |
| Low-income economies | 80 units |
| Target line (2 percent) | 20 units |

Calculation: units = percent × 10. All four are whole numbers, so nothing is rounded for the picture.

Suggested copy:

> The same basic mobile plan costs about twenty times more of the average income in low-income countries than in high-income ones.

Label beside it: "Median for each group of countries, 2026. Average income = GNI per capita. Source: ITU."

The target line is honest to draw: low-income (80) and lower-middle-income (28) are above it, the other two below. A fixed-broadband version would need 253 units in low-income economies, a quarter of the whole block. ITU says it in words: "more than one quarter of the average income".

## What the numbers are

- **The plan.** For each economy ITU takes the cheapest published, non-promotional data-only offer of the operator with the largest market share: 3G or better, at least 5 GB a month. Prices in effect in February/March 2026 (pp. 18, 33-34).
- **The income.** GNI per capita in local currency, World Bank, latest year (2025 or 2024), retrieved July 2026 (p. 34). It is national income divided by everyone, children included. It is not a wage.
- **The groups.** "Country groupings by income are those used in the World Bank classification, 2026 July release" (note 1, p. 2). That is FY2027.
- **The median.** Over the 202 economies (mobile) and 192 (fixed) with data for both 2025 and 2026 (p. 33). The group sizes are not printed.
- **Kind.** Calculated by ITU from published offers and estimated national income.

## The 2 percent target

- ITU: "The universal and meaningful connectivity target for affordability is two per cent of GNI per capita." In 2026, 138 of 202 economies meet it for the mobile basket, 91 of 192 for the fixed basket (p. 19).
- Broadband Commission, Target 2: "By 2025, entry-level broadband services should be made affordable in low- and middle-income countries at less than 2% of monthly Gross National Income (GNI) per capita" [broadband-commission-target-2]. The date has passed.
- LDCs: 6.1 percent, still three times the target. LLDCs (1.7) and SIDS (1.9) met it for the first time.

## Cross-check

ITU's December 2025 country file [itu-ipb-2008-2025] gives 2025 mobile medians with two decimals: high 0.43, upper-middle 1.31, lower-middle 3.05, low 9.42, world 1.38. They differ from the 2025 column above because that file uses the income groups of 2025 and all economies with 2025 data, not the July 2026 groups and the 202 economies with both years. Same direction, same size: about 20 times between low and high.

## Country values

- ITU promised country-level 2026 data "by December 2026". On 2026-12-17 the ICT prices page still offered 2025 only. The country file of 2025 [itu-ipb-2025-baskets] has every economy's plan, price in USD and PPP dollars, and share of GNI.
- Taiwan is in that file (Chunghwa Telecom, 5 GB, LTE, USD 16.20) but without a share of GNI: the World Bank publishes no GNI for Taiwan.
- The ITU DataHub (datahub.itu.int) answered 403 and was not used.

## Licences

- Facts and Figures 2026 (PDF): CC BY-NC-SA 3.0 IGO. The group medians may be shown with credit to ITU, non-commercially, without the ITU logo.
- The ITU price files (xlsx) state no licence, and the ITU website default is all rights reserved. Single values may be cited as facts with credit. Do not ship the files. Shipping all ~200 country values as a map layer is more than citing a fact; it needs a decision, or ITU's permission.
- Broadband Commission page: all rights reserved; we cite one sentence.

## What the narrative must not say

- Not "people in low-income countries spend 8 percent of their income on the Internet". The figure is the price of one plan against average national income. It is not spending, and not a household budget.
- Not "the same Internet". The basket has the same minimum (5 GB), but the plans differ. In ITU's 2025 file the cheapest qualifying plan gives at most 5.5 GB in 74 of 216 economies, 7 GB at the median, up to 500 GB, or no limit (Finland). Speed and coverage differ too. "The same basic plan" is fair; "the same Internet" is not.
- Not "average": the values are medians across countries. ITU's text says "on average"; ours should not.
- Not a wage: GNI per capita is not what a worker earns. For working time see [wages.md](wages.md).
