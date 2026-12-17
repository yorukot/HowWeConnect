# Fibre between cities, and the coast

Checked on 2026-12-16. Values: `data/raw/connectivity/networks.json`. Source records, named in [brackets]: `data/sources/connectivity-networks.json`.

## Result

- "High-capacity fiber networks carry data between cities." is correct. Keep it.
- Long-distance fibre often follows roads, railways and power lines. This can be said in general. For Taiwan there is one source for the railway, from 2000, and it describes a plan.
- Draw a free line near the general direction of travel. Do not let it follow a named road or railway exactly, and do not label one.
- Last scene: an unnamed stretch of the **Pacific-facing north-east or east coast**.

## What is published

| Fact | Value | Source |
|---|---|---|
| Fibre between exchanges of Chunghwa Telecom, end of 2025 | 2.97 million fibre kilometres | [cht-20f-2025] |
| Fibre from exchanges to customers | 13.68 million fibre kilometres | [cht-20f-2025] |
| Highest rate of one wavelength in its transport network | 400 Gbit/s, since 2024 | [cht-20f-2025] |
| Backbone bandwidth of HiNet, added up by the company | 29,570 Gbit/s | [cht-20f-2025] |
| Research network TWAREN, between main nodes, several routes together | 1.6 Tbit/s | [twaren-architecture] |

A fibre kilometre counts every fibre in a cable. A cable of 10 km with 100 fibres makes 1,000. So 2.97 million is **not** the length of the cables. The report does not define the term; this is its usual meaning.

TWAREN shows what a national backbone looks like: main nodes in Taipei, Hsinchu, Taichung and Tainan, regional access points at universities, and sites in Yilan and Hualien that close a ring round the island [twaren-architecture].

## Along roads, railways and power lines

- **Roads and railways.** A study of the long-haul fibre in the United States found "a significant fraction" next to roads, and roads more often than railways. It mapped 542 conduits; 89.67 percent were used by at least two providers [intertubes-2015].
- **Power lines.** Fibre can lie inside the earth wire at the top of the pylons [wikipedia-opgw]. The Indian grid company reports a telecom network of more than 100,000 km, with fibre in the earth wires of its lines [powergrid-telecom].
- **Railway in Taiwan.** In January 2000 the magazine Business Today described a plan of the Taiwan Railways Administration: two rings of fibre along the tracks, 2,000 km in total, 24 fibres each, 259 stations. The article adds that the power company and the oil company owned long-distance fibre too [businesstoday-2000-tra-fibre]. Today's state was not found.
- **Motorways in Taiwan.** No source that could be opened. Say nothing.

## Wording for the panel

"Between cities, data travels through fibre-optic cables with many fibres. Each fibre can carry several wavelengths of light at once. Such cables often follow roads, railways or power lines. The line shown here is illustrative and is not the route of a real cable."

"Several wavelengths": Chunghwa Telecom counts 1,284 wavelengths at 100 Gbit/s in its transport network [cht-20f-2025]. That is PDF page 32 of the 20-F, at the end of 2025, beside 389 wavelengths at 200 Gbit/s and 15 at 400 Gbit/s. The source record in `data/sources/connectivity-networks.json` lists only the 15 at 400 Gbit/s, and no data file holds the 1,284. The panel should not go deeper: fibre physics is out of scope.

## The last scene

Proposal: the signal leaves Taipei towards Yilan and reaches an invented beach on the Pacific side.

- The view fits: the camera can rise over the open Pacific and turn to North America without crossing the island again.
- It is near Taipei, so the journey stays short.
- A land connection between Taipei and the Yilan area exists in at least one published network [twaren-architecture].
- The west coast faces the Taiwan Strait. It would point the viewer to the wrong ocean.

Conditions:

- No place name for the beach. No building, manhole, cable, sign or fence on the shore.
- The line fades out before the water. It must not end at a point that looks like a facility. Public lists name places on Taiwan's coasts where sea cables land; a precise point could be read as one of them.
- Labels in the last picture: only "Taipei" and "Los Angeles".

Landscape of the Yilan coast was not researched here; the picture needs its own reference.

## What must not be said

- The length of cables in Taiwan. Only fibre kilometres are published.
- "400 gigabits per second between cities" as the speed of the line. It is the highest rate of one wavelength at one company.
- That fibre runs along a certain railway, motorway or power line in Taiwan today.
- That all data from Taiwan leaves by this coast, or that all data crosses the ocean.
- Anything about what comes after the coast.

## Open questions

- Present use of fibre along railways, motorways and power lines in Taiwan. The pages of Taipower did not load.

## Rejected

- A Taipower document on the lease of fibre, seen only in a search summary. It could not be opened, so it is no evidence.
- Length of the RailTel network in India: the company's site did not answer.

## Searches

"台鐵 沿線 光纖 電纜 出租 電信業者 環島 骨幹 公里" gave the article of 2000. "高速公路局 光纖 骨幹網路 ..." was refused because the shared search budget was used up.
