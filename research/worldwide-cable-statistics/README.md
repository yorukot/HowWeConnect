# Submarine cables worldwide: number and length

Checked on 2026-12-16. Values: `data/raw/ocean/statistics.json`. Source records, named in [brackets]: `data/sources/ocean-statistics.json`. Calculation: `scripts/part-05/loops.py`.

## Result

| On screen | Scope | Evidence |
|---|---|---|
| **500+ cable systems in service** | World, telecommunications, October 2026 | 523 [stf-report-15]; 607 [tg-how-many-2026] |
| **More than 1.5 million kilometers** | Cables in service, 2026 | 1,575,319 km [stf-report-15]; "over 1.5 million" [tg-faq] |
| **More than 37 times around the equator** | Our calculation from 1.5 million km | 1,500,000 / 40,075.017 = 37.43 |

- **There is a count of operating systems alone.** Two databases publish one, and both are above 500. "600+ active and planned" is not needed.
- **Recommended pair:** SubTel Forum, snapshot of 25 October 2026. The operating and service-ready inventory has 523 systems. Of these, 495 have a usable length, together 1,575,319 km. Number and length describe one inventory on one day.
- **Fallback:** TeleGeography. 607 systems in service (published 23 September 2026) and over 1.5 million km in service ("early 2026"). One publisher and one status, but about eight months lie between the two.
- The words on screen use only lower bounds that hold in both databases.

## The sentences of Step 04

| Sentence | Verdict | Reason |
|---|---|---|
| "Today, hundreds of submarine cables connect the world." | Keep | 523 or 607 in service |
| "500+ operational cable systems" | Change to **"500+ cable systems in service"** | The number is right. "In service" is the word of the sources and of the next sentence |
| "600+ active and planned cable systems" | Do not use | Mixes existing cables with plans, and a count in service exists |
| "Together, the cables already in service stretch more than 1.5 million kilometers." | Keep | Three publications say it [tg-faq], [stf-report-15], [itu-iab-2026]. The last may rest on the first |
| "Enough to circle Earth more than 37 times." | Keep | 37 is the whole part of a lower bound. The panel adds "at the equator" |

For the animation: 37 complete loops, then an open 38th. From 1.5 million km, 17,224 km are left after 37 loops, 43 percent of a trip. The end stays open, because the true length is larger. The counter ends at "37+", not at "37.43".

## Text for the panel

> Two industry databases count the cables. SubTel Forum lists 523 systems in operation or ready for service (25 October 2026), TeleGeography 607 in service (September 2026). Each has its own rules. A system counts once, however many branches it has. Cables that are only planned are not included.

> Both put the length of the cables in service above 1.5 million kilometers. SubTel Forum adds up reported lengths, and TeleGeography gives an estimate. Nobody has surveyed them all. Divided by the equator, 40,075 kilometers, it gives more than 37 trips.

About our own lines:

> The map shows 571 cable systems that we collected from open sources. Our lines add up to about four fifths of the length reported for all cables in service. Some cables are missing, and our lines are shorter than the real cables. The loops around the Earth show the published total, not the lines on the map.

Update, December 17, 2026: the 571 is from the trial build below. The site's text (`src/lib/i18n/locales/en/info.ts`) fills in the numbers from `src/lib/data/cable-facts.json` through `scripts/data/build_ocean.py` (`map-systems`, `map-length`, `map-share` in `src/lib/data/ocean.json`): 593 systems, 1,287,608 km of line, 81.7 percent of SubTel Forum's length.

## All counts

Read the column "Counts". Numbers with different scopes must not be added or compared.

