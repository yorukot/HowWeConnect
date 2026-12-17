# Why people stay offline: coverage gap, usage gap, barriers

Checked on 2026-12-17. Sources, named in [brackets]: `data/sources/part08-divide.json`, and earlier records that are reused: `itu-ff2026-internet-use`, `itu-aggregates-nov-2026-people` (`machines-connected.json`), `itu-handbook-2026` (`internet-traffic.json`), `itu-ff2026-affordability` (`part08-affordability.json`), `worldbank-population`, `natural-earth-countries`, `itu-regions` (`space-people.json`). Program: `scripts/part-08/prepare_digital_divide.py`. Results: `data/processed/part-08/divide/`. Downloads: `.work/part-08/divide/`.

## The short answer

For the scene, use one source, one year and one population: ITU's estimates for 2026.

| Step of scene 06 | Number | Kind | Source |
|---|---|---|---|
| "So why are 2 billion people still offline?" | 1,958 million; ITU writes "2 billion" | estimated (nowcast) | itu-ff2026-internet-use |
| Beyond the reach of mobile broadband | 282 million, 3.4 percent | estimated | itu-ff2026-coverage, itu-aggregates-nov-2026-coverage |
| Offline, though within reach of mobile broadband | at least 1,677 million; at least 85.7 percent of the people offline ("more than 8 in 10"; not "86 percent", which rounds a lower bound up) | calculated, lower bound | the two above |
| Online | 6,304 million, 76 percent | estimated | itu-ff2026-internet-use |

Mobile broadband means 3G or better, as ITU and GSMA use it. The lower bound assumes that nobody beyond the reach of 3G is online. Some are, by satellite, by a fixed line or by travelling to a town, so the true number is larger, up to 1,958 million. Write "at least 1.7 billion" or "more than 8 in 10 of the people offline". People offline within reach outnumber those beyond it about six to one (at least 5.9 to 1).

GSMA comes to the same conclusion with a different measure: at the end of 2025, 59 percent of the world used mobile internet, 38 percent lived within mobile broadband coverage but did not use it, and 3 percent lived outside it [gsma-somic-2026]. Of the people not using mobile internet, about 9 in 10 live within reach. **Do not put GSMA's 38 percent next to ITU's 2 billion.** GSMA's 3.1 billion is larger than all of ITU's people offline, because it counts something else (below).

## Two kinds of statistics

| | ITU | GSMA |
|---|---|---|
| Who is "connected" | Used the Internet in the last three months, from any place, on any device | Uses mobile internet, on their own device (press releases of 2025 and 2026) |
| Year | 2026, nowcast made before the year ended | End of 2025 |
| Connected | 6.3 billion, 76 percent | 4.8 billion, 59 percent |
| Not connected | 2.0 billion offline | 3.4 billion not using mobile internet |
| Coverage | Population within range of 3G or better: 96.6 percent | Population within mobile broadband coverage: 97 percent |
| Beyond coverage | 282 million | 3 percent; the number of people is not on the open pages |
| How | Household surveys of 94 economies since 2023, modelled for the rest; coverage reported by operators and regulators | GSMA's consumer survey in low- and middle-income countries and its own model; the reports need an account |

About 1.5 billion people are online by ITU's definition but are not mobile internet users by GSMA's. Possible reasons: they use a shared or borrowed phone, a computer or only Wi-Fi; the two models, years and population figures differ. The sources do not say how much each reason contributes. So the visitor must not be told why the two differ, only that they measure different things.

### What may be shown together

- ITU's people online, offline and beyond 3G, for the world, a region or an income group, all for 2026. They come from one workbook [itu-aggregates-nov-2026-coverage].
- GSMA's three shares (59, 38, 3), all for the end of 2025. They are one published partition of one population.
- ITU's shares of a group side by side with the same shares of another group.

### What must not be added or subtracted

- GSMA's usage gap and ITU's people offline. Not added, not subtracted, not on one bar.
- GSMA's coverage gap and ITU's Internet users.
- Barrier counts with each other or with the people offline: 655 million without electricity, 739 million without basic literacy, 1.3 billion with a significant disability, 282 million beyond 3G. These groups overlap in unknown ways, and many of their members are online.
- Values of different years without saying so.

