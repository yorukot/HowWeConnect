# Part 02: what we do online

This chapter was removed from the tour. These notes document the original calculations and their sources. Checked on 2026-12-16.

## Result

All shares come from one report: Sandvine, *The Global Internet Phenomena Report*, March 2024, with data for 2023. They are downloads only.

| Statement in the story | Value | Calculation |
|---|---|---|
| Streaming, mobile | 64% (57 on demand, 7 live) | 1,007 of 1,575 MB |
| Messaging, mobile | 2% | 29 of 1,575 MB |
| YouTube, Facebook and TikTok together, mobile | 38.5% | 607 of 1,575 MB |
| Listed apps of Meta, Alphabet and ByteDance, mobile | 45.3% (19.4, 14.8 and 11.1) | 713 of 1,575 MB |
| Netflix | 5% mobile, 10% fixed | 73 of 1,575 MB, 1.4 of 14.5 GB |
| Facebook, TikTok, Instagram and Snapchat together | 34% mobile, 17% fixed | 532 of 1,575 MB, 2.46 of 14.5 GB |

## Files

| File | Content |
|---|---|
| [classifications.md](classifications.md) | Tables 1 to 7: what they measure, denominators, contradictions, rejected reports, search queries, checksums |
| [fixed-vs-mobile.md](fixed-vs-mobile.md) | Method of the report, whether the two networks can be compared, what may be said, other studies |
| [ownership.md](ownership.md) | Owners in 2023, later changes, limits of company sums, names and logos |
| [DATA.md](DATA.md) | Data dictionary: raw tables, ids, and the file the site reads |
| `data/raw/traffic-mix/` | Tables as printed, one file per report, and `ownership.json` |
| `data/sources/traffic-mix.json`, `traffic-method.json`, `application-ownership.json` | Source records: address, dates, licence, how each was read |
| `data/calculations/derivations.json`, part `mix` | Formula of every figure in the story |
| `scripts/data/build_mix.py` | Raw tables to `data/processed/traffic-mix.json` |
| `scripts/validation/validate.py`, `check_mix` | Recomputes everything from the raw tables |

The reports may not be redistributed, so they are not stored here. The two notes on the report list the addresses and SHA-256 checksums.

## Decisions

1. **One report for everything.** Content, apps, mobile and fixed have the same sample, year and direction, so 100% keeps its meaning through the whole story. The 2025 edition has no shares. The 2026 edition is behind a registration form. One table from a newer edition was published openly, but it has no content groups and does not say whether it includes uploads. It is cited only as a check.
2. **Shares of apps are calculated, not copied.** The percentages printed in Tables 6 and 7 fit a smaller total that the report does not define: 1,126 to 1,139 MB instead of 1,575 MB on mobile, and 11.4 to 12.4 GB instead of 14.5 GB on fixed networks. We divide the printed volumes by all downloads. The specification expected 54% for three apps and 63% for three companies. Those sums use the undefined total.
3. **Mobile total: 1,575 MB.** This is the sum of Table 3. The printed total, 1.6 GB, is too coarse to divide by. For fixed networks the printed 14.5 GB is used.
4. **Table 5, not the appendix.** They disagree on five labels. The appendix follows the label order of the fixed table, which suggests a copying mistake. Streaming is 64% by Table 5 and 68% by the appendix.
5. **"Other" is the total minus the listed rows.** It is never split up. On mobile content it includes machine-to-machine and AR/VR traffic, both far below 0.01%. They stay in the raw table.
6. **Company sums contain only listed apps,** with the owners of 2023. Operator content belongs to no company. Later changes (TikTok in the United States, X, Disney+ in India) are in the panel.
7. **Comparisons shown: Netflix, and four social apps together.** Both differences are large and have the same direction in every edition that allows the comparison. YouTube differs by only one to two points.
8. **Never multiplied by the 9.2 ZB of the first part.** That figure is a world estimate for 2026 that includes uploads.
9. **100 drives by the largest remainder method.** Labels show the share, not the number of drives.
10. **Names in plain type, no logos.** The rules of most owners forbid recolouring, and many ask for permission.

## Rounding

- **Mobile:** volumes are printed in whole megabytes, so one decimal of a percentage is supported.
- **Fixed:** YouTube, Netflix and Facebook are printed in tenths of a gigabyte. Their shares are known to within half a point, so the panel shows whole percents.

## Rebuild and check

```sh
python3 scripts/data/build_facts.py   # source list and manifest
python3 scripts/data/build_mix.py     # traffic-mix.json
python3 scripts/validation/validate.py
pnpm vitest run tests/unit/mix.test.ts
```

None of them needs a network connection.

## Open points

- The publisher has not been asked about the total behind Tables 6 and 7 or about the labels of Table 5. That is a decision for the site's owner, as is registering for the 2026 report.
- No independent measurement of both kinds of network was found.