| Number | Counts | Date | Source |
|---:|---|---|---|
| **523** | Operating and service-ready | 2026-10-25 | [stf-report-15], page 44 |
| **607** | In service | 2026, published 09-23 | [tg-how-many-2026] |
| about 550 | Active | 2025-04 | [unidir-2025], no source named |
| 428 | Active | 2021 | [tg-maps-over-time] |
| more than 400 | Active | 2021-06 | [csis-2021] |
| 102 | Planned | 2026, published 09-23 | [tg-how-many-2026] |
| 65 | Planned, for 2027 to 2030 | 2026-10-25 | [stf-report-15], page 198 |
| 12 | Manufactured in 2026, use not confirmed | 2026-10-25 | [stf-report-15], page 18 |
| 709 | In service and planned (607 + 102) | 2026, published 09-23 | [tg-how-many-2026] |
| 694 | Active or under construction | 2026-03-02 | [tg-map-2026] |
| more than 600 | Active and planned | 2026 | [tg-faq] |
| 597, 559, 529 | Active or under construction | 2025, 2024, 2023 | [tg-maps-over-time] |
| more than 500 | Current and planned, domestic and international | 2026-09 | [stf-almanac-58] |
| 485 | Current and planned, approved for the web list | 2026-07 | [stf-index] |
| more than 500 | Active and planned | 2024 | [itu-backgrounder], from SubTel Forum |
| about 600 | Planned or operational | 2024-08 | [csis-2024] |
| about 530 | Active or under construction | 2023-03 | [unidir-2023], after TeleGeography |
| about 500 | Not stated | 2026-05 | [icpc-hormuz-2026] |
| about 450 | Not stated | 2024-11 | [icpc-baltic-2024] |
| 475 | All entries of TeleGeography's web map | 2020-12 | [atlantic-council-2021] |
| more than 378 | Not stated | 2019 | [enisa-2023] |

**What a system is**

- TeleGeography counts "publicly-known communications systems". It leaves out power cables, research networks, cables for private government use and retired cables. A system may have "multiple segments or branches, as do over half of the systems on our map" [tg-how-many-2026]. So branches are not counted as cables of their own.
- SubTel Forum counts the cable system as recorded in its database [stf-report-15]. Its almanac covers domestic and international systems [stf-almanac-58]. TeleGeography does not mention domestic cables but tracks cables "to small islands".

**Why 523 and 607 differ.** The sources do not explain it. TeleGeography writes that its number grows also through "efforts to track global systems in more detail". Both lengths are close, so small systems are a likely reason. That is our conclusion, not a finding of the sources.

**Under construction.** No source gives a worldwide number of systems under construction alone. "Planned" at TeleGeography covers everything that is not in service yet. SubTel Forum reports a contract in force for 17 of 64 systems due in 2027 to 2029 [stf-report-15], page 41.

**"Service-ready".** SubTel Forum includes systems that are finished but perhaps not in use. Without all 12 systems of the 2026 cohort, 511 systems and 1,511,213 km remain. Both lower bounds still hold.

## All lengths

| Length (km) | Covers | Date | Source |
|---:|---|---|---|
| **over 1,500,000** | In service | early 2026 | [tg-faq] |
| **1,575,319** | Operating and service-ready, 495 of 523 systems | 2026-10-25 | [stf-report-15] |
| over 1,500,000 | In service | 2026-07 | [itu-iab-2026], page 35, no source named |
| about 1,800,000 | "Cable infrastructure", status not stated | 2026-05 | [icpc-hormuz-2026] |
| about 1,700,000 | Not stated | 2025 | [icpc-media] |
| more than 1,500,000 | Not stated | 2024-11 | [icpc-baltic-2024] |
| more than 1,800,000 | Not stated | 2021-03 | [icpc-environment-2021] |
| nearly 1,400,000 | In service | early 2023 | [tg-showdown-2023] |
| about 1,300,000 | In service | 2023-03 | [unidir-2023] |
| 1,300,000 | Active | 2021-06 | [csis-2021] |
| more than 1,200,000 | Not stated; "in service" in a NATO CCDCOE paper | 2019 | [enisa-2023] |
| about 1,200,000 | Planned or operational | 2024-08 | [csis-2024] |
| about 1,000,000 | Fiber-optic cables in the oceans | 2007 | [unep-icpc-2009] |
| more than 3,500,000 | All cable ever installed, with cables out of service | 2025-12 | [icpc-decommissioning-2025] |