### A detail of ITU's numbers

ITU gives both a number of people and a share for each indicator. Number divided by share gives the population behind it. For 2026 the coverage series implies 8,294.7 million people and the Internet-use series 8,261.6 million, 0.4 percent less. For Africa the difference is 1.1 percent, for the Small Island Developing States 10.6 percent. ITU does not explain it. We therefore subtract shares, not people: offline share 23.7 percent minus 3.4 percent beyond 3G, times 8,261.6 million, gives 1,677 million. Subtracting people gives 1,676 million.

## The coverage gap

ITU counts a person as covered if they live within range of a signal, "regardless of whether they use the service" [itu-ff2026-coverage]. It is the population, not the land. Where several operators exist, the largest population covered by any of them is reported [itu-handbook-2026, para. on clarifications]. Regulators and operators often compute it from "theoretical prediction-based estimations" of antennas and frequencies (para. 94). So coverage says nothing about indoor signal, speed, price or reliability.

In 2026 [itu-aggregates-nov-2026-coverage]:

| Standard | Covered | Beyond reach |
|---|---:|---:|
| Any mobile signal (2G or better) | 98.2 % | 149 million |
| 3G or better ("mobile broadband") | 96.6 % | 282 million |
| 4G or better | 94.0 % | 498 million |
| 5G | 59.3 % | 3.4 billion |

- Africa holds 148 of the 282 million, 52 percent. ITU writes "just over half".
- Low-income economies: 83 percent have 3G or better and 68 percent 4G.
- The 2026 values are ITU's predictions for the aggregates, "based on past growth". There are no country values for 2026 [itu-ff2026-coverage, p. 32].
- 166 of 197 economies sent official coverage data for 2023 or later (read from a chart whose labels and values are printed apart).

### Over time

From `coverage-usage-series.csv`, ITU's revised series of November 2026:

| Year | 3G or better | People beyond 3G | Internet use | People offline |
|---|---:|---:|---:|---:|
| 2015 | 78.0 % | 1,633 million | 40.0 % | 4,439 million |
| 2020 | 93.1 % | 544 million | 60.3 % | 3,111 million |
| 2026 | 96.6 % | 282 million | 76.3 % | 1,958 million |

Since 2015 the people beyond 3G fell by 1.35 billion, and the people offline by 2.48 billion. In relative terms the coverage gap closed faster: by 83 percent, against 56 percent for the people offline.

### Urban and rural

ITU's 2026 values [itu-aggregates-nov-2026-coverage]: 3G or better reaches 100 percent in cities and towns and 91.9 percent in rural areas. 4G: 99 and 87. 5G: 70 and 45. People online: 82 percent in cities and towns, 63 percent in rural areas [itu-ff2026-internet-use]. In low-income economies: 41 and 17.

The rural coverage is not measured. ITU "subtracts the urban population from the total population covered by a mobile signal, assuming urban areas are covered" (p. 31). That the people without a signal live in the countryside is therefore an assumption of the method, even though it is likely. ITU also changed its urban definition this year to cities and towns of UN DESA (2025), which makes the rural population smaller than before.

### Countries

`country-coverage.csv` holds the latest coverage of 226 economies and territories: 217 for 2024, nine older. They come from the ITU Data Hub as published by the World Bank Data Catalog [wb-ddh-itu-datahub], version of November 2025. The UN SDG database (release 2026.Q4) has the same values; we checked 14 countries one by one. Its flag for each 3G value says 145 values are reported by the country (C) and 76 are ITU estimates (E); countries with a C hold 72 percent of the people beyond 3G. The flags are kept in `.work/part-08/divide/country-coverage-un-flags.csv`, not in `data/`: the UN terms of use do not allow redistribution (verification, 2026-12-17).

With the World Bank's population of the same year [worldbank-population], 342 million people lived beyond 3G. ITU's own world estimate for 2024 is 342.5 million. Ten countries hold 61 percent of them:

| Country | 3G or better, 2024 | Beyond 3G | Flag |
|---|---:|---:|---|
| Dem. Rep. of the Congo | 55.0 % | 49.2 million | C |
| Pakistan | 81.0 % | 47.7 million | C |
| Nigeria | 89.4 % | 24.6 million | C |
| Brazil | 92.7 % | 15.6 million | C |
| Niger | 44.0 % | 15.1 million | E |
| India | 99.1 % | 13.6 million | C |
| Afghanistan | 71.0 % | 12.4 million | E |
| Madagascar | 69.2 % | 9.8 million | E |
| South Sudan | 18.0 % | 9.8 million | E |
| Yemen | 76.3 % | 9.6 million | E |

Lowest coverage among countries: South Sudan 18 percent, Niger 44, Solomon Islands 45, Burundi 53, Dem. Rep. of the Congo 55. Some values do not change for years (Congo: 55 percent in 2022, 2023 and 2024), so they may be old reports carried forward.

The column `beyond_3g_2026_modelled_people` is for drawing only. Within each ITU region it shares out ITU's 2026 total in proportion to the latest country values. The factors are 0.67 (Arab States) to 0.99 (Europe), in `meta.json`. It is our model, not an ITU estimate, and must not be quoted. In three places it exceeds the people offline by the World Bank's latest share: Aruba (share of 2017), Kiribati and Palestine. Cap it at the offline points of the country.

No openly licensed map of coverage areas was found. GSMA's coverage maps are proprietary and were not used. Coverage can only be shown per country.

## The usage gap

### ITU

Offline people within reach of 3G or better, at least, 2026 (`coverage-usage.csv`):

| Group | Offline | Beyond 3G | Offline within reach, at least | Share of offline, at least (one decimal, as in the CSV; do not round a lower bound up) |
|---|---:|---:|---:|---:|
| World | 1,958 | 282 | 1,677 | 85.7 % |
| Africa | 736 | 148 | 590 | 80.1 % |
| Americas | 134 | 32 | 102 | 76.4 % |
| Arab States | 129 | 16 | 113 | 87.6 % |
| Asia-Pacific | 886 | 76 | 810 | 91.4 % |
| CIS | 18 | 6 | 12 | 67.2 % |
| Europe | 51 | 3.5 | 48 | 93.2 % |
| Low-income | 527 | 132 | 397 | 75.3 % |
| Lower-middle-income | 969 | 113 | 857 | 88.4 % |
| LDCs | 730 | 150 | 582 | 79.6 % |
| SIDS | 24 | 10 | 15 | 61.2 % |

In millions. Even in low-income economies, three in four offline people live within reach of a mobile broadband signal.

### GSMA

GSMA defines the usage gap as "people who live within the footprint of a mobile broadband network but do not use mobile internet services" (quoted by [gsma-somic-2026-nairametrics]). End of 2025: 38 percent of the world, about 3.1 billion people [gsma-somic-2026, gsma-somic-2026-developingtelecoms, gsma-somic-2026-telefonica]. GSMA's press release calls them people who "remain offline". In ITU's sense they are not all offline, so that word must not be copied.

Largest usage gaps, 2025: India 710 million, China 200, Nigeria 140, Pakistan 140 [gsma-somic-2026-nairametrics]. Sub-Saharan Africa: usage gap 66 percent, coverage gap 9 percent. Europe and Central Asia: 21 and 1 [gsma-somic-2026-telefonica]. These are GSMA's model and GSMA's regions.

The previous edition, end of 2024: 58 percent connected (4.7 billion), 38 percent usage gap (3.1 billion), 4 percent coverage gap (about 300 million) [gsma-somic-2025-press]. Only about 160 million people started using mobile internet in 2025, fewer than the 190 million of 2024 [gsma-somic-2026-developingtelecoms].

## Barriers

Each fact is in `barriers.json`, with what it measures. The list follows the six concepts of the specification. No source gives one global breakdown of why people are offline. The barriers overlap, and not every offline person faces the same ones.

### Infrastructure and isolation

- 282 million people beyond 3G or better, 498 million beyond 4G (2026).
- In the least developed countries, 19 percent of the rural population has no 3G or better; in landlocked developing countries 13 percent, in small island states 34 percent [itu-ff2026-coverage]. Isolation shows here. No source measures "geographic isolation" on its own.

### Affordability

