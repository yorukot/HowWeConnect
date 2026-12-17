# IPv6: 128 bits, and who reaches it

Checked on 2026-12-17. Tables: `data/processed/part-08/addresses/ipv6-*.{json,csv}`. Source records, named in square brackets: `data/sources/part08-addresses.json`.

## Result

| On screen | Value | Source | Kind |
|---|---|---|---|
| All IPv6 addresses | **340,282,366,920,938,463,463,374,607,431,768,211,456** = 2¹²⁸ | [hwc-ipv6-scale] | calculated |
| Whole IPv4 spaces that fit into IPv6 | 79,228,162,514,264,337,593,543,950,336 = 2⁹⁶ | same | calculated |
| One /96 | 4,294,967,296 = 2³², exactly one IPv4 space | same | calculated |
| One /64, one subnet | 18,446,744,073,709,551,616 = 2⁶⁴ = 2³² IPv4 spaces | same | calculated |
| Share of IPv6 registered by the RIRs | 0.0116 percent (498,259 /32s) | five RIR files, e.g. [ripencc-delegated-extended-2026-12-16] | measured |
| Users able to use IPv6, world | **44.4 percent**, 17 October to 15 November 2026 | [apnic-labs-ipv6-2026-11-15] | measured |
| Highest large country | France 84.7 percent | same | measured |
| Lowest group | 30 economies under 1 percent, e.g. Ethiopia 0.4 | same | measured |

## The numbers, exactly

`ipv6-scale.json` holds every number as a decimal string. Parse it with `BigInt`; a JavaScript `Number` loses digits above 2⁵³.

| Prefix | Addresses | In IPv4 spaces | Note |
|---|---|---|---|
| /128 | 1 | 2⁻³² | one address |
| /96 | 2³² = 4,294,967,296 | 1 | the scene's first step |
| /64 | 2⁶⁴ = 18,446,744,073,709,551,616 | 2³² = 4,294,967,296 | one subnet (RFC 4291: 64-bit interface identifiers) |
| /56 | 2⁷² | 2⁴⁰ | 256 subnets of /64 |
| /48 | 2⁸⁰ | 2⁴⁸ | 65,536 subnets of /64 |
| /32 | 2⁹⁶ | 2⁶⁴ | the unit in which RIR totals are counted here |
| /12 | 2¹¹⁶ | 2⁸⁴ | the size of IANA's recent blocks to RIRs (e.g. 2400::/12 to APNIC) |
| /3 | 2¹²⁵ | 2⁹³ | 2000::/3, where IANA assigns global unicast today |
| /0 | 2¹²⁸ | 2⁹⁶ | everything |

The script asserts: 2¹²⁸ = 340282366920938463463374607431768211456; 2⁶⁴ / 2³² = 2³²; a /96 holds 2³² addresses.

**Suggested staircase for the scene** (SPEC 12.7): the IPv4 square = one /96. Then /88 (256 squares, a 16 × 16 block), /80 (65,536 squares, 256 × 256), /64 (2³² squares, the same picture as the whole IPv4 map, with each cell now a whole IPv4 space). Each step of 16 bits is one "zoom out by 256 × 256". From /64 to /0 needs four more such steps; show them as labelled jumps, not drawn.

**What not to say.** Not every IPv6 address is usable: a /64 is one subnet whatever is in it, and only 2000::/3 (one eighth) is open for global unicast. "Enough for every grain of sand" style comparisons are not checked here; avoid them.

## Allocation is not adoption

IANA has given the five RIRs 8,445,440 /32s, 0.197 percent of all IPv6 [iana-ipv6-address-space]. The RIRs have registered 498,259 /32 equivalents to holders, 0.0116 percent (`ipv6-delegated.json`; per country in `ipv6-adoption.csv`, column `ipv6_registered_slash32_equivalent`). A large registration says nothing about how many people use IPv6: China has the second-largest IPv6 registration (68,596 /32s) and a measured capability far below France's.

## Adoption by economy: one source, one method

**Source: APNIC Labs** [apnic-labs-ipv6-2026-11-15]. It is the only one of the three suggested sources that gives every economy, a world value, a long history, and a licence that allows reuse. Its files say: "(C) APNIC Pty/Ltd. re-use with attribution permitted".

- *Google's IPv6 statistics* measure the share of users who reach Google over IPv6. The page has no licence text and loads its per-country data by script. Not used.
- *Cloudflare Radar* measures the share of IPv6 requests to its own network. Its data API needs an account token, which this work may not use, and its 2026 Year in Review has no IPv6 file. Not used.

**What is measured.** APNIC places a small script in online advertisements: 25 to 30 million a day [apnic-ipv6-method-2025]. The browser fetches test objects.

- *IPv6 capable*: the share of tested users whose browser fetched an object that exists only over IPv6.
- *IPv6 preferred*: the share that used IPv6 for an object offered over both.
- Per-economy results are weighted by APNIC's estimate of Internet users per economy, so the world value is an estimate for Internet users, not for all people.