**Why they differ**

- **Date.** The series of TeleGeography rises with time: 1.2 (2019, as quoted by the NATO CCDCOE), nearly 1.4 (early 2023), over 1.5 (early 2026). Many other publications repeat an older value of it.
- **Scope.** The numbers of the ICPC name no status. They do not form a series: more than 1.8 million in 2021, more than 1.5 million in 2024, 1.7 million for 2025, 1.8 million in 2026. They may include cables out of service. This is not stated.
- **Method.** No publisher describes one for the total. SubTel Forum adds the reported "whole-system" lengths. TeleGeography writes "we believe".

**Branches and retired cables.** TeleGeography says "in service", and removes retired cables from its map. Whether branches count in the total is not said. "Whole-system length" at SubTel Forum suggests that they do. Say neither on the site.

**1.48 million km** appears in no source that we could open. We do not use it.

## Circumference and trips

- Equatorial radius of WGS 84: 6,378.137 km [nssdca-earth-fact-sheet], [epsg-7030]. The equator of the ellipsoid is a circle: 2π × 6,378.137 = 40,075.017 km.
- 1,500,000 / 40,075.017 = 37.43. Every length above 1.5 million km gives more than 37.43 trips, so "more than 37" is always true.
- Cross-check: 1,575,319 km give 39.3 trips; 1,511,213 km give 37.7.
- A cable on the seabed lies a few kilometers closer to the center of the Earth than the surface. The comparison uses the length of the cable and one circle, so this does not matter.

`python3 scripts/part-05/loops.py` repeats the calculation, tests it and compares it with the stored values.

## Our own lines beside these numbers

State: trial build of 2026-12-16, 23:23, from `data/raw/cables/`. The collection still grows. When it is final, run `python3 scripts/part-05/loops.py --write` and take the numbers in the panel from `coverage` in `statistics.json`. The site itself still had an older file with 38 cables at that time.

| | Ours | SubTel Forum | TeleGeography |
|---|---:|---:|---:|
| Systems in service | 571 | 523 | 607 |
| Length (km) | 1,284,179 drawn | 1,575,319 reported | over 1,500,000 |
| Drawn by us | | 82 percent | at most 86 percent |
| Trips around the equator | 32.0 | 39.3 | more than 37 |

- **Number: no share can be given.** Our list follows its own rules. It has 141 systems with less than 50 km of line. We do not know which of them the databases count, or how they split systems. Do not write "571 of 607".
- **Length: about four fifths.** This is the fair comparison, as small systems hardly change it.
- **Our lines are shorter than the cables.** 347 of our systems have a published length, together 1,180,613 km. We draw 1,040,112 km for them, 88 percent. Computed courses have no slack and fewer bends, and some published lengths include sections that we do not draw. For 2Africa, for example, 45,000 km are published and 31,243 km drawn, partly because its Pearls section is not in service.
- With published lengths where they exist, our systems have about 1,424,681 km, 90 percent of SubTel Forum's total. So the gap is partly missing cables and partly shorter lines. This is an estimate, not a number for the site.
- **The loops.** Our lines alone give 32 trips, the published total more than 37. The animation must use the published total, and the panel must say so.

Update, December 17, 2026: the numbers above are from the trial build. Recomputed from `src/lib/data/cables.json` as `coverage()` in `scripts/part-05/loops.py` does it: 593 systems, all in service, 1,287,613.6 km drawn, 32.1 trips, 81.7 percent of SubTel Forum's 1,575,319 km and at most 85.8 percent of TeleGeography's 1,500,000 km. 365 systems have a published length, together 1,143,656 km; we draw 1,012,417.8 km of them, 88.5 percent. 148 systems are drawn with less than 50 km. With published lengths where they exist, 1,418,852 km, 90 percent of SubTel Forum's total. The record "2Africa (core system)" now has no published length (`lengthKm` null, the 45,000 km are in `projectLengthKm`) and 30,625 km drawn, so it is not among the 365; Pearls and the Red Sea section are not drawn. So do not write "593 of 607" either. The site takes its numbers from `src/lib/data/cable-facts.json` (593 systems, 1,287,608 km). `coverage` in `data/raw/ocean/statistics.json` (written 2026-12-17T00:50) has the same 593 systems and 1,287,613.6 km, but older published lengths: 1,142,285 km, 0.886 and 1,417,481 km; run `loops.py --write` again.

