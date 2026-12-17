# How long would you have to work?

Checked on 2026-12-17. Values: `data/processed/part-08/affordability/working-time.csv` (the eight economies) and `working-time-candidates.csv` (all 85 we looked at, with the reason when one is left out). Source records, named in square brackets: `data/sources/part08-affordability.json`. Build: `scripts/part-08/prepare_affordability.py`.

## Result

Work needed to pay for one month of the ITU data-only mobile plan (at least 5 GB), at the median gross hourly pay of an employee:

| Economy | Income group (FY2027) | Plan, Feb-Mar 2025 | Median pay per hour | Work | Share of a working week |
|---|---|---:|---:|---:|---:|
| United Kingdom | High | GBP 10.00 (EE, 8 GB) | GBP 17.30 (2025) | **35 min** | 1.6% |
| United States | High | USD 43.52 (Verizon, 5 GB) | USD 26.80 (2025) | **1 h 37 min** | 4.3% |
| Indonesia | Upper-middle | IDR 15,000 (Telkomsel, 5 GB) | IDR 12,650 (2024) | **1 h 11 min** | 2.8% |
| Brazil | Upper-middle | BRL 29.00 (Vivo, 10 GB) | BRL 13.11 (2025) | **2 h 13 min** | 5.6% |
| India | Lower-middle | INR 175 (Jio, 10 GB) | INR 61.81 (2025) | **2 h 50 min** | 5.0% |
| Pakistan | Lower-middle | PKR 594 (Jazz, 6 GB) | PKR 124.90 (2025*) | **4 h 45 min** | 9.7% |
| Mali | Low | XOF 5,000 (Orange, 8 GB) | XOF 395.6 (2024) | **12 h 38 min** | 29.0% |
| Burkina Faso | Low | XOF 4,200 (Orange, 8 GB) | XOF 247.3 (2025) | **16 h 59 min** | 32.5% |

\* A survey year that is not a calendar year; ILO files it under 2025.

Minutes become hours: from 35 minutes in the United Kingdom to 17 hours in Burkina Faso, about 29 times as long. That is the measured difference. The economies follow a rule, not the result (see "Which economies").

Calculation, for example Burkina Faso: 8.801 percent × XOF 47,722.93 monthly GNI per capita = XOF 4,200 a month. 4,200 / 247.253 per hour = 16.99 hours. The share of a working week divides by the country's own mean weekly hours of employees (52.3 hours in Burkina Faso, 35.1 in the United Kingdom).

Suggested copy:

> For a typical employee in the United Kingdom, one month of mobile data costs 35 minutes of work. In Burkina Faso it costs 17 hours.

Label beside it: "Cheapest plan with at least 5 GB from the largest operator, early 2025 (ITU). Median gross hourly pay of employees (ILO)."

## Method

`working time = monthly plan price (local currency) / median hourly earnings (local currency)`

- **Price** [itu-ipb-2025-baskets]. ITU's 2025 data-only mobile basket: the cheapest non-promotional plan with at least 5 GB from the operator with the largest market share, February-March 2025, taxes included. The file gives the price as a share of monthly GNI per capita and gives that GNI in local currency. Multiplying the two gives back the price in local currency, because ITU obtained the share by dividing the one by the other. The results are the round tariffs one expects (GBP 10.00, INR 175, XOF 5,000; USD 43.52 = 40 plus 8.8 percent tax).
- **Pay** [ilostat-ear-ehrm-2026-12]. ILOSTAT median hourly earnings of employees, both sexes, local currency, 2025, or 2024 where 2025 is missing. ILO computes them from each country's survey microdata.
- **Same unit, no exchange rate.** Price and pay are both in local currency, so the ratio has no currency, needs no exchange rate, and needs no purchasing-power conversion.
- **Gross pay for all eight.** ILOSTAT earnings are gross ("gross remuneration in cash and in kind paid to employees"), before income tax, in every country here. No country mixes gross and net. The prices include the taxes ITU lists for each plan (from 8.8 percent in the United States to 34.5 percent in Pakistan).
- **Years.** Prices February-March 2025. Pay 2025 for six economies (Pakistan: a non-calendar survey year that ILO files under 2025); 2024 for Indonesia and Mali. Prices of 2026 by country are not yet published.

Why the median of hourly earnings:

- It is hourly, so it already accounts for each country's own working hours. We need no assumed 40-hour week.
- The median is the middle employee. The mean is pulled up by high earners: it is 2.1 times the median in Mali, 2.4 times in Burkina Faso and 1.25 times in the United Kingdom. At the mean wage the work would be 7.1 hours in Burkina Faso and 28 minutes in the United Kingdom (column `working_time_hours_at_mean_wage`). We keep it as a check, not as the headline.
- GNI per capita is not a wage. Minimum wages are not typical pay. Neither is used.

## Which economies

A rule that does not depend on the result: **the two most populous economies of each World Bank income group (FY2027) among those that pass every check.**

The checks, for each economy with an ITU 2025 price and ILOSTAT earnings (85 economies):

