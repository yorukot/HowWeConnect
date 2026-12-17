# Part 08 verification (Agent H)

Checked on 2026-12-17 by an independent verifier. The aim was to find what is wrong, not to confirm by default. Every "recomputed" value below comes from my own code (scratch scripts outside the repository), reading the raw or cached files directly, not from the agents' scripts. Where I did not recompute something, the table says so.

Status words: **confirmed** (my value equals the claim), **corrected** (the claim or table was wrong and is now fixed), **unsupported** (no evidence for it, or wording goes beyond the evidence), **conflict resolved** (two sources disagreed; the choice is stated), **open** (not settled).

## Corrections made

| File | Old | New | Why |
|---|---|---|---|
| `scripts/part-08/fetch_adoption.py` → `data/processed/part-08/adoption/summary.json` | `onlyInUnSdg` held the latest UN SDG value of Taiwan (96.7, 2024) and of 15 territories; `natureByYear` counted UN survey/estimate marks | Only the year ranges stay; the values and mark counts go to `.work/part-08/adoption/processed/summary-un.json` | UN terms of use forbid redistribution and derivative works; the lead's decision keeps UN SDG data out of `data/`. The rest of `summary.json` is byte-identical apart from these two keys |
| same script → `adoption/economies.csv` | TWN named "China, Taiwan Province of China" (WPP's label) | "Taiwan" | Every other Part 08 table and the lead's decision use "Taiwan". No other output changed (hashes compared) |
| `scripts/part-08/prepare_digital_divide.py` → `divide/country-electricity.csv` | Values read from the UN SDG database copy (214 economies) | Read from the World Bank API (WDI EG.ELC.ACCS.ZS, .UR.ZS, .RU.ZS, 2024; CC BY 4.0); 215 economies (Channel Islands added) | Same numbers for all 214 old rows (0 differences beyond 0.05 points), but now from the licensed source |
| same script → `divide/barriers.json`, `electricity-urban-rural` | "97.8 / 84.5", source `unsd-sdg-database-2026q4` | "97.8 / 84.9", source `worldbank-wdi-electricity-2024` | Conflict: the UN SDG world rural aggregate is 84.5, the World Bank's own WLD aggregate is 84.89. The licensed source wins |
| same script → `divide/country-coverage.csv` | Columns `nature_3g`, `un_sdg_same` (UN SDG flags) | Removed; kept in `.work/part-08/divide/country-coverage-un-flags.csv` | UN terms, as above. All other columns unchanged |
| same script → `divide/meta.json` | Column notes for the removed columns and UN electricity | Notes rewritten for the World Bank source | |
| `data/sources/part08-divide.json` | — | New record `worldbank-wdi-electricity-2024`; `unsd-sdg-database-2026q4` licence and limitations updated | |
| `research/part-08/digital-divide.md` | "at least 86 percent of the people offline" (twice: summary table and regional table, "86 %") | "at least 85.7 percent" / "more than 8 in 10"; regional shares with one decimal (Arab States 87.6 not 88, LDCs 79.6 not 80) | A lower bound must not be rounded up. 1,677.1 / 1,958.0 = 85.65 % |
| same | Rural electricity 84.5 [UN]; "not checked" open question; UN flags described as copied into the table | 84.9 [World Bank]; question settled; flags kept in `.work` | |
| `research/part-08/broadband-pricing.md` | "Half of 206 economies charge less … half more" | 217 economies with a USD price: 106 below USD 10, 3 exactly USD 10.00, 108 above. The 206 is the set with a GNI share (USD median over those 206 would be 9.63) | Counted in ITU's 2025 country sheet |
| `research/part-08/internet-adoption.md` | Taiwan: "Its Internet use is only in the UN SDG database" | New section "Taiwan from its own survey" (MODA, CC0) and a licence row | See [Taiwan](#taiwan) |
| `data/sources/part08-adoption.json` | — | New record `moda-digital-access-2025`; `redistributable` added to all 9 old records | |
| `data/processed/part-08/adoption/taiwan-moda.csv` | — | New, 5 rows (2020, 2022–2025): ever, last 12 months, last 3 months | MODA figure 8 labels and text, CC0 |
| All `data/sources/part08-*.json` | Agents wrote `licence` and `verified` (long text); the repository's records use `license`, `verifiedBy`, `redistributable` | Every one of the 113 records now has a short `license`, a short `verifiedBy` and a boolean `redistributable`. The long `licence` and `verified` texts are kept unchanged in every record (no existing value was changed, except three empty `license` strings in `part08-topology.json`) | 180 fields added |
| `scripts/validation/validate.py` | No check of Part 08 records (they are not in the manifest) | `check_part08_sources`: required fields, kind, web address unless our own calculation, retrieval date, duplicate ids, same address as another file for a shared id, and every `source`/`sources` id named in `data/processed/part-08/**` exists. Runs in the full run and as `validate.py part08` | |

Values the scene agents must update (I did not touch `src/`, `static/` or `tests/`):

- `divide/country-coverage.csv` no longer has `nature_3g` and `un_sdg_same`. Any code reading them must stop.
- Rural access to electricity, world 2024: **84.9**, not 84.5; source `worldbank-wdi-electricity-2024`.
- "At least 86 percent of the offline are within reach" → **"more than 8 in 10"** or "at least 85.7 percent". The lead's `.work/part-08/NOTES.md` line 29 still says "≥86%"; I did not edit the lead's notes.
- `adoption/summary.json` has no `onlyInUnSdg[*].latest` and no `natureByYear`.
- `adoption/economies.csv`: TWN is now "Taiwan".
- Pricing narration: 217 economies, not 206, for the USD 10 median.

## Area A: adoption and population

| Claim | Recomputed | Status | Evidence |
|---|---|---|---|
| World 2026: 6,303.6 M online, 76.3 %, offline 1,958.0 M ("2 billion") | 6,303.6 M; implied population 8,261.6 M; offline 1,958.0 M | confirmed | ITU aggregates workbook, rows "Global and regional totals"; FF2026 text "6.3 billion", "2 billion people remain offline". Re-read online: ff26-internet-use chapter (HTTP 200) still says 76 per cent, 6.3 billion, 2 billion |
| Regional and income offline (Africa 736, Americas 134, Arab States 129, Asia-Pacific 886, CIS 18, Europe 51; LI 527, LMI 969, UMI 359, HI 96; LDC 730, LLDC 347, SIDS 24) | Same (LI 526.5, LLDC 346.5) | confirmed | Workbook |
| `groups.csv` | 308 values against the workbook, 0 differences | confirmed | |
| `country-year.csv`: published values from WDI (2000–2025) and OWID (1990s) | 6,224 values, 0 differences beyond the 4-decimal rounding; no WDI value left unmarked | confirmed | |
| Interpolation, no extrapolation | 853 interpolated values reproduced exactly; 0 gaps between two published values | confirmed | |
| `present.csv`: odds calibration to ITU's regional shares | Population-weighted regional shares equal ITU's (Africa 41.6, Americas 87.30 vs 87.3, …); 2026 online 6,305.5 M, no value 26.3 M, offline 1,968.9 M on WPP 8,300.7 M | confirmed | Differs from ITU's 1,958 M by the population base (WPP vs ITU) and the no-value economies; never show a single country's 2026 value from it |
| Offline with each country's latest published value: "2.3 billion" | 2,328 M | confirmed | |
| Points file (10k): 836,867 points, 237 economies, one point ≈ 10,000 people | Decoded the .bin myself: counts = round(peak population / 10,000) for every economy; alive by year as stated; alive 2026 = 830,066; online 2026 = 6,305.5 M (= share × WPP); worst economy off by 2.6 points (UKR); people per point 6,436–14,843 | confirmed | 100k file: 83,680 points, 52,044–138,445 per point |
| `summary.json` without UN SDG content | It held UN values and marks | **corrected** | See corrections |
| TWN name | "China, Taiwan Province of China" in `economies.csv` | **corrected** | |
| "X percent of the world was online in 1995" | 1990–2004 world values are our sum of country values, not ITU's | caution | `internet-adoption.md` already says so |

## Area B: performance (Ookla, M-Lab)

| Claim | Recomputed | Status | Evidence |
|---|---|---|---|
| 100 GB at 1,000 Mbit/s = 13 min 20 s … at 1 Mbit/s = 9 d 6 h 13 min 20 s | Same (100 × 8 × 10⁹ bit / rate) | confirmed | |
| USA 401.34 → 33 min 13 s; Brazil 292.81 → 45 min 32 s; Taiwan 260.40 → 51 min 12 s; India 90.79 → 2 h 26 min 52 s; Nigeria 43.76 → 5 h 4 min 42 s; alternates DEU, JPN, IDN, EGY, PAK | Same | confirmed | From the country means in `countries.csv` |
| Median of country means: fixed 160.99 (205 economies), mobile 108.42 (164) | Same | confirmed | |
| Range of country means: fixed 45.05× (AFG 15.57 to SGP 701.49), mobile 27.25× | Same | confirmed | |
| Test-weighted mean over countries vs `global.json` | 242.04 vs 241.95 | confirmed | Difference = tests outside any country polygon |
| Mobile faster than fixed in 48 of 164 economies; status counts; log classes 5/21/53/50/70/6 | Same | confirmed | |
| Not covered: BLR, CUB, IRN, PRK, RUS, SYR | Fixed tests 305, 0, 438, 8, 834, 1,257 | confirmed, with note | SYR has more than 1,000 tests and is still "not covered" by the agent's per-capita and border rule. Say "too few tests for the population", not "no data" |
| Country means from the raw Ookla tiles | **Not recomputed.** The two shapefile zips (about 540 MB) were not cached; I did not download them again | open | Internal consistency only |
| Definitions | Ookla README (cached): `avg_d_kbps` is the average of all tests in a tile; fixed tiles are "tests taken from mobile devices with GPS-quality location and a non-cellular connection type (e.g. WiFi, ethernet)"; CC BY-NC-SA 4.0 | confirmed | So "fixed" = phones and tablets on Wi-Fi or Ethernet, and every value is a mean of means, not a median |
| Income groups "as commonly listed" in `internet-performance.md` | Should come from D's `income-groups.csv` (World Bank FY2027) | unsupported wording | Use D's file |

## Area C: pricing

| Claim | Recomputed | Status | Evidence |
|---|---|---|---|
| H.10 rates of 11 Dec 2026 (BRL 5.7299, EUR 1.0790 USD, INR 92.33, JPY 161.33, MXN 19.839, SGD 1.2969, ZAR 17.4525, TWD 33.06, THB 33.96, GBP 1.2918) | Same in `fx-h10-2026-12-11.csv` | confirmed | Cached page, and re-read online (HTTP 200, release date December 14, 2026; Dec. 11 column identical) |
| USD values of the 46 offer rows | 0 differences | confirmed | |
| Headlines: TWN NT$300 = 9.07; IND ₹899 = 9.74; THA ฿214 = 6.30; ZAF R149 = 8.54; DEU €3.99 = 4.31 (next €9.99 = 10.78); MEX next MX$200 = 10.08; BRA R$30 = 5.24; SGP next S$15 = 11.57; JPN next ¥3,135 = 19.43; USA next $35 | Same | confirmed | |
| Brazil: 17 GB or 14 GB? | Offer card "Para uso livre 17GB / Para YouTube 3GB"; "R$ 30/30 dias – 17GB uso livre + 3GB Youtube"; terms "A franquia … de uso livre, é 17GB"; only the FAQ says "17GB sendo 3GB de YouTube" | conflict resolved | 17 GB general use (the agent's choice) |
| India ₹899: "200 GB" | 2 GB a day for 90 days + 20 GB; at most about 62 GB in any 28 days | misleading if drawn as one 200 GB block | Show "2 GB a day for 90 days" or the 30-day amount |
| Thailand ฿214 | UP2U lifestyle pack bundled with a McDonald's code; not labelled time-limited | confirmed with condition | Name it as a bundle |
| ITU 2025 medians: mobile USD 10.00, 1.38 % GNI; fixed USD 23.97, 2.53 % | Same in sheet `medians`; my own median over the country sheet: mobile USD 10.0 over 217 economies; GNI share 1.38 over 206 | confirmed | |
| "Half of 206 economies charge less" | 217 economies: 106 / 3 / 108 | **corrected** | |
| Income groups, mobile % GNI 0.43 / 1.31 / 3.05 / 9.42; USD 15.73 / 8.68 / 6.42 / 5.87; "about twenty times" | Same; 9.42 / 0.43 = 21.9 | confirmed | FF2026 text "about 20 times". My own upper-middle median differs slightly from ITU's sheet (ITU's set of economies differs); the agent reports ITU's own values |
| ITU price data shipped in `data/` | `itu-baskets-series.csv` 23,053 rows (2008–2025), `itu-baskets.csv` 863 rows, `itu-basket-medians.csv` 720 rows | licence issue, open | See [Licences](#licences) |

## Area D: affordability and wages

| Claim | Recomputed | Status | Evidence |
|---|---|---|---|
| 2026 income-group affordability, mobile 0.4 / 1.2 / 2.8 / 8.0 % (world 1.2); fixed 0.9 / 2.5 / 6.2 / 25.3 % (world 2.3); 2025 values; Europe mobile 0.3 | Same | confirmed | Workbook sheet "Affordability data"; note "World Bank classification, 2026 July release" |
| `income-groups.csv`, ratio bounds 17.67–23.0 | Same | confirmed | |
| Working time for 5 GB: GBR 35 min, USA 1 h 37 min, IDN 1 h 11 min, BRA 2 h 13 min, IND 2 h 50 min, PAK 4 h 45 min, MLI 12 h 38 min, BFA 16 h 59 min; shares of a week; mean-wage hours | Same | confirmed | ILOSTAT median hourly earnings, CC BY 4.0 |
| Price recovered from ITU's share × GNI | Within ITU's 3-decimal precision (IDN 15,016.58 stored as 15,000; USA 43.49 vs ITU USD 43.52) | confirmed, assumption noted | Rounding to round tariffs changes results by less than 0.2 % |
| Selection: 51 economies "in" (HI 11, UMI 22, LMI 15, LI 3); two most populous per group | USA/GBR (GBR 69.49 M vs FRA 68.72 M), IDN/BRA, IND/PAK, MLI/BFA; range 0.58 h (GBR) to 22.21 h (LSO) | confirmed | |
| "Taiwan is not among [the economies the World Bank classifies]" (`worldbank-income-fy2027`, scope) | The World Bank API has no TWN (my request: "Invalid value"). ITU's 2025 price file labels TWN "High income" | open | The World Bank's classification spreadsheet was not checked (World Bank web pages refused Part 07). Do not state an income group for Taiwan from the World Bank |

## Area E: AS topology

All from the raw CAIDA files in `.work/part-08/topology/download/` (serial-2 `20261201.as-rel2.txt.bz2`, `20261201.ppdc-ases.txt.bz2`, `20261201.as-org2info.jsonl.gz`), read by my own parser.

| Claim | Recomputed | Status | Evidence |
|---|---|---|---|
| 81,994 ASes, 745,427 links; p2c bgp 168,146, p2c bgp+mlp 1,899, p2p bgp 306,447, p2p bgp+mlp 40,610, p2p mlp only 228,325 | Same | confirmed | |
| Input clique of 18 | Same list (174 … 12956) | confirmed | File header |
| AS15169: 318 links = 292 peers, 19 customers, 7 "providers"; all from BGP paths | Same; all 318 have source `bgp` | confirmed | |
| The 7: AS3356, 6453, 6762, 12956, 52468, 203291, 214292 | Same. 214292 = DECIX-L3-SERVICES (DE-CIX Management GmbH); 52468 = UFINET Panama; 203291 = FRYSLAN, a natural person's registration in NL | confirmed | Do not call them Google's providers (agent already says so) |
| 19 customers: 17 Google ASNs plus AS16766 and AS64269 | Same: 19527, 32381, 33715, 36040, 36383, 36384, 36411, 36492, 41264, 43515, 45566, 139070, 139190, 394089, 395973, 396178, 396982 + 16766 (Island Technology) + 64269 | confirmed | |
| Cloudflare (13335), Amazon (16509), Microsoft (8075), Meta (32934) are two links away, not neighbours; 272 / 269 / 243 / 257 neighbours of AS15169 link to them | Same; also Netflix 2906 (260), Akamai 20940 (276), Fastly 54113 (259), Apple 714 (231), Cogent 174 (140): none is a direct neighbour | confirmed | "Not observed" ≠ "not connected" |
| Rings 1 / 318 / 33,745 / 42,678 / 4,863 / 356 / 32 / 1; graph connected; farthest 7 | Same (BFS over all links) | confirmed | |
| Two links reach 41 % of all ASes | 41.5 % | confirmed | |
| Ring 1 order by cone: Lumen, GTT, Arelion, Tata, NTT, HE, Zayo, Sparkle, PCCW, RETN | 3356, 3257, 1299, 6453, 2914, 6939, 6461, 6762, 3491, 9002 | confirmed | |
| Largest cone AS3356 57,653; AS15169 cone 20; AS24482 10,389 links (10,322 peer), cone 216 | Same (the ppdc line lists the AS itself among its members, so cone = members) | confirmed | |
| 13,029 ASes with customers; 68,969 with cone 1; 30,039 with one link; 481 without organisation; tier 0 = 81,552 | Same | confirmed | |
| AS15169 peers registered in 48 countries | 48 | confirmed | |
| 47 ASNs in 17 organisation records named "Google"; 24 in the graph; 29 in "Google LLC"/"Google, LLC" | Same | confirmed | |
| AS151231 not labelled Google; AS64269 not labelled Meta | `google.json` labels: neither. `RECOGNISABLE` labels only 32934 as Meta. AS151231 appears in `organisations_named_google` with its registry name only | confirmed, with one catch | **`as-nodes.bin` flag bit 1 ("organisation name contains Google") is set for 24 ASes including AS151231 and AS16591 (Google Fiber).** Do not use that bit to colour or label "Google's networks"; use the confirmed list in `google-network.md` |
| RouteViews check: 33.5 % of CAIDA's BGP links; 51 of 318 | 173,303 / 517,102 = 0.3351 | consistent; RIB not re-read | The RIB was deleted after the run; not downloaded again |
| `as-links.bin` holds "what the visualisation needs" | Decoded it: all 745,427 links, each with its type and the looking-glass-only bit. Its link set and mlp-only flags equal CAIDA's file exactly. Only the distinction between "bgp" and "bgp,mlp" is lost | finding | It is a lossless re-encoding of CAIDA's relationship list. `as-names.bin` holds every AS name and 72,392 organisation names (the AS-to-organisation mapping). `data/processed/part-08/topology/nodes.csv.gz` (in the repository) also holds names, countries, degrees and cones for all 81,994 ASes |
| Personal names | Among AS15169's 318 neighbours, at least three organisation names are natural persons (AS203291, AS50763, AS202365); they are in `google.json`, `as-open.bin` (loaded with the scene) and `nodes.csv.gz` | caution | Show the AS name (e.g. "FRYSLAN") in the scene; the organisation name only on selection, if at all |
| CAIDA AUA reading | See [Licences](#licences) | open (user action) | |

Update, December 17, 2026: the files shipped now are not the ones decoded above. The full set of 745,427 links is the prototype that is still in `.work/part-08/topology/bin/as-links.bin` (its header says 745,427 links). `static/data/divide/topology/as-links.bin`, written by `scripts/part-08/build_shape.py`, holds 250,227 links (header `tiers`: 0: 81,552, 1: 88,493, 2: 80,182) and no link known only from looking glasses; its header says "Not CAIDA's whole list." Tier 2 keeps only peer links between two ASes whose customer cones each hold at least 10 ASes, plus AS15169's links and the links of the paths shown. `as-names.bin` now has one column, the AS name of each of the 81,994 ASes, and no organization names. `as-open.bin` (319 ASes, 9,080 links) also holds AS names only. The organization names of AS203291, AS50763 and AS202365 are in none of the four shipped files, nor in `google.json` (which gives organization names for 37 of the 318 neighbors) or `nodes.csv.gz`. `data/processed/part-08/topology/nodes.csv.gz` is still in the working tree and not git-ignored; it holds AS names, countries, degrees and cones for all 81,994 ASes, without organization columns. Flag bit 1 in `as-nodes.bin` now marks only the eight networks that Google names itself (15169, 16550, 19527, 36040, 43515, 139070, 139190, 396982), not AS151231 or AS16591.

## Area F: IPv4 and IPv6

| Claim | Recomputed | Status | Evidence |
|---|---|---|---|
| Ranges cover 2³² once | 206,040 rows, contiguous, end 4,294,967,296, no gap or overlap | confirmed | `.work/part-08/addresses/processed/ipv4-ranges.csv` |
| Partition: registered 3,687,712,672 (85.86 %); multicast 268,435,456; future use 268,435,455; private 17,891,328; this network 16,777,216; loopback 16,777,216; RIR reserved 11,131,168; shared 4,194,304; RIR available 3,413,056; benchmarking 131,072; link-local 65,536; special service 1,024; IANA available 768; documentation 768; IETF protocol 256; broadcast 1 | Same | confirmed | IANA special registry + 224/4 + 240/4 = 592,709,632 independently |
| RIR files vs table | ARIN differs by 512 (AS112 override), APNIC reserved by 512 (TEST-NET override), RIPE by 26,880 (8 ranges also assigned per the NRO file) | consistent | Only US, GB, CH, RO, AE, SI differ from the raw files, by these overrides |
| Apple 17/8: 16,777,984 addresses in 4 records; more than Viet Nam (16,505,344; 102.18 M people) by 1.65 % | Same | confirmed | IANA CSV re-read online: byte-identical to `data/raw/part-08/addresses/ipv4-address-space.csv` ("017/8, Apple Computer Inc.") |
| PK + NG + BD + ET 11,312,192 addresses for 818.45 M people; 212 economies (3.235 bn people) each below one /8 | Same | confirmed | |
| Per person: world 0.444; US 4.60; IN 0.0285; NG 0.0133; TW 1.553 (rank 15); SG 4.99 | Same | confirmed | |
| Amazon at least 178,082,560 (two ARIN holders: 102,036,224 in 1,807 records + 76,046,336 in 177) | Same | confirmed as a lower bound | RIPE/APNIC holdings and AMAZO-47 (4,767,744 in 35/8) not added. Only US, CN, JP hold more than this bound; **do not say Amazon has fewer than Japan** |
| DoD: 300,150,784 addresses; "only the US and China hold more" | Loose (one ARIN holder id, 2,259 records with registrants DNIC, HEADQU-3 Army, NNICN-1 Navy, UNOC Marine Corps): 300,150,784 → only US, CN more. Strict (DNIC registrant only): 11 /8s checked by RDAP = 184,549,376 (less than Japan's 188,719,424), plus DNIC nets in the cached ARIN list outside those /8s = 16,842,752 → at least 201,392,128, more than Japan | confirmed under both groupings | Describe it as "the US Department of Defense (DNIC with Army, Navy and Marine Corps records)". The ARIN net list is truncated at 256 nets, so the strict value is a lower bound |
| IPv6 exact strings (2¹²⁸ = 340,282,366,920,938,463,463,374,607,431,768,211,456, …) | Same with Python integers | confirmed | |
| IANA → RIR: 8,445,440 /32s (0.1966 %), excluding 2002::/16 and 2001::/23; registered 498,259.4 /32-equivalents = 0.0116 % | Same | confirmed | "/12 recent blocks" dates from 2006 (2a10::/12 in 2019): "recent" is loose wording |
| APNIC Labs, 17 Oct–15 Nov 2026: world 44.41 % capable, 40.80 % preferred, 958,116,646 samples; Taiwan 62.40 %; France 84.66 % highest above 20 M people (then IND 76.99, SAU 74.93, DEU 73.20, MYS 73.05); 30 economies under 1 % | Same | confirmed | Re-read online (HTTP 200): World 44.41, TW 62.40, FR 84.66 unchanged |
| ARIN free pool exhausted 24 September 2015 | "On 24 September 2015, ARIN issued the final IPv4 addresses in its free pool" | confirmed | Re-read online (HTTP 200) |

## Area G: digital divide

| Claim | Recomputed | Status | Evidence |
|---|---|---|---|
| Beyond 3G 2026: 282 M (3.4 %) | 8,012.7 M covered of 8,261.6 → 282.0 M | confirmed | FF2026 "approximately 282 million". ITU's rounding of 96.6 % allows 277.6–286.1 M |
| Beyond 2G 149.4 M, 4G 498.1 M, 5G 3,376.7 M; Africa 147.9 M = 52.4 % ("just over half") | Same | confirmed | |
| Offline within reach of 3G, lower bound: 1,677 M | (23.7 − 3.4) % × 8,261.6 = 1,677.1 M (people subtraction 1,676.0); ITU's rounding allows about 1,669–1,685 M | confirmed | "At least 1.7 billion" holds |
| "At least 86 percent of the offline" | 85.65 % | **corrected** | "More than 8 in 10" |
| Series: 2015 beyond 1,632.9 / offline 4,439.1; 2020 543.7 / 3,110.6; 2024 342.5; 2026 282.0 / 1,958.0; falls 1,351 and 2,481 M, 83 % and 56 %; ratio 5.95 | Same | confirmed | |
| Low-income 75.3 %; low + lower-middle offline 1,496 M | Same | confirmed | |
| GSMA 2026: 59 / 38 / 3; 38 / 41 = 92.7 % | Arithmetic confirmed | arithmetic only | GSMA's report needs an account; values come from press copies (`gsma-somic-2026-*`). `gsma-disability-gap-2026` rests on a search excerpt only: avoid it or mark it |
| Electricity: country values, 655 M without | World Bank API (my 3 requests, HTTP 200): 2024 total equal for 214/214 economies, urban 212 equal (rest within 0.05), rural 209 equal (rest within 0.05) | confirmed; source switched | |
| Urban / rural 97.8 / 84.5 | World Bank WLD 97.76 / 84.89; UN SDG 97.8 / 84.5 | **conflict resolved**, corrected to 84.9 | |
| UN SDG flags C/E in `country-coverage.csv` | Removed | **corrected** | |

## Taiwan

**Finding: yes, an official, openly licensed Taiwanese value exists, but it is not ITU's indicator.**

- Source: Ministry of Digital Affairs (MODA), 數位近用調查 2025 (114年), survey page https://moda.gov.tw/digital-affairs/digital-service/dv-survey/18672 (created 2026-01-13); summary PDF https://www-api.moda.gov.tw/File/Get/moda/zh-tw/cdwPJ6nenJuqfxN; full report https://www-api.moda.gov.tw/File/Get/moda/zh-tw/UtFPqDu90WXGz2h. Copies in `.work/part-08/verification/taiwan/`.
- Value: **89.9 percent of nationals aged 12 and older used the Internet in the last three months (2025)**. Text, summary PDF page 17 (printed 15): "12歲以上民眾的上網率只由90.3%略減為最近一年的90.0%及最近三個月的89.9%". Figure 8 (PDF page 18, printed 16) labels, read by me in the PDF text: ever / last year / last three months = 2020 86.6 / 86.3 / 86.0; 2022 87.5 / 87.0 / 86.7; 2023 87.2 / 85.8 / 85.6; 2024 87.6 / 87.0 / 86.6; 2025 90.3 / 90.0 / 89.9. Full report: 99.6 % of ever-users last went online within three months.
- Survey: telephone (CATI, landline and mobile dual frame), 2025-05-19 to 2025-07-18, n = 15,142, "居住於臺灣22縣市12歲以上之本國籍人口" (nationals aged 12+ living in Taiwan's 22 counties and cities; frame 21,251,687), ±0.8 points at 95 %.
- What it measures vs ITU: same recall period (last three months) and any device and place, as ITU's "used the Internet in the last three months". Different population: nationals only, 12+, telephone sample. ITU's indicator covers all individuals, with the age limit set by each country.
- Trap: the report's headline "個人上網率" (90.3 %) is **ever used**, although the report's own indicator table defines 個人上網率 as "最近三個月曾上網者／12歲以上人口數". The often quoted "87.6 % (2024)" is also ever used. Use only the three-month column next to ITU values.
- Licence: MODA site declaration (https://moda.gov.tw/announcement/publicdeclare/951, read in the cached page): "「數位發展部全球資訊網」刊載之所有資料與素材，其得受著作權保護之範圍，採「公眾領域貢獻宣告」（CC0 1.0）發布". CC0 1.0: compatible with everything. The ever-used series 2004–2025 is also on data.gov.tw (dataset 151161, 政府資料開放授權條款-第1版, compatible with CC BY 4.0); that dataset is delisted but its CSV still downloads.
- Not verified: the NCC value that ITU and the UN SDG database use for Taiwan (96.7 % in 2024, ages 16+, face to face, n = 1,145, March–May 2024, according to search excerpts only). commsurvey.ncc.gov.tw answered 403; not asked again. Its recall period is unknown. The two official values differ by about 10 points for 2024 (86.6 vs 96.7).
- TWNIC (88.75 % in 2025, ages 18+, last three months, telephone n = 2,142): copyright, permission form required; not open.
- Done: record `moda-digital-access-2025`, file `adoption/taiwan-moda.csv`, section in `internet-adoption.md`. Not done: merging Taiwan into `country-year.csv` or `present.csv` (it is not an ITU value and has a different population). The lead decides whether Taiwan gets a globe colour; if so, label it "national survey (MODA), ages 12+, 2025; not an ITU value" and keep it out of every world or regional sum.

## Licences

| Data | Licence (quoted or checked) | Shipped in `data/` | Verdict |
|---|---|---|---|
| ITU Facts and Figures 2026 (PDF) | CC BY-NC-SA 3.0 IGO | Rounded values | OK on a non-commercial site; adaptations carry the same licence |
| ITU web chapters, aggregates workbook | "©ITU 2026 All right reserved"; workbook no licence | Values as facts (`groups.csv`, `coverage-usage.csv`) | OK as cited facts |
| ITU ICT Price Baskets workbooks | No licence; ITU website terms: "ITU grants you permission to download, copy and use content for personal, educational, or non-commercial purposes provided that you acknowledge the source … You may not modify, reproduce, distribute, sell, transmit, create derivative works or use the content for any commercial purpose without obtaining prior written permission from ITU" (cached page, quote checked) | `itu-baskets-series.csv` (23,053 rows, 2008–2025), `itu-baskets.csv`, `itu-basket-medians.csv` | **Issue.** The permission covers download, copy and use, not distribution; whether "for any commercial purpose" limits every verb is ambiguous. A full re-cut of ITU's price database in the repository is distribution. D's own record for the same file says "the file itself is not shipped", which contradicts C. Recommendation: ship only the rows the scenes show (the ten-dollar economies and the medians) and keep the series in `.work`, or ask ITU (indicators@itu.int); a user decision |
| Ookla open data | CC BY-NC-SA 4.0 (README, cached) | Country means (`countries.csv`, `download-100gb.csv`, `global.json`) | OK: derived tables carry CC BY-NC-SA 4.0 and Ookla's attribution; the site must stay non-commercial |
| M-Lab | CC0 | `mlab-countries.csv` | OK |
| World Bank WDI, WPP, ILOSTAT | CC BY 4.0, CC BY 3.0 IGO, CC BY 4.0 (ILO rights page quoted by D) | Yes | OK with attribution |
| UN SDG database | UN terms: no redistribution, no derivative works | Was in `summary.json` (A) and `country-coverage.csv`, `country-electricity.csv` (G) | **Fixed** (A, G). One remaining citation: the UNESCO school aggregate (48.0 / 62.0 / 69.7) in `barriers.json` names `unsd-sdg-database-2026q4` as its source; it is a single quoted world fact, acceptable as a citation |
| Fed H.10 | Public domain (Board website policy) | `fx-h10-2026-12-11.csv` | OK |
| Operator pages | All rights reserved | Short quotes and prices in `mobile-offers.json` | OK as facts with quotes |
| IANA registries | CC0 | Yes | OK |
| RIR delegated files | ARIN no terms on the file (Whois/RDAP terms); RIPE NCC copyright statement (unmodified, with identification); APNIC, LACNIC, AFRINIC free use | Aggregates and a Hilbert grid; holder names (45 organisations, no natural persons) | OK as aggregates; the raw files stay unmodified in `data/raw` where shipped |
| APNIC Labs | "(C) APNIC Pty/Ltd. re-use with attribution permitted" | `ipv6-adoption*.{csv,json}` | OK with attribution |
| MODA (Taiwan) | CC0 1.0 | `taiwan-moda.csv` | OK |
| GSMA | © GSMA; report behind an account | Values only | OK as cited facts; `gsma-disability-gap-2026` from a search excerpt only |
| CAIDA (AS relationships, organisations, cones) | Public AUA (cached page, last modified 2022-08-11): "a limited, non-exclusive, non-transferable, non-assignable, and terminable license to copy, modify, and use the data in accordance with this Public Agreement. No license is granted for any other purpose and there are no implied licenses in this Agreement." "If You create a publication (including web pages, papers published by a third party, and publicly available presentations) using data from this dataset, You must cite the data as follows: The CAIDA UCSD [Dataset Name] - [dates used], https://catalog.caida.org/dataset/[dataset-URL]". "You are required to report your publication to CAIDA with a copy of (or a link to) the publication." | `nodes.csv.gz`, `google.json`, `summary.json` in `data/`; prototype binaries in `.work` | **Defensible for the visualisation, not for a full copy.** The AUA expects web pages built from the data, so a page that draws the graph and cites CAIDA is within "use" plus the publication clause. It grants no redistribution in words, and the licence is "non-transferable". `as-links.bin` is a lossless copy of the whole relationship list, and `as-names.bin` / `nodes.csv.gz` reproduce the AS-to-organisation mapping. Shipping those to every browser and into the repository is redistribution in effect. Before release: ask CAIDA (data-info@caida.org) whether shipping the derived binaries is fine, and report the publication. **Both are user actions; no agent should contact CAIDA.** Fallback if CAIDA objects: ship fewer links (tiers 0–1 and the opening) or the RouteViews (CC BY 4.0) graph E measured |
| RouteViews | CC BY 4.0 | `routeviews-check.json` (counts only) | OK |

Update, December 17, 2026: the CAIDA row describes the prototype. The shipped `static/data/divide/topology/as-links.bin` is no longer a copy of the whole relationship list: it holds 250,227 of the 745,427 links and no link known only from looking glasses (see the update under [Area E](#area-e-as-topology)). `as-names.bin` holds AS names only, and `nodes.csv.gz` has no organization columns, so neither reproduces the AS-to-organization mapping. `nodes.csv.gz` is still in the repository with AS names, countries, degrees and cones for all 81,994 ASes. What is left for the question to CAIDA is shipping these derived files: a subset of the links, AS names, and CAIDA's per-AS link counts and customer cones (in `as-nodes.bin` and `nodes.csv.gz`). Asking CAIDA, and reporting the publication, are still open user actions.

## Pages re-read online by the verifier

User-Agent `internet-research/1.0`, one request each, copies under `.work/part-08/verification/`:

| Address | Status | Checked |
|---|---|---|
| api.worldbank.org EG.ELC.ACCS.ZS, .UR.ZS, .RU.ZS (date=2024) | 200, 200, 200 | Electricity values (Area G) |
| api.worldbank.org /v2/country/TWN | 200, "Invalid value" | No Taiwan in the World Bank API |
| itu.int ff26-internet-use | 200 | 76 per cent, 6.3 billion, 2 billion |
| federalreserve.gov H.10 current | 200 | Release December 14, 2026; Dec. 11 column as in the table |
| stats.labs.apnic.net IPv6 (15/11/2026, 30 days) | 200 | World 44.41, TW 62.40, FR 84.66 |
| iana.org ipv4-address-space.csv | 200 | Byte-identical to the shipped raw copy |
| arin.net 2015-09-24 announcement | 200 | Free pool date |
| itu.int ICT prices page | 200 | "New 2025 ICT price statistics available" |
| Taiwan sources (sub-task of this verification): data.gov.tw 151161, its CSV, data.gov.tw licence, moda.gov.tw home, MODA declaration 951, MODA survey page, both MODA PDFs, TWNIC 2025 summary, report.twnic.tw/2025, report.twnic.tw/au.html | all 200 | Taiwan section |
| commsurvey.ncc.gov.tw | 403 | Stopped; not asked again |

Re-checked in cached copies only: Ookla README, Brazil Claro page, ITU FF2026 text, ITU terms of use, CAIDA AUA, MODA PDFs.

## What the narration must avoid

- "86 percent" of the offline within reach: say "more than 8 in 10" (lower bound 85.7 %).
- The offline as people who "never used" the Internet: ITU counts use in the last three months.
- India's ₹899 plan as "200 GB" in one block: it is 2 GB a day for 90 days (+20 GB).
- "Fixed broadband speed" from Ookla without saying it is phones and tablets on Wi-Fi or Ethernet, and a mean of tile means, not a median.
- Amazon "has fewer addresses than Japan": our value is a lower bound.
- The DoD as one network or one record: it is one ARIN holder id that groups DNIC, Army, Navy and Marine Corps records.
- Barrier counts (655 M without electricity, 739 M without literacy, 1.3 bn with disability, 282 M beyond 3G) as parts of the 2 billion.
- Mixing GSMA (unique mobile internet users, own definitions) with ITU (Internet use) in one figure.
- 1990–2004 world shares as ITU figures: they are our sums.
- Taiwan with ITU's 96.7 % (UN copy, not shippable) or with MODA's ever-used 90.3 % / 87.6 % next to ITU values. Only MODA's three-month 89.9 % (2025), labelled as a national survey of nationals aged 12+.
- Taiwan's income group "from the World Bank": the World Bank API has no Taiwan; ITU's file labels it high income.
- Google: "AS15169 is all of Google", any line from Google to Cloudflare, Amazon, Microsoft or Meta, the seven "providers" as Google's providers, a link as a cable or traffic, layout distance as geography. AS151231 is not Google (unconfirmed), AS64269 is not Meta Platforms, and the `as-nodes.bin` Google flag is a name match, not a confirmed list.
- Natural persons' names from registry records on screen without selection.

## Validator

`scripts/validation/validate.py` before my change had no check that read `data/sources/part08-*.json` beyond collecting their ids. After adding `check_part08_sources`:

    $ .venv/bin/python -I scripts/validation/validate.py part08
    1610 checks passed in part08

    $ .venv/bin/python -I scripts/validation/validate.py
    33718 checks passed: 807 sources, 20 measurements, 13 derived values, 48 shares, 89 figures and dimensions of the neighbourhood, 139 figures of the ocean and of places without cables, 593 cables, 50 hubs, 8,262 points for people, 113 Part 08 source records

Exit status 0, no problems. The check scanned 27 distinct source ids named in `data/processed/part-08/**`; all have records.

## Unresolved

- Ookla country means were not recomputed from the raw tiles (zips not cached).
- The NCC Taiwan value (96.7 %) and its recall period: site answered 403.
- The World Bank's income classification of Taiwan (classification spreadsheet not checked).
- ITU's own upper-middle-income median set (my recomputation differs slightly; ITU's published value is used).
- GSMA values rest on press copies; the report needs an account.
- Shipping of the ITU price series and of the CAIDA-derived files: decisions for the user (ask ITU; ask and inform CAIDA).
- RouteViews comparison (33.5 %) not re-run (RIB deleted after E's run).
- Ring-2 and later expansion order and the layout itself were not re-run (5–7 minutes); I checked the data they are built from, the binary link set and the flags.
