# How fast is the Internet, country by country?

Checked on 2026-12-17. Values: `data/processed/part-08/performance/`. Source records, named in square brackets: `data/sources/part08-performance.json`. Records marked * are in other files of `data/sources/`.

## Result

**One source for fixed, the same source for mobile.** We use Ookla's open data for 2026 Q3 (1 July to 30 September 2026): 105 million fixed tests and 21 million mobile tests, from the Speedtest apps on phones and tablets [ookla-open-data-2026q3-fixed], [ookla-open-data-2026q3-mobile]. Same publisher, same quarter, same kind of test, same statistic. The licence allows us to publish what we derive from it, with attribution, for non-commercial use, under the same licence (CC BY-NC-SA 4.0).

**The number per country is the mean of all its tests.** Each map tile holds the mean of its tests and their count, so the test-weighted mean of the tiles is exactly the mean of all tests. The tiles cannot give the median of the tests. A second statistic, the test-weighted median of the tile means, is in the same table; it ranks the countries almost the same way (Spearman 0.99 for fixed, 0.97 for mobile).

**Coverage.** Fixed: 205 countries with at least 1,000 tests, 23 with fewer, 6 not covered by this release, 5 without any tile. Mobile: 164, 62, 6 and 7.

**There is no verified global median.** The Speedtest Global Index could not be read (see below), and Ookla's open data do not contain one. From the open data we can give two other numbers, both calculated by us:

| Number, 2026 Q3 | Fixed | Mobile | What it is |
|---|---:|---:|---|
| Median of the country means | 161 Mbps | 108 Mbps | Half of the 205 (164) countries are faster. Each country counts once. |
| Mean of all tests in the world | 242 Mbps | 142 Mbps | Each test counts once. The United States has 15 percent of the fixed tests, so this leans towards where people test most. |

Use the first one if the scene needs a global reference, with the words "half of the countries". Do not call either of them "the global median speed".

## On screen

| On screen | Text |
|---|---|
| Question | How fast is the Internet where you live? |
| Globe, fixed | Mean download speed of fixed-broadband speed tests, by country, July to September 2026 |
| Globe, mobile | The same for tests over mobile networks |
| Label beside the legend | Speed tests that people chose to run in an app on their phone or tablet. Not every home. Source: Speedtest® by Ookla®. |
| No colour | "Too few tests" (low_sample) and "No data" (no_data, not_covered). Never draw these as slow. |

Reference points (fixed, mean of tests): Taiwan 260 Mbps, United States 401 Mbps, Germany 187 Mbps, India 91 Mbps, Nigeria 44 Mbps; half of the countries are above 161 Mbps.

Colour scale: the country means span a factor of 45 for fixed (Afghanistan 15.6 Mbps to Singapore 701 Mbps) and 27 for mobile. Use a logarithmic scale. Doubling steps work: 25, 50, 100, 200, 400 Mbps put 5, 21, 53, 50, 70 and 6 fixed countries in the six classes.

## The 100 GB experiment

Idealised time = 100 × 10^9 bytes × 8 / (speed in Mbps × 10^6). The script checks this formula against the table of SPEC §9.4 before it runs; all five rows agree (1,000 Mbps: 13 minutes 20 seconds; 1 Mbps: 9 days 6 hours 13 minutes 20 seconds).

| Country | Fixed download, mean of tests | Tests | Idealised time for 100 GB |
|---|---:|---:|---:|
| United States | 401.34 Mbps | 15,575,253 | 33 minutes 13 seconds |
| Brazil | 292.81 Mbps | 7,650,562 | 45 minutes 32 seconds |
| Taiwan | 260.40 Mbps | 1,495,762 | 51 minutes 12 seconds |
| India | 90.79 Mbps | 5,315,581 | 2 hours 26 minutes 52 seconds |
| Nigeria | 43.76 Mbps | 211,269 | 5 hours 4 minutes 42 seconds |

