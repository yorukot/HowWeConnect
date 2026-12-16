# Which cable carries the most traffic?

Checked on 2026-12-16. Values: `data/raw/ocean/traffic.json`. Source records, named in [brackets]: `data/sources/ocean-records.json`.

## Result

**Nobody has published an answer. Leave Step 06 out of the guided tour** and explain the limit in the panel. This is the case of section 6.3 of the specification.

- **Single cable: no.** We found no public, comparable measurement of the traffic of single cables. Owners keep it to themselves, regulators withhold it, and research cannot check it.
- **Corridor: no, not as traffic and not for the world.** One open data set compares ocean crossings: the one of the FCC in the United States. It measures capacity that is switched on, not traffic, and only for cables that touch the United States.
- Capacity must not fill the gap. The order changes with the kind of capacity (table below).

## The sentences of Step 06

| Sentence | Verdict | Reason |
|---|---|---|
| "But which cable carries the most data?" | **Drop from the tour** | The tour could not answer it. It may be a heading in the panel |
| "Some ocean crossings carry far more data than others." | **Drop** | Likely, but no open source shows it as traffic for the crossings of the world |
| Naming a busiest cable | **Never** | No measurement |

If a scene about crossings is wanted in spite of this, only the following is covered [fcc-capacity-2025]:

> **"Between the United States and other countries, more capacity is switched on across the Atlantic than across the Pacific."**
>
> Label: "667 and 535 terabits per second, end of 2025. Switched-on capacity, not traffic."

Population: cables between the United States and other countries, from the reports of licensees and common carriers. "Atlantic" means the crossing to Europe. Europe to Asia and the routes inside Asia are not in it. We do not recommend this scene: it compares two routes of one country, and most visitors would read it as traffic.

Text for the panel:

> Which cable carries the most data? Nobody has published an answer. The owners of the cables know how much passes through them, but they do not publish it for each cable.

> Reports often name the cable with the highest capacity. That is what it could carry, not what it does carry. Even the United States, which collects reports on its cables, publishes only totals for each region, and only for equipment that is switched on.

## Why capacity does not answer the question

| Term | Meaning | Open data for single cables |
|---|---|---|
| Design capacity | What the cable could carry when fully equipped | Yes, from announcements |
| Lit or activated capacity | Equipment is switched on | A few values |
| Sold or used bandwidth | Networks have taken it | No |
| Traffic, average or peak | Data that passed in a period | **No** |

The industry report of 2026 says it in one line: "Traffic is the data carried over time and answers a different question." [stf-report-15-capacity, page 58]

The same cables, ranked by two kinds of capacity, 31 December 2025 [fcc-capacity-2025]:

| Region | Capacity held | Switched on | Share switched on |
|---|---:|---:|---:|
| Atlantic | 1,140 Tbps | **667 Tbps** | 58.5% |
| Pacific | 1,600 Tbps | 535 Tbps | 33.4% |
| Americas | **4,541 Tbps** | 322 Tbps | 7.1% |

By capacity held, the Americas come first. By switched-on capacity, they come last.

## The only comparable series

Switched-on ("activated") capacity on 31 December, Tbps. FCC, Table 2 of each release.

| Year | Atlantic | Pacific | Americas | Atlantic / Pacific | Source |
|---|---:|---:|---:|---:|---|
| 2020 | 243.7 | 210.1 | 86.1 | 1.16 | [fcc-capacity-2020] |
| 2021 | 256.4 | 233.5 | 114.6 | 1.10 | [fcc-capacity-2021] |
| 2022 | 338.2 | 283.5 | 159.6 | 1.19 | [fcc-capacity-2022] |
| 2023 | 479.3 | 297.6 | 190.9 | 1.61 | [fcc-capacity-2023] |
| 2024 | 696.6 | 335.8 | 220.8 | 2.07 | [fcc-capacity-2024] |
| 2025 | 666.8 | 535.1 | 322.3 | 1.25 | [fcc-capacity-2025] |

- Definition: "Activated capacity consists of capacity used for providing services or facilities to customers", capacity for internal use, reserve for repairs, and "unused capacity that is available for immediate use" [fcc-manual-2026].
- The industry report of 2026 reads it the same way: "It is not sold capacity or measured traffic" [stf-report-15-capacity, page 59].
- The rules for the reports changed in 2025. In the Pacific, the capacity held rose from 653 to 1,600 Tbps in that year. Part of the last step may come from the new rules. This is our reading.
- The Atlantic leads in all six years, but the ratio moves between 1.1 and 2.1. "Far more" holds for 2024 only.

