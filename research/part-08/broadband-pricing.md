# What a standard Internet package costs: the ITU ICT Price Baskets

Checked on 2026-12-17. Sources, named in [brackets]: `data/sources/part08-pricing.json`; the two ITU workbooks [itu-ipb-2008-2025, itu-ipb-2025-baskets] are recorded by Agent D in `data/sources/part08-affordability.json`. Program: `scripts/part-08/prepare_pricing.py`. Results: `data/processed/part-08/pricing/itu-baskets.csv` (2025, one row per economy and basket), `itu-baskets-series.csv` (2008–2025), `itu-basket-codes.csv`, `itu-basket-medians.csv`.

## Result

**The latest country release is for 2025.** ITU's price page still offered "New 2025 ICT price statistics" on 2026-12-17 [itu-ictprices-page-2026-12-17]. Facts and Figures 2026 already gives some medians for 2026, but says that country data for 2026 "will be released by December 2026" [itu-ff2026-affordability-page]. It was not out when we looked. The ITU DataHub refused our program (HTTP 403), so we could not check it there.

**Use the 2025 country values. Do not mix them with the 2026 medians of Facts and Figures.** The 2026 report says the world median of the mobile basket fell "from 1.3 to 1.2 per cent" of income; the 2025 file gives 1.38 for 2025. Revised income data or a different set of economies may explain this. ITU does not say which.

**USD 10 is exactly the world median price of the mobile basket in 2025.** Of the 217 economies with a 2025 price in USD, 106 charge less for 5 GB of mobile data, 3 exactly USD 10.00 and 108 more [itu-ipb-2008-2025, sheet `medians`; counted in the country sheet by the verifier, 2026-12-17]. (The median share of GNI, 1.38 percent, is over the 206 economies with a GNI value; over those 206 the USD median would be 9.63.) That is a fair anchor for "What can $10 buy?".

| 2025, median of the economies in the group | Mobile data, 5 GB: USD | percent of monthly GNI per capita | Fixed broadband, 5 GB: USD | percent of monthly GNI per capita |
|---|---:|---:|---:|---:|
| World | 10.00 | 1.38 | 23.97 | 2.53 |
| High income | 15.73 | 0.43 | 40.26 | 1.00 |
| Upper-middle income | 8.68 | 1.31 | 17.27 | 2.62 |
| Lower-middle income | 6.42 | 3.05 | 13.90 | 5.60 |
| Low income | 5.87 | 9.42 | 23.07 | 29.91 |

ITU's own medians, World Bank income groups of 2025. ITU warns that annual medians cover the economies with data in that year and are not for comparing years. Agent D works on affordability by income group; the 2026 values belong in `affordability.md`.

**The cheapest package in dollars is often the dearest in income.** A low-income economy pays a lower median dollar price for mobile data than a high-income one, but 22 times the share of income.

## What a basket is

ITU price baskets are "internationally comparable units of ICT services" [itu-ictprices-page-2026-12-17]. The rules changed in 2025 [itu-ipb-manual-2025]:

| Basket, 2025 rules | What ITU prices |
|---|---|
| Data-only mobile broadband, 5 GB | The cheapest plan of the operator with the most mobile subscriptions, 3G or newer, at least 5 GB in 30 days or four weeks, prepaid or postpaid (p. 13). Was 2 GB in 2021–2024 and 1.5 GB in 2018–2020. |
| Fixed broadband, 5 GB | The cheapest monthly plan of the provider with the most fixed-broadband subscriptions, at least 5 GB a month and an advertised 256 kbit/s, on the technology with most subscriptions (p. 20). |
| Mobile data and voice, low | 70 minutes, 50 SMS, 1 GB |
| Mobile data and voice, high | 140 minutes, 20 SMS, 5 GB |

Rules that matter for any comparison (manual pp. 13–21):

- **The cheapest plan that reaches the threshold**, not a typical plan. Japan's mobile basket is a 6 GB plan; Singapore's has 50 GB with 500 minutes. The allowance column of `itu-baskets.csv` shows what the chosen plan really gives.
- Prices include all taxes. Promotions, discounts for some groups, night-time data and zero-rated apps do not count. Data at less than 256 kbit/s does not count.
- Shorter plans are bought as often as needed to cover 30 days or four weeks.
- Fixed: the regular price after any first-year discount; a 12-month commitment if there is a choice. **Installation is collected but not in the price.** The file gives it as a percentage of the monthly fee. Modem rental is excluded.
- Fixed plans without a cap are entered with the basket's 5 GB and a note. So a cap of 5 GB in the file can mean a real cap or no cap. We mark these.
- USD: IMF or UN exchange rates. PPP: World Bank, private consumption. Income: GNI per capita of the World Bank, of 2024 or the last year available. The prices reflect the market in February–March 2025 [itu-ipb-2025-baskets].

## Fixed broadband: keep unlike plans apart

The fixed basket is the cheapest plan above 5 GB. Its speed is whatever that plan has. In 2025 the median advertised speed of the chosen plan was 100 Mbit/s in high-income economies and 5 Mbit/s in low-income ones (206 economies with a speed). So the price of the "same" basket buys very different service.