## "99 percent of intercontinental traffic"

**Do not show the number in the story.** Nobody publishes a measurement of it.

- TeleGeography looked for the origin and found its own FAQ. That page only says that satellites had 0.37 percent of the international *capacity* of the *United States*. It says the data are for 2013, from reports that the FCC no longer collects [tg-myth-99]. **Corrected on 2026-12-17:** that year does not fit. The FCC's own report for 2013 gives 0.02 percent; 0.37 percent lies between its values for 2003 and 2007 (`research/part-07/satellite-traffic.md`). Use neither without its year.
- The same article calls "over 99%" true, but: "we can't do precise calculations without data for intercontinental satellite traffic."
- The ITU repeats "over 99 per cent of intercontinental data traffic" in its report of 2026 without a source [itu-iab-2026]. The FCC writes "are estimated to carry 99%" [fcc-25-49].
- Earlier publications say "well over 95" [unep-icpc-2009] and "more than 97" [enisa-2023]. These are different estimates, not a trend.

If the subject is needed, for the panel:

> Nearly all data between continents travels through submarine cables. "More than 99 percent" is often quoted, also by the International Telecommunication Union. No measurement behind it has been published.

## What must not be said

- "600+" or "700+" cables in service. From 607 only "more than 600" follows, and only with the name TeleGeography beside it.
- 694 or 709 as the number of cables that exist.
- "Exactly 37.43 times", or "37 times" without "more than".
- 523 or 607 next to a length from another publisher.
- "99 percent of Internet traffic", as on the page of the ITU [itu-backgrounder]. That would include all traffic that stays inside a country.
- That 1.5 million km is the length of fiber. A cable holds many fibers.
- That the map shows every cable, or that the loops are made of the lines on the map.
- 3.5 million km as the size of today's network.

## Rejected

| Source or number | Reason |
|---|---|
| Counts of active and planned systems | Another population. Not needed |
| ICPC: 500 systems, 1.8 million km | Round numbers, no status, no method, and they contradict earlier numbers of the ICPC |
| CSIS 2024, UNIDIR 2023 | A number and a length with different scope or date in one paragraph |
| Atlantic Council: 475 "deployed" | Counts planned cables too |
| TeleGeography: 1,010,000 km of new cable in 2026 to 2035 [tg-forecast-2026] | A forecast |
| ChatGPT's answers on a TeleGeography page (500 in service, 1.2 million km) | Not a source |
| FCC: 91 systems | Only systems with a license of the United States |

## Open questions

- How many of the 12 systems of 2026 are among the 523?
- Do the totals include branches and sections on land?
- The date of TeleGeography's count of 607, beyond "2026".
- How many systems are under construction today.

## Retrieval

All pages were opened on 2026-12-16 with a generic client name. The SubTel Forum report was read page by page in its public reader. From TeleGeography only text was read, no map data.

Web search was refused, because the shared budget was used up. The one query sent: "TeleGeography submarine cable FAQ 2026 '1.5 million kilometers' 'active and planned' how many submarine cables are there". Pages were then opened directly.

Refused access and not used: OECD, UK Parliament, European Parliament, Congressional Research Service, UNEP, NOAA, World Economic Forum, Submarine Networks, Ofcom, the FCC website (its document server works), and NGA for WGS 84. The European Commission's digital strategy site limited our requests (429), so we stopped. The World Bank's report "Crossing borders" (2021) and its page on digital development gave no worldwide number.
