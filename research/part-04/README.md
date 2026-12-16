# Part 04: how data travels

Index of the research behind the fourth part of the tour, with the decisions and their reasons. Checked on 2026-12-16.

## Result

The story follows a signal from a flat in Taipei to the coast. The kinds of equipment and their order come from standards, rules, data sheets and reports. The street, the base station, the provider's building and the six networks are invented.

| Statement | Number | Kind | Date | Source |
|---|---|---|---|---|
| Fixed lines in Taiwan with fibre for all or part of the way (FTTx) | 63.9% of 7.47 million | Our calculation from counts | October 2026 | NCC |
| Cable modem, ADSL | 33.5%, 2.6% | Our calculation from counts | October 2026 | NCC |
| Homes on one shared fibre | up to 64 | Standard, not a survey | 2008 | ITU-T G.984.1 |
| Licences for large base stations in Taiwan | 60,383 for 4G, 67,966 for 5G | Count | 30 November 2026 | NCC |
| Mobile backhaul, world without North East Asia | about half microwave, half fibre | Estimate, read from a chart | 2025 | Ericsson |
| Mobile backhaul, China and North East Asia | about 6% microwave | Estimate, read from a chart | 2025 | Ericsson |
| Networks visible in routing | 80,171 | Count at one observation point | 16 December 2026 | CIDR Report |
| Networks only at the end of a path | 85% of them | Our calculation from counts | 16 December 2026 | Huston |
| Providers and carriers | 10,200 | Published | 2021 | PCH |
| Exchange points | 911 and 1,334 entries | Counts with different rules | 16 December 2026 | PCH, PeeringDB |
| Taipei to Los Angeles over the globe | 10,906 km | Our calculation | - | coordinates of the cities |

Counts that change every day are rounded on screen. The exact values are in the raw records.

## Files

| File | Content |
|---|---|
| [residential-connectivity](../residential-connectivity/README.md), [ethernet-and-wifi](../ethernet-and-wifi/README.md), [fiber-access](../fiber-access/README.md) | The flat, its devices and cables, the way down to the street |
| [cellular-connectivity](../cellular-connectivity/README.md), [network-backhaul](../network-backhaul/README.md) | The base station and the line behind it |
| [isp-architecture](../isp-architecture/README.md) | The provider and the equipment room |
| [network-interconnection](../network-interconnection/README.md), [internet-exchange-points](../internet-exchange-points/README.md) | Independent networks, peering, transit, BGP, the invented topology |
| [terrestrial-backbone](../terrestrial-backbone/README.md) | Cables between cities, the coast |
| [architectural-references](../architectural-references/README.md) | Buildings, streets, ducts |
| `data/raw/connectivity/*.json` | `facts` (numbers with period and population) and `dimensions` (sizes with tolerance) |
| `data/sources/connectivity-*.json` | Source records: address, dates, licence, how each was read |
| `data/calculations/derivations.json`, part `travel` | Formula of every figure in the notes |
| `scripts/data/build_travel.py` | Raw records and layouts to `src/lib/data/travel.json` |
| `scripts/validation/validate.py`, `check_travel` | Recomputes every figure and compares the layouts with the researched ranges |
| `tests/unit/travel-data.test.ts` | Citations, placeholders, and a pattern for each claim that must not be made |

## Data file

`src/lib/data/travel.json` has one part, `figures`. Each has `value`, `unit`, `digits` (negative: rounded to tens, hundreds, thousands), `scale`, `kind`, `date`, `sources`, `records` (raw facts) and `layout` (files of the invented neighbourhood). Shares also have the two counts they come from, `part` and `whole`.

| Kind | Meaning |
|---|---|
| `measured` | A count or measurement as published |
| `estimate` | An estimate of the publisher |
| `published` | A value from a standard, a definition or a survey |
| `calculation` | Our arithmetic with published values or with the layout |
| `decision` | Our own choice for the model. It has no source |

Run `build_travel.py` again after every change of a layout: lengths and distances are measured there.

## Decisions

1. **One flat with all three ways to connect.** A computer on a cable, a laptop on Wi-Fi, a phone on a mobile network. How many homes have all three is not known.
2. **Fibre into the flat.** It makes the path visible. The notes say that this is not every home, and that FTTx also counts lines that end in copper.
3. **Terminal and router as two devices.** Both forms exist in Taiwan. No count was found.
4. **Base station on fibre.** The notes name microwave and copper beside it, with Ericsson's split and its limits.
5. **The estimate for 2025, not the forecast for 2030.** The research also has 49% and 51% for 2030. Both leave out North East Asia, and the sentence always says so.
6. **Licences, never sites.** Most stations share a building or mast with another one.
7. **Two separate lines for home and mobile.** They meet in larger networks. One company can run both in the same buildings.
8. **Six invented networks without real names.** A name beside a line would be a statement about contracts and routes.
9. **About 80,000 networks,** rounded, with date and observation point. Another collector counts 89,078. No point sees them all.
10. **The line ends on an unnamed beach.** It fades out and reaches no building. Nothing is said about what follows.

## Simplifications

- The signal is slowed down, shown in one direction and drawn larger than any cable from afar.
- Waves are a few arcs between two devices. Real ones spread in all directions.
- One small site of one operator. Real roofs are often more crowded.
- Lines on the map are no routes. In greater Taipei they follow main roads that we chose, between cities they show the general direction.
- Marks of one city are drawn some kilometres apart.
- All five networks at the exchange point exchange traffic with each other. In reality each pair has to agree.

## What must not be said

Each README above has its own list. `tests/unit/travel-data.test.ts` turns them into patterns and checks the notes and the names on screen. It does not read the sentences of the tour in `narrative.ts`.

## Rebuild and check

```sh
python3 scripts/data/build_facts.py    # source list and manifest
python3 scripts/data/build_travel.py   # travel.json
python3 scripts/validation/validate.py travel sources
pnpm vitest run tests/unit/travel-data.test.ts
```

None of them needs a network connection.

## Open points

- **Layouts outside the researched ranges.** `validate.py travel` lists them. On 16 December 2026 none was left. Either the layout changes, or the deviation goes into `EXCEPTIONS` with its reason.
- **Copy of one rule.** The sizes of ducts and handholes come from a copy on a law site [tw-telecom-facility-specification]. The regulator's own page refused automated access.
- **Taiwan:** no figures were found for fibre into the flat alone, for terminals and routers in one device, for the splitting ratio, for microwave at base stations, or for the inside of a provider's equipment room.
- **Two counts of networks** (80,171 and 89,078) differ, and the sources do not say why.
- **Counts of 16 December 2026** grow old. The notes print the date beside them.
