# Who is online, 1990 to 2026

Checked on 2026-12-17. Source records, named in [brackets]: `data/sources/part08-adoption.json`; those marked * are in other files of `data/sources/` (`machines-connected.json`, `space-people.json`). Program: `scripts/part-08/fetch_adoption.py`. Tables: `data/processed/part-08/adoption/`. Downloads: `.work/part-08/adoption/` with `manifest.json` (address, time, size, SHA-256 of every file).

## The numbers now

ITU estimates that in 2026, **6.3 billion people use the Internet, 76 percent of the world. 2 billion do not** [itu-ff2026-internet-use*, itu-ff2026-internet-use-chapters]. The workbook behind the report gives 6,303.6 million and 76.3 percent [itu-aggregates-nov-2026-people*]. Re-read on 2026-12-17 on the statistics home page of ITU, in the online chapters and in the workbook: all three agree. The workbook downloaded today is the same file as Part 07's (same SHA-256).

| 2026, ITU estimate | Online, % | Online, million | Offline, million (ours) | Urban, % | Rural, % | 2005, % |
|---|---:|---:|---:|---:|---:|---:|
| World | 76.3 | 6,303.6 | 1,958 | 82.3 | 63.0 | 15.7 |
| Africa | 41.6 | 524.5 | 736 | 51.8 | 23.4 | 2.1 |
| Americas | 87.3 | 919.6 | 134 | 89.2 | 80.0 | 35.9 |
| Arab States | 74.2 | 371.4 | 129 | 77.2 | 56.2 | 8.5 |
| Asia-Pacific | 80.2 | 3,587.8 | 886 | 85.8 | 71.9 | 9.4 |
| CIS | 92.7 | 232.0 | 18 | 93.8 | 89.3 | 11.5 |
| Europe | 92.6 | 640.7 | 51 | 93.8 | 89.3 | 42.7 |
| Low income | 32.3 | 251.2 | 527 | 41.2 | 16.6 | 0.9 |
| Lower middle income | 67.3 | 1,995.1 | 969 | 76.8 | 52.1 | 3.3 |
| Upper middle income | 88.4 | 2,735.8 | 359 | 90.4 | 81.1 | 10.1 |
| High income | 93.2 | 1,321.5 | 96 | 94.6 | 89.7 | 52.9 |
| Least developed countries | 40.6 | 499.1 | 730 | 48.1 | 30.3 | 0.7 |
| Landlocked developing countries | 43.4 | 265.7 | 347 | 53.7 | 27.6 | 2.0 |
| Small island developing states | 65.2 | 44.9 | 24 | 74.4 | 37.7 | 13.0 |

All in `groups.csv` (2005–2026 for totals, 2023–2026 for urban and rural). Offline is our calculation: online / share − online. Regions are ITU's, not continents: Egypt and Sudan are Arab States, Georgia and Israel are Europe. Income groups are the World Bank's of July 2026, applied to all years.

The workbook says "All data are ITU estimates". 2026 is a nowcast. ITU gives no error range.

## What "online" means

- An individual who used the Internet **in the last three months**, from any place and any device [itu-hh-manual-2020*]. Not a subscription. Not a household. Not a connection.
- So "offline" means: did not use it in the last three months. Many of them have used it before. Do not say "never used".
- Surveys ask different ages: 16–74 in the countries of Eurostat, 5 and older, 6 and older, 10 and older, 15 and older elsewhere [un-sdg-internet-use, footnotes]. ITU publishes all as a share of the whole population. Children under five are rarely asked; ITU says the totals "should be interpreted with caution".
- ITU counts universal use from 95 percent, "as some people may never want to connect".

## Every economy and year: what we have

`country-year.csv`: 238 economies × 1990–2025, one row each, with `share` (percent of the population), `flag`, `source` and `note`. An empty share is missing. **Missing is never zero.**

| Flag | Rows | Meaning |
|---|---:|---|
| published | 6,224 | A value of the source. 252 of them are 0, a stated zero. |
| interpolated | 853 | Between two published values of the same economy. Calculated by us. |
| missing | 1,491 | Before the first or after the last published value, or none at all. |

Sources of the published values:

- **2000–2025: World Bank WDI, IT.NET.USER.ZS, release of 2026-11-11** [worldbank-internet-users*]. The original data are ITU's. CC BY 4.0. The API did not answer today; the copy Part 07 made at 01:31 the same day was used.
- **1990–1999: the same indicator, WDI release 129 of 2026-07-15, through Our World in Data** [owid-internet-share]. The only copy of the 1990s we could read. Both releases agree on all 4,898 values of 2000–2025 that both have, so we expect the 1990s to agree too. We could not check it.
- ITU's own country data (ITU DataHub) refused us (403). ITU's statistics page sends all country data there.

### Survey or estimate?

The UN SDG database carries the same values with a mark per value: country data or estimate [un-sdg-internet-use]. 4,892 of 4,894 values agree with the World Bank to 0.05 points (not Belarus 2015 and Tunisia 2024). So we can say which value is which:

- 2024: 71 economies country data, 112 ITU estimates.
- 88 economies have country data for 2023 or later. They hold 70 percent of the world's people, because China, India and most large countries report. ITU counts 48 percent of economies with data for 2023 or later.
- No mark exists for the 1990s.

**This mark cannot be shipped as it stands.** The SDG site falls under the UN's terms of use: personal, non-commercial use, "without any right to resell or redistribute them or to compile or create derivative works therefrom". So the marks are in `.work/part-08/adoption/processed/country-year-with-un.csv` and not in `data/`. The same holds for the only values of **Taiwan** (2000–2024, 96.7 percent in 2024, from Taiwan's National Communications Commission, ages 16 and older) and of 16 small territories, which the World Bank does not list. In the shipped table Taiwan is missing. See open questions.

### Interpolation

Linear in the share between the nearest published years before and after. Never before the first value, never after the last. Why it is fair here:

- 1990 has a published value for 208 economies, 189 of them 0. 1991–1994 have few (39 to 91). 575 of the 853 interpolated values fill these years, between a stated 0 and a small later value. On the globe they are all far below one point in ten thousand people.
- After 1995 gaps are short: most are 1 to 5 years. The longest after 1995: Palau 2004–2022, Sudan 2007–2015, Cayman Islands 1995–2005, Nauru 2001–2011 and 2011–2017, British Virgin Islands 2002–2009.
- Use grew in nearly every country, but not on a straight line. In the early years it often grew faster. Interpolated values are a smooth guess, flagged as such.

### Missing at the end

The latest value of these economies with more than a million people is older than 2023 (year, share, people in 2026):
Myanmar 2020 (45.4 %, 55 M), Sudan 2017 (18.6 %, 53 M), Yemen 2019 (17.5 %, 43 M), Dem. People's Rep. of Korea 2004 (0 %, 27 M), Syria 2018 (33.8 %, 26 M), South Sudan 2019 (6.7 %, 12 M), Turkmenistan 2016 (18.0 %, 8 M), Eritrea 2020 (14.3 %, 4 M), Puerto Rico 2022 (87.3 %, 3 M), Kosovo 2018 (89.4 %, 2 M), Timor-Leste 2021 (35.0 %, 1 M).

Without the UN values, 25 economies have no value at all: Taiwan (23 M), Western Sahara (0.6 M), the Channel Islands of the World Bank (no population of their own in WPP), and 22 territories with 2.7 M people together, the largest Réunion (0.9 M).

In 2024, 3.2 percent of the world's people live where the table has no value for that year (261 million).

## Breaks in the series

- **China 2023**: 75.6 → 90.6 percent in one year. The note of the source: "From 2023 includes individuals reporting they have not used the Internet but have used mobile applications such as WeChat, Taobao, Douyin and others". A change of definition, not of behaviour. 2025: ages 10 and older.
- **India 2025**: 70.0 percent, from a survey of ages 15 and older. 2024 was an ITU estimate of 64.9 for all ages.
- **Afghanistan 2017–2019**: ages 18 and older (Asia Foundation).
- **Revisions**: ITU's world for 2025 was 6,047.4 million in November 2025 and is 6,068.3 million now [itu-ff2025-internet-use*]. Low-income 2025: 23 → 29.3 percent. Old editions are not comparable.
- **Urban and rural, 2026**: ITU now uses UN DESA's classification into cities, towns and rural areas. The rural share of the world fell much. Do not compare urban and rural values over time.

## Borders