| 2025 | Provider | Technology | Advertised download, Mbit/s | Cap | USD/month | PPP$ | % of monthly GNI p.c. | Installation, % of monthly fee |
|---|---|---|---:|---|---:|---:|---:|---:|
| Singapore | Singtel | FTTH | 10,240 | none | 58.58 | 75.81 | 0.93 | 77 |
| Japan | NTT Communications | FTTH | 1,000 | none | 28.85 | 43.48 | 1.01 | 575 |
| Brazil | Claro | FTTH | 350 | "5 GB": throttled after 5 GB | 17.09 | 39.57 | 2.23 | 541 |
| Thailand | AIS | FTTH | 300 | none | 15.72 | 48.78 | 2.54 | 0 |
| United States | Spectrum | Cable | 100 | none | 54.44 | 54.44 | 0.76 | 55 |
| Mexico | Telmex | FTTH | 80 | none | 17.09 | 31.77 | 1.67 | 458 |
| India | Reliance Jio | FTTH | 30 | none | 5.43 | 23.66 | 2.51 | 0 |
| South Africa | Telkom | Fibre | 20 | none | 17.03 | 40.90 | 3.36 | 0 |
| Germany | Telekom | VDSL | 16 | none | 34.65 | 45.50 | 0.74 | 212 |
| Taiwan | Chunghwa Telecom | DSL, FTTH | 16 | none | 20.10 | n.a. | n.a. | 231 |
| Nigeria | ipNX | FTTH | 15 | none | 9.75 | 55.87 | 15.47 | 304 |
| Kenya | Safaricom | Fibre | 15 | none | 23.19 | 67.56 | 12.29 | 100 |
| Ethiopia | Ethio Telecom | FTTH | 5 | none | 5.52 | 28.54 | 12.41 | 0 |
| Uganda | Roke Telkom | Fixed wireless | 5 | none | 30.45 | 84.48 | 33.98 | 446 |

All values: [itu-ipb-2008-2025] for price, [itu-ipb-2025-baskets] for the plan. Taxes are included, at the rate ITU records (5 percent in Taiwan, 31 in Kenya).

What this table shows and what it does not:

- Singapore's 10 Gbit/s plan and Germany's 16 Mbit/s plan are both "the cheapest plan above 5 GB". They are not the same service. Compare them within a group: `fixed_comparability_group` sorts each plan by advertised speed (under 10, 10–99, 100 Mbit/s or more) and cap.
- Advertised speed is not measured speed. Measured speeds are Agent B's.
- The contract length is not in the file. ITU's rule prefers 12 months; notes mention longer ones only sometimes.
- Installation can cost several months of fees (Japan 5.75 months, Brazil 5.4), or nothing (India, Thailand, South Africa). It is not in the monthly price.
- Taiwan has prices but no PPP rate and no income from the World Bank, so ITU gives no affordability for Taiwan. This holds for all four baskets. Missing is not zero.

## Mobile data, 5 GB, for the same countries

| 2025 | Operator | Allowance of the chosen plan, GB | USD | PPP$ | % of monthly GNI p.c. |
|---|---|---:|---:|---:|---:|
| Nigeria | MTN | 5 | 0.99 | 5.65 | 1.56 |
| India | Reliance Jio | 10 | 2.02 | 8.80 | 0.93 |
| Ethiopia | Ethio Telecom | 5 | 2.13 | 11.02 | 4.79 |
| Thailand | True Move H | 10 | 3.77 | 11.69 | 0.61 |
| Brazil | Vivo | 10 | 4.96 | 11.49 | 0.65 |
| Uganda | MTN Uganda | 7.5 | 5.44 | 15.09 | 6.07 |
| South Africa | Vodacom | 5 | 6.43 | 15.45 | 1.27 |
| Kenya | Safaricom | 5 | 7.73 | 22.53 | 4.10 |
| Germany | Telefónica Germany | 5 | 10.51 | 13.80 | 0.22 |
| Singapore | Singtel | 50 | 11.12 | 14.39 | 0.18 |
| Mexico | Telcel | 5 | 12.19 | 22.67 | 1.19 |
| Taiwan | Chunghwa Telecom | 5 | 16.20 | n.a. | n.a. |
| Japan | NTT Docomo | 6 | 18.54 | 27.94 | 0.65 |
| United States | Verizon | 5 | 43.52 | 43.52 | 0.61 |

Nigeria's mobile basket costs less than USD 1 but 1.56 percent of income; Germany's costs ten times as much but 0.22 percent.

## Checks

- The rounded country series and the unrounded allowance tables were compared value by value. Of 2,469 values in both, 2,468 agree within 0.01. The exception: Venezuela's high-usage voice basket is 0.2 percent of income in the series and 12.26 in the allowance table. In six more cases only one file has a value (Iran PPP for three baskets, Venezuela USD, Zimbabwe mobile PPP and income share). `files_disagree` names them all. We use the series, which ITU asks to cite.
- Names: ITU calls Taiwan "Taiwan, Province of China". The column `name` says "Taiwan"; `economy_itu` keeps ITU's name.
- The series keeps every basket definition apart (`itu-basket-codes.csv`). Values that ITU marks as experimental, such as the 5 GB basket for 2021–2024, are labelled `experimental`. Do not draw a line from the 2 GB basket of 2024 into the 5 GB basket of 2025.

## OECD prices

Not used. www.oecd.org refused our program (HTTP 403) on its broadband statistics page, so we stopped. OECD's price baskets are compiled by a commercial firm, so redistribution would be doubtful in any case. ITU covers all OECD members.

## Licence

The ITU files carry no licence of their own. The ITU website terms decide: ITU "grants you permission to download, copy and use content for personal, educational, or non-commercial purposes provided that you acknowledge the source", and "You may not modify, reproduce, distribute, sell, transmit, create derivative works or use the content for any commercial purpose without obtaining prior written permission from ITU" [itu-terms-of-use]. So:

- The two workbooks stay in `.work/part-08/pricing/cache/`; `prepare_pricing.py fetch` gets them again.
- The values in `itu-baskets.csv` may appear on a non-commercial, educational site that names "ITU ICT Price Baskets, Dec 2025 release". If the site is or becomes commercial, ask ITU first (indicators@itu.int).
