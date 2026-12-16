# Part 03: who is using it?

Index of the research behind the third part of the tour, with the decisions and their reasons. Checked on 2026-12-16.

## Result

The story shows seven distributions. Each has its own total, and none can be turned into another.

| Distribution | Shares | Kind | Period | Publisher |
|---|---|---|---|---|
| People in the world | 76.3% online, 23.7% offline | Estimate | 2026 | ITU |
| Mobile connections, world | 36% machines, 64% phones and other personal connections (our calculation) | Estimate | December 2026 | Ericsson |
| SIM cards, Belgium | 40% machines (our calculation) | Measured | End of 2024 | BIPT |
| Mobile data, Belgium | 0.28% machines (our calculation) | Measured | 2024 | BIPT |
| Requests for web pages | 43.5% people, 47.9% other bots, 4.5% Googlebot, 4.2% AI bots | Measured, sorted by a model | 1 January to 2 December 2025 | Cloudflare |
| All requests | around 30% machines | Measured, sorted by a model | July 2025, no exact period | Cloudflare |
| Requests of AI crawlers | 80% training, 18% search, 2% user action | Measured, purpose as declared | 12 months to July 2025 | Cloudflare |

## Files

| File | Content |
|---|---|
| [connected.md](connected.md) | People, connections, data of machines, AI: values, checks, calculations, rejected sources, search queries, checksums |
| [bots.md](bots.md) | Bots and crawlers: why published shares differ, definitions, rejected sources, search queries, checksums |
| `data/raw/machines/connected.json`, `bots.json` | Values as printed, one record each, with place, period, population and total |
| `data/sources/machines-connected.json`, `machines-bots.json` | Source records: address, dates, licence, how each was read |
| `data/calculations/derivations.json`, part `users` | Formula of every share and of every other number in the notes |
| `scripts/data/build_users.py` | Raw records to `src/lib/data/users.json` |
| `scripts/validation/validate.py`, `check_users` | Recomputes everything from the raw records |

## Data file

`src/lib/data/users.json` has three parts:

- `distributions`: `source` (the main one), `period` for display, `observed` (the period as recorded), `kind` (`estimate` or `measured`), `digits` (decimals the published values support), `units` (100, or 1,000 for `belgium-data`), `shares`, and `rows`. A row gives its raw `record`, `source`, `reference` and, if an amount was published, `amount` with `value` in whole units. A row without a record is the rest of 100, which no source prints.
- `figures`: people online and offline, in people.
- `context`: numbers that only the notes use, with their records and sources.

Printed percentages are not changed. The four shares of page requests therefore add up to 100.1.

## Decisions

1. **People: ITU's workbook, 76.3%.** It has one decimal and the same value as the report. ITU prints "2 billion" for the people offline; subtraction gives 1.96 to 2.00 billion.
2. **Mobile connections: Ericsson for both parts.** It is the only current source with people and machines on one basis. The report does not say whether machines are part of the 9.04 billion subscriptions. They cannot be: only 940 million remain after smartphones, tablets, computers and routers.
3. **Data of machines: Belgium.** It is the only open measurement found. World figures do not exist. Ericsson's table has no row for machines, which is a missing value and not a zero.
4. **1,000 blocks for the Belgian data.** In 100 units the machines would fill less than a third of one.
5. **Web: Cloudflare's shares for 2025.** The publisher prints all four parts, names the unit and the period, and documents the classification.
6. **57% and 30% side by side.** They come from the same network and year and the same classification. The difference is the thing counted: pages or all requests.
7. **AI crawlers: the series to July 2025,** because it names all three purposes. The chart of June 2026 has another total and does not print every part.
8. **No growth rates.** No series has both a fixed base and a fixed method.

## Rejected

| Source or figure | Reason |
|---|---|
| All connected things (IoT Analytics 23.8, Ericsson 26.7 billion) | Models, 12% apart, with Bluetooth devices that may never reach the Internet. Mentioned in the notes only |
| A share of machines among all devices | The last tables with both are from 2020 |
| Sandvine's rows for IoT and machine to machine | A vendor's list of apps, not all machines |
| Imperva, Akamai, Fastly as the share of bots | The unit or the population is unclear |
| Wikimedia | Open and exact, but one family of sites that bots like. Used as a second example in the notes |
| Newer Cloudflare values from third parties | Not checked at the source |
| AI traffic (0.31% of mobile data) | One week at one unnamed operator |
| Use of AI (Eurostat, 32.7%) | Sound, but for the EU only and not needed for this story |

## What must not be said

- That more than half of the Internet, of its traffic or of its visitors is bots. The 57% are requests for pages on one network.
- That machines cause 0.28% of the world's data. This is Belgium, mobile networks, 2024.
- That the machines of one scene are those of another. Things with a SIM card and bots are counted separately and have nothing in common but the word.
- That the web is the reverse of the mobile networks. One share counts data, the other requests.
- That bots are attacks, or that "other bots" are harmful. The source does not say what they do.
- That 2 billion people have no access. Most live where there is a signal.
- "9 billion phones" or "9 billion people". They are subscriptions.
- Any product of these shares with the 9.2 ZB of the first part.

## Rebuild and check

```sh
python3 scripts/data/build_facts.py   # source list and manifest
python3 scripts/data/build_users.py   # users.json
python3 scripts/validation/validate.py sources users
pnpm vitest run tests/unit/users-data.test.ts
```

None of them needs a network connection.

## Open points

- **Cloudflare's Year in Review 2026** was not out on 2026-12-16 and was probably due within days. Check it before release.
- **Belgium:** the next edition lowered a wider count of connected things for 2024 by 7%. The same cut would give 38% instead of 40%. It prints no new data volume for machines.
- **China** has more than half of the world's machines on mobile networks. Without it the world share would be near one fifth. This mixes two sources and is only a guide.
- **Licences:** ITU's report allows non-commercial use only. Cloudflare's blog, Ericsson and BIPT have no open licence. We cite figures and draw our own pictures. This is our reading, not legal advice.