- The cheapest 5 GB mobile data plan of the largest operator costs a median of 1.2 percent of average income in the world, 8.0 percent in low-income economies and 0.4 percent in high-income economies (2026) [itu-ff2026-affordability]. A fixed plan costs more than a quarter of average income in a low-income economy. These are published offers against GNI per capita, an average, not the income of the poor. Agent D's files hold the detail.

### Devices

- People aged 10 and over who own a mobile phone, any phone: 84 percent in the world, 57 percent in low-income economies (2026) [itu-ff2026-skills-ownership]. Only 56 economies have recent survey data on this.
- An entry-level internet-enabled handset cost the poorest 20 percent of people in low- and middle-income countries 44 percent of their monthly income at the end of 2025, and 76 percent in Sub-Saharan Africa [gsma-somic-2026-developingtelecoms, gsma-somic-2026-techtrends]. A year earlier it was 16 percent of average income and 48 percent for the poorest fifth [gsma-somic-2025-press]. GSMA names handset affordability "the single biggest barrier to mobile internet adoption". It warns that memory prices rose sharply in 2026.
- ITU quotes the World Bank's Global Findex survey: cost is the main reason for lacking a mobile phone for 68 percent of adults in low-income countries (2024) [itu-gcr-2025-ch2]. ITU's sentence does not say whether the base is all adults or only those without a phone.

### Electricity