Use **capable** for the map. It answers "can this connection use IPv6?". Preferred is a few points lower; it depends also on the browser's choice.

**Window.** The default page (16 November to 15 December 2026) has a break in the Chinese sample: from 19 November to 4 December China's measured share fell from about 50 to about 4 percent, with over a million samples a day; from 5 December the sample shrank to about 100,000 a day at about 54 percent [apnic-labs-ipv6-2026-12-15]. That pulls the world down from 44.41 to 42.47. We found no explanation. So the map uses the 30 days **17 October to 15 November 2026**, before the break. Only three economies differ by 10 points or more between the two windows: China, Liechtenstein, Puerto Rico. Both values are in `ipv6-adoption.csv`.

The page's values equal the sum of "capable" over the sum of "seen" in APNIC's daily JSON files for the same days. We checked this for India, Taiwan, the United States, China, France, Brazil and Nigeria; they agree within 0.4 points.

| Economy | Capable | Preferred | Samples (30 days) |
|---|---:|---:|---:|
| France | 84.66 | 83.40 | 22,204,091 |
| India | 76.99 | 73.97 | 115,095,942 |
| Germany | 73.20 | 70.20 | 14,472,363 |
| Malaysia | 73.05 | 71.94 | 8,866,804 |
| United States | 65.68 | 60.44 | 86,694,968 |
| Viet Nam | 65.05 | 63.19 | 26,478,835 |
| Japan | 63.87 | 59.59 | 100,607,468 |
| Taiwan | 62.40 | 58.09 | 14,153,625 |
| Brazil | 60.71 | 58.63 | 39,062,340 |
| United Kingdom | 55.41 | 53.54 | 14,870,482 |
| China | 49.06 | 38.35 | 32,814,397 |
| South Korea | 30.67 | 28.18 | 14,975,487 |
| Indonesia | 30.06 | 29.00 | 40,556,485 |
| Pakistan | 23.94 | 23.19 | 12,304,957 |
| Singapore | 22.10 | 16.25 | 2,421,580 |
| Kenya | 16.73 | 16.55 | 3,373,495 |
| Nigeria | 6.92 | 6.47 | 11,862,346 |
| Egypt | 5.61 | 5.44 | 12,907,575 |
| South Africa | 4.67 | 4.51 | 5,009,525 |
| Ethiopia | 0.42 | 0.40 | 1,158,290 |

Of the 218 economies with at least 10,000 samples: 30 are under 1 percent, 53 from 1 to 10, 60 from 10 to 30, 42 from 30 to 50, 26 from 50 to 70, and 7 at 70 or more.

**Small samples.** 18 economies have fewer than 10,000 samples in 30 days (`low_sample` = 1); show them as uncertain. Russia has 58,566 for 143 million people: the ads reach few users there. Values like Saint Barthélemy, 96.9 percent from 3,274 samples, are not reliable.

## History

World, IPv6 capable, APNIC's 30-day smoothing on 1 January [apnic-labs-ipv6-series] (`ipv6-adoption-history.json`):

| 2014 | 2016 | 2018 | 2020 | 2022 | 2024 | 2026 | 15 Nov 2026 |
|---|---|---|---|---|---|---|---|
| 1.9 | 5.7 | 17.5 | 24.5 | 29.6 | 36.5 | 42.8 | 44.6 |

The file starts on 7 October 2013. The last value is the file's own 30-day smoothing on 15 November; the page gives 44.41 for the 30 days to 15 November (sums over the window). Series for India, Taiwan, the United States, China, France, Brazil and Nigeria are in the same file. India rose from 0.02 percent (2014) to 77 percent. China's points after 15 November 2026 are not comparable with earlier ones.

## Limits

- Users reached by ads, weighted to estimated Internet users; not all people, and not traffic. People offline are not in the denominator.
- Capable means the connection and device can use IPv6, not that most of their traffic does.
- Samples are uneven between economies; see above.
- APNIC's weighting model is its own estimate.

## The narrative must not claim

- That 44 percent of the Internet's *traffic* is IPv6, or that 44 percent of *people* use IPv6.
- That allocated IPv6 prefixes measure adoption.
- That every IPv6 address can be used or handed out.
- That APNIC, Google and Cloudflare values can be mixed on one map.
- That China's December 2026 value shows a real fall.

## Reproduce

```
.venv/bin/python scripts/part-08/fetch_addresses.py           # IANA and RIR files (once)
.venv/bin/python -I scripts/part-08/prepare_ipv6.py --fetch   # APNIC pages and series, cached in .work
```

The APNIC JSON files (about 4 MB each) and saved pages stay in `.work/part-08/ipv6/`; the processed table and history are shipped under the APNIC terms, with attribution "APNIC Labs".