File: `download-100gb.csv`, with the same rows for the other statistic and five alternates: Japan 322.26 Mbps (41 minutes 22 seconds), Germany 186.87 Mbps (1 hour 11 minutes 21 seconds), Indonesia 81.49 Mbps (2 hours 43 minutes 37 seconds), Egypt 80.42 Mbps (2 hours 45 minutes 48 seconds), Pakistan 23.62 Mbps (9 hours 24 minutes 30 seconds).

**Why these five.** Taiwan, because the project starts there. Then the most populous country of four other world regions, so that nobody picked a country for its speed: South Asia (India), Sub-Saharan Africa (Nigeria), Latin America (Brazil) and North America (United States). They are on four continents and in three income groups (high: Taiwan, United States; upper-middle: Brazil; lower-middle: India, Nigeria; groups as commonly listed by the World Bank, to be confirmed by the affordability research). The result is not the most dramatic one possible: the slowest measured countries (Afghanistan 15.6 Mbps, Ethiopia 21.6 Mbps, Libya 23.4 Mbps) are left out, and Brazil is faster than Taiwan. Europe has no place in the five; Germany is the alternate for it (Russia, the most populous country in Europe, is not covered).

**Within a country the spread is large.** In India, a tenth of the fixed tests are in tiles with a mean below 36 Mbps and a tenth above 146 Mbps. In Taiwan the same range is 190 to 319 Mbps; in Nigeria 15 to 76 Mbps. So "India: 2 hours 27 minutes" is the time at the average result of a test, not the time of every household.

**What the experiment must say.** It is an idealised model: no protocol overhead, no slow server, no Wi-Fi problem, no congestion, and the speed of a speed test, not the speed of a game store. It must not say "it takes 5 hours in Nigeria". It can say "at the average speed measured in Nigeria".

## Sources compared

| Source | Statistic | Measured or advertised | Who tests | Period | Coverage | Licence | Used |
|---|---|---|---|---|---|---|---|
| Ookla open data (tiles) [ookla-open-data-2026q3-fixed] | Mean per 610 m tile, with test count | Measured | People running the Speedtest app on Android or iOS with GPS location; fixed = Wi-Fi or Ethernet, mobile = cellular | Quarter (latest: 2026 Q3) | 233 countries with tiles | CC BY-NC-SA 4.0 | **Yes, for the globe, the experiment and Explore** |
| Speedtest Global Index [speedtest-global-index] | Monthly median per country (not confirmed) | Measured | All Speedtest users | Month | Not confirmed | Unknown | No: HTTP 403 with a robot check; terms not readable |
| M-Lab Monthly Stats [mlab-monthly-stats-2026q3] | Percentiles 1 to 99 per country and month, with test count | Measured, one TCP stream (NDT7) | "Typically run by users who suspect a problem or are doing research"; fixed and mobile not separated | Month | 243 countries | CC0 1.0 | As a cross-check only |
| Cloudflare Radar [cf-yir2026-performance-method] | Trimean of tests per network | Measured | Users of Cloudflare's speed test | Sep to Nov 2026 | Chosen networks only | CC BY / CC BY-NC | No: country values only through an API that needs a token |
| Opensignal | Not read | Measured (not read) | Not read | Not read | Reports per operator and market (seen in search results) | Not read | No: HTTP 403; no open country table found |
| OECD broadband portal | A median fixed speed based on Ookla data, seen only in a search result, not verified | Measured (by Ookla) | As Ookla | Quarter | 38 OECD members | Not read | No: HTTP 403; OECD members only, so no Taiwan, India or Nigeria |
| ITU [itu-handbook-2026]* | Subscriptions by advertised speed class (i4213tfbb) | **Advertised**, not measured | Operators report | Year | ITU members | See itu-handbook-2026 | No; context only |

The ITU handbook explains why sources disagree: "Each agent applies different methods and sample frames and hence, results may diverge somewhat" (Box 16, page 195, PDF 207). Its speed indicator counts subscriptions "broken down by advertised download speed" (i4213tfbb, page 43, PDF 55). Advertised speed is a promise in a contract, not a measurement. Part 08 does not use it.