- 655 million people had no access to electricity in 2024 [tracking-sdg7-2026-seforall]. The global access rate stood at 92 percent [worldbank-pr-sdg7-2026]. Our country sum in `country-electricity.csv` gives 655 million as well.
- Urban 97.8 percent, rural 84.9 percent [worldbank-wdi-electricity-2024]. (The UN SDG database gives rural 84.5 for its own world aggregate; the site uses the World Bank's.) In Sub-Saharan Africa 83 and 33 percent. Twenty-two countries hold 80 percent of the gap, 19 of them in Africa.
- Largest numbers without electricity, 2024: Nigeria 87 million, Dem. Rep. of the Congo 85, Ethiopia 57, Tanzania 33.
- Access to electricity is measured at home. People without it can charge a phone at a kiosk or with a solar lamp. It is not a count of people offline.

### Digital skills and literacy

- In household surveys, the reasons given most consistently for not using the Internet are "the lack of need, lack of skills, and high cost of service" [itu-gcr-2025-ch2]. No global percentages.
- There is no global measure of digital skills. Only 73 countries reported any skills data to ITU since 2023, and skills are measured only among Internet users [itu-ff2026-skills-ownership].
- At least 739 million youth and adults lacked basic literacy in 2024 [unesco-literacy-2024]. This is reading and writing, not digital skills.
- GSMA names literacy and digital skills among the main barriers for people who know about mobile internet but do not use it [gsma-somic-2025-press, gsma-somic-2026-euronews]. The percentages are in reports that need an account.

### Accessibility

- 1.3 billion people, 16 percent, experience significant disability [who-disability-2026].
- GSMA finds persons with disabilities significantly less likely to use mobile internet in 11 of 12 surveyed low- and middle-income countries, with a gap of 50 percent or more in over half of them [gsma-disability-gap-2026]. Seen only in a search excerpt; the GSMA site refused the request.

### Relevance and safety

- GSMA names lack of relevant content and services, and safety and security concerns, without numbers [gsma-somic-2025-press, gsma-somic-2026-euronews]. ITU's "lack of need" in surveys may stand for relevance, awareness or skills; the surveys do not separate them.

### Classrooms

- Schools with Internet for teaching, world, 2024: 48 percent of primary, 62 percent of lower secondary and 70 percent of upper secondary schools [unsd-sdg-database-2026q4, from UNESCO's Institute for Statistics]. A share of schools, not of pupils.

### Income and place

- Internet use: 93 percent in high-income economies, 32 percent in low-income economies (2026). Low-income and lower-middle-income economies hold 1.5 of the 2.0 billion people offline.

## Proposals for the scene

1. "So why are 2 billion people still offline?" Keep it; it matches Part 07 and ITU's own words.
2. Coverage gap. "Some people still live beyond the reach of a network." Number: about 280 million, 3 in every 100 people, just over half of them in Africa. Draw it with the offline points of Part 07: per country, `beyond_3g_2026_modelled_people` rounded to points, capped at the country's offline points, with the regional totals kept by the largest remainder. Choose the points by lot, as Part 07 chose the offline points. Tint countries by their latest 3G share. Say in the source panel that a point says nothing about where the people without signal live.
3. Usage gap. "Many more live within reach of a network they don't use." Number: at least 1.7 billion, about six times as many. Keep the coverage tint. If a mobile-internet figure is wanted, add GSMA's sentence in the source panel only: "GSMA counts 3.1 billion people within coverage who do not use mobile internet; this includes people who go online in other ways."
4. Barriers. One number per concept at most: 280 million beyond reach (infrastructure), 8 percent of average income for 5 GB a month in low-income economies (affordability), 44 percent of a month's income for the cheapest internet phone, poorest fifth (devices), 655 million without electricity, "no need, no skills, too expensive" as the reasons people give (skills), 1.3 billion people with a significant disability (accessibility). Present them as separate facts, never as parts of 2 billion.
5. "Being connected takes more than a signal." Supported: most offline people live within reach.

If the scene prefers 4G as "mobile broadband": 498 million beyond reach, at least 1.46 billion offline within reach. 3G is the definition of ITU and GSMA.

## Never say

- "2 billion people have never used the Internet." Offline means not in the last three months.
- "282 million and 1.7 billion make up the 2 billion." Only "at least 1.7 billion".
- "3.1 billion people are offline", or GSMA's 3.4 billion as people offline.
- "Everyone within coverage could connect." Coverage is a predicted outdoor signal at home, from the best operator.
- "People without signal all live in the countryside", as a measured fact.
- "655 million people without electricity", "739 million who cannot read" or "1.3 billion people with disabilities" are offline.
- That infrastructure is the main reason people are offline. The data show the opposite.
- That "no need" means people do not want the Internet.
- Any country's share from the modelled column, or the place of a point as a place without signal.

## Licences

- ITU Facts and Figures 2026: CC BY-NC-SA 3.0 IGO. "You may copy, redistribute and adapt the work for non-commercial purposes, provided the work is appropriately cited." Adaptations must carry the same licence. The rounded values in the report may be shown.
- ITU workbook of November 2026: no licence in the file. The site shows its values as facts with attribution. The workbook is not shipped; `coverage-usage.csv` holds values from it and our calculations.
- ITU Data Hub via the World Bank: the catalog states "This dataset is licensed under Creative Commons Attribution 4.0." ITU's own Data Hub terms could not be read (403); a search excerpt says they allow copying and adapting for non-commercial purposes with citation. `country-coverage.csv` may be shipped with attribution to ITU and the World Bank on a non-commercial site.
- World Bank population and electricity: CC BY 4.0. The electricity values first came through the UN SDG database because the World Bank API answered 502 for that indicator. On 2026-12-17 the verifier fetched them from the World Bank API (three requests, all 200); `country-electricity.csv` is now built from those files (same values for all 214 economies, plus the Channel Islands). Attribute the values to the World Bank.
- GSMA, WHO, UNESCO, SEforALL, press: a few values cited as facts with attribution. No GSMA dataset is shipped.

## What failed

- gsma.com (SOMIC site, newsroom, Mobile for Development): 403 to the first request. Not used again. The reports themselves need an account at GSMA Intelligence; no account was made.
- mobileworldlive.com, iea.org, trackingsdg7.esmap.org, un.org (terms of use), datahub.itu.int: 403. Not used again.
- api.worldbank.org: 502 for EG.ELC.ACCS.ZS (the population request had worked). Not retried.
- No PDF reader in the virtual environment; ITU's Facts and Figures had been converted to text by Part 03.

## Open questions

- GSMA's exact definitions (own device, ages, population) and its coverage gap in people. They are in the account-only report.
- Why ITU's coverage and Internet-use series imply different populations.
- Settled by verification: the World Bank's own release equals the UN copy for every country; the world rural value differs (World Bank 84.9, UN 84.5).
- Country coverage for 2025 or 2026 would need ITU's Data Hub, which refused the request.