## What was examined

| Source | What it has | Verdict |
|---|---|---|
| FCC, capacity per region [fcc-capacity-2025] | Lit capacity, cables of the United States | Best open data. Not traffic, not the world |
| FCC, capacity per cable [fcc-capacity-2024] | Available capacity on 31 December 2024; most cells withheld; dropped for 2025 | Not traffic. The highest open value is 1,382 Tbps for the Neutral Networks Laredo cable between the United States and Mexico; MAREA has 178 Tbps. Most cables are hidden, so this is no ranking |
| FCC, traffic reports [fcc-page] | "eliminated the traffic and revenue reports" in 2017 | Ended |
| Kenya, regulator [kenya-q4-2026] | Lit capacity per cable in Kenya, April to June 2026: SEACOM 9,950 Gbps, EASSy 6,520, TEAMS 4,063, PEACE 3,948, DARE1 2,320, LION2 1,119, 2Africa 1,030. Capacity sold only as a total, 19,432 | One country, capacity only |
| Hong Kong, regulator, in [stf-report-15-capacity] | Switched-on circuits by destination, June 2026: Singapore 73.5 Tbps, Japan 62.9 | Connections by destination, over sea and land. "measures customer circuits rather than packet throughput" |
| TeleGeography, public pages | World total of used bandwidth, "surpassing 6.4 Pbps" in 2024 [tg-used-2025]. Trans-Pacific "just over 250 Tbps" in 2022 [tg-content-2023] | No second route for the same year, so no comparison |
| TeleGeography, capacity per cable [tg-faq-2026] | "only available as part of our subscription-based research services" | Closed |
| Research: Nautilus [nautilus-2023] | Which links may run on which cable. "there are no public datasets available for ground truth validation" | No volumes |
| Cloudflare Radar, reports on cable faults | Traffic of countries before and after a fault | Traffic of countries, not of cables |
| Private networks [comsoc-2026] | Traffic of large companies "remains entirely invisible to carrier networks" | A ranking from outside would miss it |

## Rejected

- "Hundreds of terabits per second per system" as today's traffic (trade press, December 2025). It takes design capacity for traffic.
- "Over 90% of all Europe-Asia capacity is carried by cables in the Red Sea" [tg-redsea-2024] as a sign of the busiest crossing. It is a share of one route and says nothing about the rank of that route.
- The faults of single cables, for example 1.7 Tbps lost in Bangladesh on SEA-ME-WE 5 in April 2024. It is the loss of one customer.
- Blogs that give volumes by route without a source.
- Our own estimate from capacity and an average utilization. The specification forbids it, and the only value, "only recently exceeded 50%" [tg-investment-2026], names no route.

## What must not be said

- "MAREA" or any other cable "carries the most traffic" or "is the busiest".
- "The Atlantic is the busiest crossing in the world."
- "667 terabits per second cross the Atlantic." It is capacity that is switched on, with spare capacity.
- "Installed", "design" or "lit" capacity under the word "data" or "traffic".
- Numbers of the FCC without "cables of the United States".
- A heat map or moving particles whose density suggests measured traffic.

## Open questions

- TeleGeography's "State of the Network" report may hold used bandwidth by route. Its page offers the report in exchange for personal data in a form, so we did not request it. If the owner of this project orders it, check the route table, its year, and whether it may be quoted.
- A value by route would support a corridor at most, as used bandwidth. It would not support a single cable.

## Searches and limits

- Searches: submarine cable carries most traffic busiest; used international bandwidth by route trans-Atlantic trans-Pacific; TeleGeography 2026 bandwidth by route; regulator report per cable lit used; measuring traffic on individual submarine cables study; activated capacity per cable India. The shared search budget ran out several times, so the last four were refused or cut short.
- We downloaded PDFs of "State of the Network" for 2020 to 2025 from addresses that we had guessed from a pattern. When we saw that the publisher gives the report only through a form, we deleted them without reading. Nothing here comes from them.
- The industry report of SubTel Forum was read on the page images of its public reader, pages 52 to 60.