- Values are given for today's economies back to 1990: Russia, Ukraine and the other successors of the Soviet Union, Czechia and Slovakia, Eritrea (independent 1993), Timor-Leste (2002) all have a 1990 value, mostly 0.
- Serbia and Montenegro start in 2004, Curaçao in 2016, South Sudan in 2012, Kosovo has only 2017 and 2018. The years before are missing, not those of the older state.
- Sudan before 2011 is the former Sudan, with South Sudan.
- Population comes from WPP 2024 for today's borders ([population.md](population.md)).

## Sum of the economies against ITU's world

`world-check.csv`: published and interpolated shares × WPP population, against ITU's world.

| Year | People with a value | Online, ours, M | Share of them | ITU, M | ITU, % |
|---|---:|---:|---:|---:|---:|
| 1990 | 99.3 % | 2.6 | 0.05 % | | |
| 1995 | 99.3 % | 39.3 | 0.69 % | | |
| 2000 | 99.3 % | 392 | 6.4 % | | |
| 2005 | 99.1 % | 1,014 | 15.5 % | 1,019.5 | 15.7 |
| 2010 | 99.1 % | 1,980 | 28.5 % | 1,984.9 | 28.6 |
| 2015 | 99.3 % | 2,958 | 39.9 % | 2,959.4 | 40.0 |
| 2020 | 97.7 % | 4,548 | 59.0 % | 4,724.7 | 60.3 |
| 2024 | 96.8 % | 5,744 | 72.7 % | 5,870.8 | 72.3 |

To 2015 the economies add up to ITU's world within 0.2 points. Later the missing economies grow (Taiwan, Myanmar, Sudan, Yemen, Korea DPR) and ITU's totals include its own estimates for them, which it does not publish. ITU's world begins in 2005; 1990–2004 here is only our sum and must be called so.

## The present on the globe: 2025 and 2026

No economy has a published value for 2026; most have 2024. If the globe showed the latest values with today's population, it would show 2.3 billion offline, not 2.0. So `present.csv` moves the shares, as Part 07 did:

- Each economy starts at its latest published share.
- Within each of the six ITU regions, all odds s/(1−s) are multiplied by the same factor until the region has ITU's share for that year. No share passes 0 or 100 percent, the order stays.
- Economies in none of the six regions (Taiwan, Puerto Rico, Kosovo, territories) keep their latest value. What ITU's world has besides the regions is a difference of rounded numbers (80 percent in 2025, 89 in 2026) and too uncertain to aim at.

Factors for 2026: Africa 1.48, Americas 1.10, Arab States 1.89, Asia-Pacific 1.32, CIS 1.78, Europe 1.23 (`summary.json`). The Arab States move most because the values of Sudan, Yemen and Syria are old.

With the points of [population.md](population.md) this gives 6,305.5 million online on the 2026 globe; ITU says 6,303.6.

**These are our numbers, not published values. Show them only as points, never as the value of a country.**

## Where the offline people live

With the latest published value and the population of 2026 (so somewhat too many): India 443 million, Nigeria 143, China 119, Pakistan 111, Ethiopia 108, Dem. Rep. of the Congo 94, Bangladesh 83, Indonesia 78, Tanzania 50, Uganda 48. These ten hold 55 percent. Our calculation; a ranking, not a count.

## Borders for maps

`data/processed/part-08/geography/admin0-50m.geojson`: Natural Earth 1:50m, 242 shapes, coordinates rounded to 0.001 degree (1.7 MB), with properties `ne`, `iso3` (the code of our tables) and `name` [natural-earth-admin0-50m]. The unchanged file is `data/raw/part-08/geography/ne_50m_admin_0_countries.geojson.xz` (public domain). `admin0-codes.csv` lists every shape with the codes of Natural Earth (ADM0_A3, ISO_A3, ISO_A3_EH, WB_A3, UN_A3), our code, whether WPP and the World Bank have it, and the ITU region.