## How much the method matters

The same quarter, two kinds of test:

| Country | Ookla fixed, mean of tests | M-Lab NDT, median of each month (Jul, Aug, Sep 2026) |
|---|---:|---:|
| Singapore | 701 Mbps | 64 to 68 Mbps |
| United States | 401 Mbps | 123 to 131 Mbps |
| Taiwan | 260 Mbps | 89 to 92 Mbps |
| Brazil | 293 Mbps | 76 to 78 Mbps |
| India | 91 Mbps | 30 to 31 Mbps |
| Nigeria | 44 Mbps | 9 to 10 Mbps |

Over 155 countries with at least 1,000 tests in both (148 for upload), the order of the countries agrees fairly well (Spearman 0.80 for download, 0.76 for upload), but the Ookla value is a median 4.5 times the NDT value. Mean against median explains a part. The rest is the test and the people: NDT "is a single-stream performance measurement" [mlab-monthly-stats-2026q3], and the two tools have "significant differences in both the test design and implementation, and in the infrastructure used to perform measurements" [macmillan-2023-ookla-ndt7]. A paired study of 80,000 tests in 126 households found that the two tools agree in most lab conditions, that Ookla reports more on paths with high latency, and that NDT7 results vary much and some Ookla servers under-perform [macmillan-2023-ookla-ndt7]. Latency hardly agrees (Spearman 0.33): M-Lab gives the minimum round-trip time of each test, Ookla the mean idle latency, each to its own servers.

This is why one source fills the globe. M-Lab is not in any scene; its table (`mlab-countries.csv`) is kept for checks and for the methodology panel.

## Fixed against mobile, upload and latency

- Mobile is faster than fixed in 48 of the 164 countries with both (for example India: mobile 146 Mbps, fixed 91 Mbps; South Korea: 360 against 298; South Africa: 101 against 78). The fixed and mobile orders agree only moderately (Spearman 0.64). This supports SPEC §9.2.
- Upload: the median country uploads at 55 percent of its download on fixed and at 20 percent on mobile. Germany: 187 Mbps down, 65 Mbps up.
- Latency: fast is not always near. Japan's fixed tests average 322 Mbps, with a latency of 17 ms (median of tile means); Taiwan's average 260 Mbps, with 6 ms. Across countries, download and latency are only moderately related (Spearman −0.61 fixed, −0.51 mobile). Ookla's `avg_lat_ms` is latency without load (the loaded latency is in other columns), measured to the test server; it is not the time to any website. The README does not say which server. Means of latency are pulled up by a few very slow tests; the median of tile means is 20 to 25 percent lower in the median country. For latency, prefer the `test_weighted_median_of_tile_means` row.

## Method

`scripts/part-08/prepare_performance.py`, about 4.5 minutes.

1. Reads the table of the two shapefiles (2026 Q3) straight from the zip. The table has the tile centre (`tile_x`, `tile_y`), so the polygons are not needed.
2. Puts each tile centre in a country of Natural Earth 1:10m admin-0 [natural-earth-countries]*. Centres outside every polygon go to the nearest country within 0.05° (about 5 km): 1.9 percent of the fixed tests and 2.4 percent of the mobile tests. 0.06 and 0.09 percent stay unassigned (sea, ships).
3. Per country: tests, tiles, and for download, upload and idle latency the two statistics. Rounded to 0.01 Mbps and 0.1 ms.
4. Status per row: `measured` (at least 1,000 tests in the quarter), `low_sample` (fewer; value kept), `not_covered` (value empty, see below), `no_data` (no tile).

Country codes: ISO 3166 alpha-3 from Natural Earth (`ISO_A3_EH`). Somaliland is counted in Somalia, Northern Cyprus and the UN buffer zone in Cyprus, Kosovo as XKX. The British bases on Cyprus, Guantánamo Bay, Siachen and uninhabited claims are left out. Natural Earth draws French Guiana, Guadeloupe, Martinique, Réunion and Mayotte as part of France, so their tests are in France's value.

