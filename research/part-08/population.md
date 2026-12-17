# Humanity as points, 1990 to 2026

Checked on 2026-12-17. Source records, named in [brackets]: `data/sources/part08-adoption.json`; those marked * are in `data/sources/space-people.json`. Programs: `scripts/part-08/fetch_adoption.py` (population table) and `scripts/part-08/prepare_population.py` (points). Population: `data/processed/part-08/population/country-year.csv`. Points: `.work/part-08/population/people-10k.bin` and `people-100k.bin`, each with a `.json` beside it. Numbers and checks: `data/processed/part-08/population/points.json`.

## Population of every economy

UN World Population Prospects 2024, medium variant, population on 1 July, 1990–2026, for 237 countries and areas [un-wpp-2024-countries]. They add up to the world: 5,328 million in 1990, 6,172 in 2000, 7,887 in 2020, 8,301 in 2026. Estimates to 2023, projections from 2024 (column `kind`). CC BY 3.0 IGO: may be shipped with attribution.

Why WPP and not the World Bank: WPP has Taiwan (23.0 million in 2026), Kosovo and Western Sahara, has every year to 2026, and its countries add up to its world. The World Bank's totals mostly come from WPP too. Where they differ, it is borders and definitions: Moldova with Transnistria is 20.7 percent larger in WPP, Serbia is without Kosovo, France without its overseas departments.

ITU's percentages imply a slightly smaller world (8,262 million in 2026). Our points of 2026 add up to WPP's 8,301 million.

**Population and Internet use stay apart.** The population table changes only how many points exist in a year. The share of an economy changes only how many of them are online.

## What a point says

- **One point is about 10,000 people of one economy.** Exactly: the people of the economy in its largest year divided by its number of points (`peoplePerPoint` in the header). 208 of the 233 economies with points are within 4 percent of 10,000; all are between 6,400 and 14,900.
- 836,867 points in the file. 830,066 exist in 2026, 532,777 in 1990.
- A point stands at a settlement of its economy, or on the disc of a large one. **Whether it is online says nothing about that place.**
- The points follow the settlements, not the land: dense on the Ganges, in the delta of the Nile, on Java; nearly none in the Sahara or inner Australia.
- **The map of where people live is today's for every year.** Only the national totals change. In 1990 Lagos has the same share of Nigeria's points as today. There was no historical grid we could use (see the end).

Economies with fewer than 5,000 people have no point: Falkland Islands, Niue, Tokelau, Holy See (9,400 people together).

## Method

The method of Part 07 ([people.md](../part-07/people.md)), imported from `scripts/data/build_people.py` without changing it: settlements of GeoNames [geonames-cities500*], parts of cities removed, settlements moved onto land, the people not in the list dealt to the settlements by squares of one degree, settlements spread over discs of 5,000 people per square kilometre. Then, new:

1. **The total of an economy** is its largest population between 1990 and 2026: 2026 for 164 economies, an earlier year for 73, among them China (2021), Japan (2009), Russia (1991), Ukraine (1993), Italy (2014). So every point that ever exists is in the file.
2. **Places** on the disc of a settlement hold at most 2,500 people (Part 07: 100,000). 3.44 million places.
3. **Each economy alone** is cut along Hilbert's curve into n = round(people / 10,000) stretches of equal people. A place belongs to the stretch that holds its middle; a point stands at the place nearest the spot with the shortest way to all places of its stretch (Weiszfeld). So every point belongs to exactly one economy, and every economy has its number of points to within half a point.
4. **Two ranks** per point, fixed for good. Point i on the curve of its economy gets x = frac(a + i/g) and y = frac(b + i/g²), g = 1.3247... (the plastic number; Roberts' sequence R2), with a and b drawn from the fixed seed 2026.
   - **Alive order** sorts the points of an economy by x. The file stores them in this order. Point j of an economy exists in year y when j < round(n · people(y) / people(largest year)). The header lists these counts (`aliveByYear`).
   - **rank_online** is the place of y among the economy's points, (k + 0.5) / n. A point is online in year y when rank_online < share(economy, y).
   Every run of consecutive points of R2 is again spread evenly in both coordinates. So any stretch of a country's curve gets its part of the new people and of the people online. Neither growth nor adoption moves over a country like a front.
5. The same input gives the same file, bit for bit (checked by running twice; SHA-256 in `points.json`).

## How to draw it

Per point: longitude, latitude, economy (from the header ranges `start`, `count`), index j in the economy, rank_online. Per economy and year (a small texture or uniform array): number alive, share online, and whether the share is published, interpolated, calculated or missing.

- Exists: j < alive(economy, year).
- Online: rank_online < share(economy, year) / 100.
- **Share missing: draw the point as "no data", not as offline.** Taiwan is missing in the shipped tables (see [internet-adoption.md](internet-adoption.md)).
- 2025 and 2026: use `present.csv` (calculated). Before: `country-year.csv`.
- Between two years the counts may be blended for motion. That is animation, not data.

Online counts are exact to within a few points: on average 0.7 points off the exact share × people, at most 7.7 points (India 2012, of 127,868). The longest run along the curve without a drawn point is 1.4 to 3.5 times the mean distance between drawn points (random drawing: about 10).

## Files and sizes

File "HWP8": 4 bytes, the length of the header, the header (JSON), then longitude, latitude and rank_online, each uint16 and split into a plane of high bytes and a plane of low bytes. Economy and alive order come from the order of the points.

| Layout, 836,867 points | Raw | gzip -9 | zstd -19 |
|---|---:|---:|---:|
| Chosen: 6 bytes per point, 63 KB header | 5.08 MB | 2.85 MB | 2.53 MB |
| 10 bytes per point (economy and rank_alive explicit), planes | 8.37 MB | 3.00 MB | 2.61 MB |
| 10 bytes per point, plain little-endian | 8.37 MB | 5.74 MB | 5.04 MB |

The ranks are spread on purpose and hardly compress; the coordinates do. Brotli was not available to measure. In memory on the GPU: 836,867 × (3 floats position + 1 index + 1 rank) ≈ 17 MB if expanded to 32-bit values; 6 MB if kept as 16-bit attributes and decoded in the shader.

**Low quality: `people-100k.bin`.** The same method with one point for about 100,000 people of an economy: 83,680 points, 557 KB, 364 KB with gzip. The legend must say 100,000. 24 economies with less than 50,000 people have no point there (0.6 million people together). Between 52,000 and 138,000 people per point; 170 economies within 4 percent. Do not show the 10k file thinned out with the 10k legend, and do not show this file with the 10k legend.

Running time on this machine: 3 minutes 4 seconds for both files when it was quiet (land 9 s, places 23 s, cutting, ranks, file and checks of 10k 45 s, of 100k 69 s, mostly the checks), 4 minutes 12 seconds while other jobs ran (timings in `points.json`). Memory: the land mask alone is 233 MB.

## Checks

In `points.json`:

- No point in the sea.
- Every economy has its people to within half a point; alive counts per year to within half a point.
- People placed in the wrong square of 10 degrees, against the places: 0.014 percent (10k), 0.12 percent (100k).
- Within 50 km of Tokyo 31.6 million people in points, Shanghai 32.0, Delhi 26.2, Cairo 23.1, Mumbai 21.3, Kinshasa 21.0, Lagos 18.1, São Paulo 16.0. These follow the list of GeoNames and its weighting, not city statistics.
- 7,737 points (0.9 percent) share their stored spot (16 bits, about 600 m) with another. Spread them by a few hundred metres when drawing if that shows.
- 2026, with `present.csv`: 6,305.5 million people online in points; ITU says 6,303.6.

## Limits

- All limits of Part 07's method hold: the countryside looks emptier than it is, provinces are uncertain by 10 to 19 percent, the list is old and mixed.
- **Within an economy everybody has the same chance to be online.** In truth fewer people are online in the countryside: 82 percent in cities and 63 percent outside of them in 2026 [itu-ff2026-internet-use-chapters]. The picture does not show this.
- Where people live in 1990 is drawn with today's settlements. Cities grew faster than the countryside.
- Settlements of GeoNames in places WPP does not list (South Georgia, British Indian Ocean Territory, Pitcairn, French Southern Lands) are left out: 4,093 listed people.

## A finer or older picture later

A population grid, today's or historical, would replace the settlements. None could be fetched by a program: GHSL, WorldPop, Kontur and HYDE refused Part 07 or were not to be asked, NASA NEO is closed. HYDE 3.3 (CC BY 4.0) has history but is not to be used. The function `places` of `prepare_population.py` is where people per cell would come in.

## Never say

- "Each dot is a village" or "this dot is offline here." A point is about 10,000 people of a country.
- "Where the Internet arrived first" from the points: inside a country the order of points going online is drawn, not observed.
- "In 1990 people lived here" about a single point: the places are today's.