- **Taiwan**: its own shape (TWN). Not in ITU's regions; ITU counts it in its world only. WPP has its population. The World Bank has no value. Its ITU value is only in the UN SDG database (see above). An official, openly licensed national value exists: see [Taiwan from its own survey](#taiwan-from-its-own-survey).
- **Kosovo**: shape KOS, ISO_A3 −99; World Bank and WPP use XKX. Values only 2017 and 2018.
- **Western Sahara**: shape SAH, ISO ESH. WPP has 0.6 million people; nobody has an Internet value.
- **Somaliland** and **Northern Cyprus** are drawn apart; all sources count them with Somalia and Cyprus. Colour them with Somalia and Cyprus.
- **Palestine**: shape PSX, code PSE (World Bank formerly WBG).
- **France**: ISO_A3 −99. Its shape includes French Guiana, Guadeloupe, Martinique, Mayotte and Réunion, which WPP counts apart (2.3 million people). They get France's colour.
- **Norway** (ISO_A3 −99) includes Svalbard; **Åland** is counted with Finland; Christmas, Cocos and Norfolk Islands with Australia (WPP notes).
- **Siachen Glacier**, **Antarctica** and uninhabited territories have no data.
- A border on the map is not a statement about sovereignty.

## Taiwan from its own survey

Added by the verifier (Agent H), 2026-12-17; details in [verification.md](verification.md#taiwan).

Taiwan's Ministry of Digital Affairs publishes a yearly digital access survey under CC0 1.0 [moda-digital-access-2025]. It asks when a person last used the Internet, so it gives the same recall period as ITU's indicator: **89.9 percent of people aged 12 and older used the Internet in the last three months in 2025** (90.0 in the last year, 90.3 ever). For 2024: 86.6 (ever 87.6). `data/processed/part-08/adoption/taiwan-moda.csv` holds 2020 and 2022–2025.

It is not ITU's value and not part of `country-year.csv`:

- Population: Taiwanese nationals aged 12 and older living in Taiwan, by telephone (landline and mobile, n = 15,142 in 2025). ITU's indicator covers all individuals; countries choose the age limit.
- ITU and the UN SDG database use the NCC's face-to-face survey of ages 16 and older (96.7 percent in 2024). That survey could not be read (403), so its recall period is unknown. The two official values differ by about 10 points for 2024.
- The report's headline "個人上網率" (90.3) is ever used, although the report's indicator table defines it by the last three months. Use the three-month column, never the ever-used one, next to ITU values.
- TWNIC's survey (88.75 percent in 2025, ages 18 and older, last three months) is copyrighted and needs a permission form; not used.

If the globe gives Taiwan a colour, label it "national survey (MODA), ages 12+, 2025; not an ITU value", and keep it out of every world or regional sum.

## Licences: what may be shipped

| Data | Licence | Ship? |
|---|---|---|
| World Bank WDI values (also through OWID) | CC BY 4.0 | Yes, with attribution |
| UN WPP 2024 | CC BY 3.0 IGO | Yes, with attribution |
| Natural Earth | Public domain | Yes |
| ITU workbook and report numbers | Report CC BY-NC-SA 3.0 IGO; workbook without licence | Cite the numbers as facts with the source, as Parts 06 and 07 do |
| UN SDG database: survey/estimate marks, Taiwan and 16 territories | UN terms of use: no redistribution, no derivative works | No, until permission. Kept in `.work` |
| MODA digital access survey (Taiwan) | CC0 1.0 (MODA site declaration) | Yes, in its own file `taiwan-moda.csv` |
| Our interpolations and the calibrated present | Ours | Yes, flagged |

## What failed or was refused

- ITU DataHub (datahub.itu.int): 403 at the first request. Not asked again.
- World Bank API: two requests, no byte in return (one stopped after five minutes, one after 90 seconds). Not asked again; Part 07's copies of the same morning were used. The World Bank web pages had already refused Part 07.
- UN WPP download page: the address of a folder answers 404 (a single-page application). The list of files, `assets/downloads.json`, is read by the page itself and gave the addresses.
- WorldPop, GHSL, Kontur, HYDE, NASA NEO, Nominatim: not asked, as instructed.

## Limits

- Country values say nothing about a place within the country.
- Between 2021 and 2024 a third to half of the economies' values are ITU's model estimates, not surveys.
- Ages surveyed differ by country and year.
- 1990–1999 have no mark of survey or estimate.
- The present (2025, 2026) is calculated from ITU's regional nowcasts.

## Never say

- "2 billion people have never used the Internet." They did not use it in the last three months.
- "76 percent of people have Internet access" or "subscriptions". It is use.
- Any 2026 percentage of a single country from `present.csv`.
- "X percent of the world was online in 1995" as an ITU figure. It is our sum of published country values (0.7 percent).
- That a country without a value has no users.