**Not covered: Cuba, North Korea, Iran, Russia, Belarus, Syria.** Each has fewer than 75 fixed tests per million inhabitants in this release (population as given in Natural Earth); the median country has about 16,000. Every one of their few tests lies in tiles within 0.1° of another country (mobile in Russia: 97 percent), with a median distance to the border under 1 km: these are border tiles, not the country. Cuba has no tile at all. Ookla's README says that on 2026-04-16 "supported regions have been updated. Users may notice that certain geographic areas are no longer available in the current data set" [ookla-open-data-readme]; it names no country. Show these as "no data". Do not explain why; we do not know.

**Low sample.** 23 fixed and 62 mobile countries have fewer than 1,000 tests, most of them small islands, but also Burundi, the Central African Republic and South Sudan (mobile). Eritrea has 66 fixed and 9 mobile tests. Their values exist but should not be coloured as if they were as certain as the others.

## What the narrative must not claim

- That a country "has" this speed. These are speed tests that people chose to run, on phones and tablets; Wi-Fi and the device can limit the result; people who test often count more.
- That "fixed" means a cable to the home. In these data it means a phone or tablet on Wi-Fi or Ethernet. By this definition a phone on Wi-Fi from a 4G or 5G router also counts as fixed.
- That this is the speed people pay for. Advertised speed is a different quantity (ITU i4213tfbb).
- That the values are medians. They are means of tests. Do not put them next to median values from the Speedtest Global Index, from news, or from M-Lab.
- That a missing country is slow, or that Russia, Iran or Cuba have no Internet.
- That the experiment's duration is what a download will take.
- That 242 Mbps or 161 Mbps is "the world's Internet speed".

## Licence and what may be shipped

- The processed tables (`countries.csv`, `global.json`, `download-100gb.csv`) are derived from CC BY-NC-SA 4.0 data and may be published on the site, on three conditions: name the source with the attribution text in `global.json`; non-commercial use (the project already ships CC BY-NC data of Cloudflare); and the derived tables carry the same licence. The suggested attribution includes "Ookla trademarks used under license and reprinted with permission."
- The raw Ookla files are not kept (540 MB). `--fetch` downloads them again; the checksums are in the source records. Ookla warns that re-aggregation for privacy requests can change a later download slightly.
- The M-Lab files are CC0 and small, so they are kept in `data/raw/part-08/performance/mlab/`.

## What failed or was refused

- speedtest.net (Global Index): HTTP 403 with a robot check. Stopped; no copies on other domains used.
- oecd.org (statistical release of October 2026 on broadband): HTTP 403. Stopped.
- insights.opensignal.com: HTTP 403. Stopped.
- Cloudflare Radar API: needs a token; not used.
- M-Lab: the manifest named in its knowledge base answered 404; the file links on the statistics page worked. pyarrow is not installed, so `prepare_mlab_stats.py` carries its own small Parquet reader. It checks itself: p25 ≤ p50 ≤ p75 holds in every download and upload row.

## Historical performance

Not prepared. The open data go back to 2019 Q1, so the same method could give a series, but each quarter is about 360 to 550 MB (fixed and mobile together), and this work was limited to one quarter per layer. If a history is wanted, two quarters (2019 Q3 and 2026 Q3) of the same method would be enough for "then and now".

## Reproduce

    .venv/bin/python -I scripts/part-08/prepare_performance.py --fetch   # 560 MB into .work/part-08/performance/
    .venv/bin/python -I scripts/part-08/prepare_performance.py
    .venv/bin/python -I scripts/part-08/prepare_mlab_stats.py --fetch
    .venv/bin/python -I scripts/part-08/prepare_mlab_stats.py

## Open questions

- Should the globe show `low_sample` countries in a pale colour or as "too few tests"? We suggest the latter.
- The income groups of the five countries should come from the affordability research, not from this file.
- Should Explore show the median of tile means for latency and the mean for speed? We suggest one statistic per metric, stated in the panel.