1. ILOSTAT median hourly earnings for 2025 or 2024 (31 economies have only older data, for example Kenya 2019, Uganda 2021, Ethiopia 2021).
2. The earnings cover the whole country (out: Argentina, urban areas only; Maldives).
3. The currency is the same on both sides (out: Zimbabwe, US dollars against Zimbabwe dollars; Mauritania, labelled as the old ouguiya).
4. A units check: median monthly earnings divided by monthly GNI per capita between 0.2 and 3. For the eight it lies between 0.36 (Indonesia) and 1.31 (Mali).
5. A World Bank income group (Cook Islands has none).

51 economies pass: 11 high-income, 22 upper-middle, 15 lower-middle, only 3 low-income (Mali, Burkina Faso, Rwanda). The rule takes the United States and the United Kingdom, Indonesia and Brazil, India and Pakistan, Mali and Burkina Faso. The other 43 are in the candidates table for the Atlas. Across all 51 the range is 35 minutes (United Kingdom) to 22 hours (Lesotho).

Income groups and GNI per capita (Atlas, 2025, USD) [worldbank-income-fy2027], [worldbank-gni-atlas-2025]: United States 88,810; United Kingdom 54,550; Brazil 10,550; Indonesia 5,120; India 2,760; Pakistan 1,500; Mali 1,120; Burkina Faso 980. The API does not print the fiscal year. We take it as FY2027 (July 2026) for two reasons. It sorts the economies by their 2025 GNI: the richest low-income economy is Rwanda at 1,150, the poorest lower-middle-income one Zambia at 1,200. And the Philippines and Viet Nam, lower-middle-income in ITU's 2025 file (income groups of 2025), are upper-middle-income in the API.

## Limits

- **Employees only.** In Mali employees are 13 percent of all employed people, in Burkina Faso 16 percent, in India 25 percent, in the United Kingdom 87 percent [ilostat-emp-ste-2026-12]. Farmers, traders and family workers are not in the median. Write "a typical employee", not "a typical worker" or "a typical person".
- **Survey estimates.** Values move from year to year. Burkina Faso's median fell from XOF 288.8 (2024) to 247.3 (2025); with 2024 pay the result would be 14.5 hours instead of 17.0. With 2023 pay Mali would be 14.4 hours instead of 12.6. The table keeps the median of the same survey one year earlier and the time at it (columns `median_hourly_earnings_year_before_lcu`, `working_time_hours_at_pay_of_year_before`); the notes of the scene give both for Mali and Burkina Faso.
- **One year apart.** Where pay is from 2024 (Indonesia, Mali) and wages rose, the working time is slightly too long. Mali's median rose 14 percent from 2023 to 2024.
- **Hours as reported.** Indian employees report 56 hours a week. Long hours make the hourly pay lower and the working time longer. As a share of a month's median pay the plan costs India 1.2 percent, the United Kingdom 0.4, Burkina Faso 8.4 (column `share_of_median_monthly_earnings_pct`).
- **United States 2025.** ILO marks a break in series and an 11-month average (no data for October 2025, federal government shutdown). With 2024 pay: 1 h 41 min instead of 1 h 37 min.
- **One plan per country.** The ITU basket is the cheapest qualifying plan of the largest operator. Cheaper plans of other operators, or smaller top-ups, are not in it.
- **Fixed broadband.** The table also has the fixed basket (`fixed_*` columns). Its plans range from 3 to 350 Mbit/s among the eight, so the hours are not for equal service (SPEC §10.3). Use them only in the Atlas, with speed shown.

## Taiwan

Left out. No compatible source:

- ILOSTAT has no data for Taiwan.
- ITU's 2025 file has a Taiwan price (Chunghwa Telecom, 5 GB, LTE) in US dollars only, USD 16.20, without a share of GNI and without the price in New Taiwan dollars. The exchange rate ITU used is not given.
- DGBAS publishes the median of annual total earnings of employees (tables posted 2026-11-30) and, in a separate establishment survey, mean monthly earnings and hours. Neither is a median of hourly earnings. Dividing a median of annual pay by a mean of hours from another survey is a different statistic. The DGBAS table file answered with a server error (HTTP 500) once; we did not retry.

A Taiwan value would need the TWD tariff of the same plan (Agent C) and a DGBAS hourly median, which we did not find.

## Licences

- ILOSTAT: CC BY 4.0. ILO: "As of 3 May 2023, databases and datasets together with the accompanying referential metadata are covered by the Creative Commons CC BY 4.0 licence." The earnings may be shipped with credit to the ILO.
- World Bank API: CC BY 4.0 (record `worldbank-population`, Part 07).
- ITU price files: no licence stated, all rights reserved by default. The eight prices are cited as facts with credit; the files stay in `.work`.

## Sites

- rplumber.ilo.org (ILO API) worked. ilostat.ilo.org answered with a robot check (403); not used again.
- www.ilo.org (rights and permissions) worked.
- api.worldbank.org worked; one request for GNI in local currency returned 502 and was not repeated (not needed).
- datahub.itu.int answered 403; not used again.
- eng.stat.gov.tw (DGBAS) worked; ws.dgbas.gov.tw returned 500 for one table.

## Re-run

```
.venv/bin/python -I scripts/part-08/prepare_affordability.py --fetch
```

Downloads go to `.work/part-08/affordability/dl-*/`. The ILO and World Bank files may be shipped; the ITU files may not.
