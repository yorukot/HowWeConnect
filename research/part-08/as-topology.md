# The shape of the Internet: the AS graph for Scene 04

Checked on 2026-12-17. Source records, named in square brackets: `data/sources/part08-topology.json`. Google and its neighbours: [google-network.md](google-network.md). Scripts: `scripts/part-08/prepare_as_topology.py` (data) and `scripts/part-08/layout_as_topology.py` (layout and browser files).

## Result

- **Dataset: CAIDA AS Relationships, serial-2, December 2026** [caida-as-rel2-20261201]: **81,994 autonomous systems and 745,427 links**, each with an inferred type. Built from 33 public BGP collectors (15 RouteViews, 18 RIPE RIS) over 1–5 December 2026, plus 11 route-server looking glasses. With it: customer cones [caida-ppdc-20261201] and organisation names [caida-as2org-20261201] of the same month. Write the date as "December 2026".
- **Licence: usable in the website with conditions, not copied into the repository.** See [Licences](#licences-and-the-choice). The user must cite CAIDA on the site and report the publication to CAIDA.
- **Layout: deterministic, 3D, computed offline in 5 to 7 minutes** on this machine (three runs: 5 min 19 s to 6 min 55 s while other jobs kept the machine busy; peak memory 643 MB). No random numbers. Budget was 20 minutes.
- **The structure is real.** Positions come from links only; the layout never sees a country. Still, the networks of one country end up together: Indonesia, Poland and Ukraine most clearly (spread 0.46 to 0.47 of the whole graph), the United States (0.76) and Britain (0.70) least, as international hubs should (`stats.json`, `country_spread`). The big transit networks form a dense core.
- **Browser files, prototype: 2.7 MB with gzip for the whole graph**, of which 19 KB for the opening (Google, its 318 neighbours and the 13,378 links among them). Target was under 10 MB.

## Terms, kept apart

| Term | In this data |
|---|---|
| Organisation | A company or body that holds AS numbers (29 AS numbers sit in records named "Google LLC" or "Google, LLC"). From registry records |
| Autonomous system (AS) | A network with one routing policy, known by its number. One node in the graph |
| Physical network | Fibre, routers, buildings. Not in this data |
| Routing relationship | Who passes whose routes: provider to customer, or peer to peer. Inferred by CAIDA |
| Physical interconnection | A cable or port between two networks. Not in this data; one link can stand for many, or for a shared exchange fabric |
| Internet exchange point | A shared switch where many networks meet. CAIDA removes the exchanges' route-server ASes (28) from the paths; 228,325 peer links are inferred from exchange looking glasses |
| Logical graph adjacency | Two ASes next to each other in at least one observed path. This is what a line in the scene means |

## Licences and the choice

| Source | What it gives | Licence, decisive words | May the site ship derived data? |
|---|---|---|---|
| CAIDA AS Relationships, AS Organizations, customer cones, AS Rank | Links with types, cones, names | Public AUA: "license to copy, modify, and use the data"; "No license is granted for any other purpose"; "If You create a publication (including web pages ...) using data from this dataset, You must cite the data"; "You are required to report your publication to CAIDA" [caida-public-aua] | **Yes, in our reading, as part of the visualisation**, with the citation and the report. Redistribution of the files themselves is not granted in words, so the CAIDA files and the plain link list stay in `.work/` |
| RouteViews | Raw BGP tables | CC BY 4.0 [routeviews-licence] | Yes, with attribution |
| RIPE RIS raw data | Raw BGP tables | The legal page is built by a script and showed nothing; not settled | Not used |
| RIPEstat | Per-AS queries | "A User may not re-package, compile, re-distribute ... any (or all) of the RIPEstat Data" [ripestat-terms] | No |
| PeeringDB | Self-reported peering data | "no part of the PeeringDB data may be reproduced ... without prior permission" | No; used only to check Google's own ASNs [peeringdb-net-433] |
| ARIN and other RIR RDAP | Registration facts | ARIN: for research, but no republishing of Whois data [arin-rdap-as15169] | Single facts with a link |
| Natural Earth admin 0 (reused, `natural-earth-countries` in `space-people.json`) | Country label points | Public domain | Yes |

**Why CAIDA.** Scene 04 and Explore (SPEC §11.8) need provider, customer and peer counts and customer cones. Only CAIDA's inference gives them. The alternative was to build links ourselves from openly licensed BGP data. We measured what that gives (`routeviews-check.json`): one RouteViews RIB of 2026-12-01 00:00, 28 peers, 77 MB, read with our own MRT parser in 98 s:

- It contains 81,356 ASes, almost all of CAIDA's 81,994. **Nodes are nearly complete from one vantage point; links are not.**
- It contains 173,699 links: only **33.5 percent** of the links that CAIDA found in BGP paths. 99.8 percent of them are also in CAIDA's list.
- It sees **51 of AS15169's 318 links**.
- It has no types, no cones and no names.

So an open-licence graph is possible as a fallback, but it would be a third of the links and would lose everything Explore needs. If CAIDA, asked at data-info@caida.org, objected to shipping the derived files, that is the fallback: the RIB reader in `prepare_as_topology.py` (`routeviews_adjacency`) gives the links, several RIBs give more of them, and the type, cone and organisation fields are dropped (names would need another source).

**What the user must do before release:** put the citation in the scene's source panel ("The CAIDA UCSD AS Relationships Dataset, 2026-12-01; The CAIDA UCSD AS Organizations Dataset, 2026-12-01; https://catalog.caida.org/dataset/as_relationships_serial_2", plus "with data from RouteViews and RIPE RIS"), and report the publication to CAIDA (a form or an email; we did not do it).

## The data

| Quantity | Value |
|---|---:|
| ASes | 81,994 |
| Links | 745,427 |
| Provider–customer links | 170,045 |
| Peer links seen in BGP paths | 347,057 |
| Peer links only from exchange looking glasses | 228,325 |
| ASes with at least one customer | 13,029 |
| ASes whose cone is only themselves | 68,969 |
| ASes with exactly one link | 30,039 |
| Largest cone: AS3356 Lumen | 57,653 ASes |
| Most links: AS6939 Hurricane Electric | 10,472 |
| ASes without an organisation record | 481 |
| ASes without an AS name (LACNIC gives none; the organisation name is there) | 12,644 |

CAIDA's input fixes a "clique" of 18 large transit networks at the top (`summary.json`). Counts of links depend on who shares routes with the collectors: AS24482 (HostSG, Singapore, customer cone 216) has 10,389 links, 10,322 of them peer links, about as many as Hurricane Electric (10,472). Do not read a link count as size or traffic.

`data/processed/part-08/topology/`:

- `nodes.csv.gz`: asn, as_name, country, registry, degree, providers, customers, peers, peers_mlp_only, cone, hops_from_as15169, anchor_lat, anchor_lon, anchor. No organisations: registry records also name private persons. The full file with org_id and org_name is in `.work/part-08/topology/processed/`.
- `google.json`: see [google-network.md](google-network.md).
- `summary.json`: inputs with md5, collectors, counts, rings.
- `routeviews-check.json`: the comparison above.

The link list (`edges.csv.gz`: as_a, as_b, p2c or p2p, inferred from bgp or mlp) is in `.work/part-08/topology/processed/`, because it is a plain copy of CAIDA's file.

## Geographic anchors

Each AS gets the country of its organisation's registration (CAIDA's organisation file). Its anchor is Natural Earth's label point of that country, a point inside the main part of the country. The ASes of one country fill a disc around that point: the k-th AS, counted from the largest customer cone, sits 0.035·√k degrees from it (a Vogel spiral, longitude stretched by 1/cos latitude). The disc's area grows with the number of ASes registered there: about 4.8 degrees radius for the 19,013 ASes of the United States. Small countries' discs reach over coasts and borders.

This is a **representative anchor, not a location**. The registration country is where the holder is registered, not where its network runs. Multinationals get one country: Google, Lumen and Cloudflare all get the United States. 525 ASes have no anchor: 481 without an organisation record, 18 registered as "EU", 26 in French and Dutch overseas territories and Tokelau, which Natural Earth folds into the mother country. Missing is not zero: show them off the globe or let them fade in.

## Layout

`scripts/part-08/layout_as_topology.py`, numpy and scipy only:

1. The 30,039 ASes with exactly one link are set aside. The other 51,955 form the core graph (715,388 links). Links known only from looking glasses pull half as hard.
2. Start: pivot MDS (Brandes and Pich 2006) on hop distances from 48 pivots chosen by max-min. Deterministic.
3. Refinement: 300 steps of a LinLog-style force model (Noack 2007): every link pulls with a constant force, divided by the square root of the AS's number of links; repulsion falls off as 1/distance and is computed on a 64³ grid with FFTs (particle-mesh, as in N-body codes), so one step costs about one second for all ASes. A weak pull to the centre keeps small loose parts near. LinLog is chosen because its minima group densely connected parts; plain spring layouts give a uniform ball for this graph (tried first).
4. Each one-link AS goes into a small ball around its only neighbour.
5. Display choice: every distance from the centre is replaced by its square root. Directions and the order of distances stay; the dense core of transit networks opens up. Name it as a scale adjustment, not data.
6. One rotation, nothing else, turns the result to face the geographic anchors as well as possible (Kabsch). The globe-to-graph transition then moves points less. It does not change the structure.

What it shows: transit networks with large cones in a bright core; regional groups around it. Grouping by country is a result: `country_spread` in `stats.json` is the spread of one country's ASes relative to the whole graph. What it does not show: distance in the layout is not geographic distance, not latency and not traffic. Google sits near the core because many core networks link to it, not because traffic passes through it.

Checks: run twice, same bytes (`bin-md5-run1.txt`, `bin-md5-run2.txt` in `.work/part-08/topology/`). Previews: `.work/part-08/topology/layout/preview-countries.png` and `preview-hops.png`.

## Expansion from Google

Breadth-first from AS15169 over all links. The graph is connected; the farthest AS is 7 links away.

| Links from AS15169 | ASes | Suggested beat |
|---:|---:|---|
| 0 | 1 | "Google, AS15169" |
| 1 | 318 | One connection, then 10, then 50, then all 318 |
| 2 | 33,745 | "Each of these networks connects to others" |
| 3 | 42,678 | Thousands, then the whole graph |
| 4 to 7 | 5,252 | |

Order in the files: ring 1 by customer cone, largest first, so the first link drawn is to Lumen (AS3356), then GTT, Arelion, Tata, NTT, Hurricane Electric, Zayo, Sparkle, PCCW, RETN. Each later ring follows the order of the earliest revealed neighbour in the ring before, then cone, then ASN. Rows of the node file are in this order, so "reveal the first k" is one number for the shader (draw range, or discard where row ≥ k).

Note on the narrative: two links from Google already reach 41 percent of all ASes. "Dozens" and "thousands" fit; a slow ring-by-ring growth does not.

## Level of detail for links

Each link has a tier:

| Tier | What | Links |
|---:|---|---:|
| 0 | Each AS's link to its provider with the largest cone (a tree of the hierarchy) | 81,552 |
| 1 | Other provider–customer links | 88,493 |
| 2 | Peer links seen in BGP paths | 347,057 |
| 3 | Peer links only from looking glasses | 228,325 |

Suggestion: Low draws tier 0; Medium 0–1; High 0–2; tier 3 only for a selected AS. Quality changes what is drawn, never the data (SPEC §19).

## Browser files

Shipped: `static/data/divide/topology/`, made by `scripts/part-08/build_shape.py` from `layout.npz` (sizes in `src/lib/data/divide-shape.json`, `files`). Only the links that a picture draws: tiers 0 and 1, of tier 2 the peer links between two ASes whose customer cones each hold at least 10 ASes, plus AS15169's 318 links and the links of the four paths shown; no looking-glass-only link (250,227 of 745,427). AS names only; organisations only for the 15 networks the scene names, in the JSON. The table below is the earlier prototype in `.work/part-08/topology/bin/`, which shipped everything and is not used.

### Prototype (`.work/part-08/topology/bin/`, not shipped)

Same container as Part 07's satellite catalogue (`scripts/part-07/prepare_orbits.py`, `src/lib/space/catalog.ts`): 4 magic bytes ("HWAS"), header length, JSON header, columns. A number column stores whole numbers of 1 to 4 bytes as byte planes, highest byte of all rows first; value = offset + scale × number. Rows in reveal order.

| File | Content | Bytes | gzip |
|---|---|---:|---:|
| `as-open.bin` | AS15169 and its 318 neighbours: ASN, layout and anchor positions, cone, country, names, the 13,378 links among them with types | 84,807 | 19,492 |
| `as-nodes.bin` | All 81,994 ASes: ASN (3 B), x y z (2 B each), lat lon (2 B each, 65535 = none), hops (1 B), cone (3 B), providers, customers, peers (2 B each), country (1 B, list in header), flags (1 B) | 2,052,345 | 905,444 |
| `as-links.bin` | All 745,427 links once, as CSR from the earlier to the later revealed AS: count per row (2 B), target difference (3 B), code (1 B: type seen from the row AS, looking-glass bit, tier) | 3,146,590 | 462,848 |
| `as-names.bin` | AS names, organisation index, 72,392 organisation names (loaded for search and selection only) | 2,992,539 | 1,304,636 |
| **Total** | | | **2,692,420** |

Measured alternatives for the link targets alone (gzip): byte planes of the difference 459 KB; LEB128 varints of the difference 370 KB; absolute targets as byte planes 459 KB; plain Uint32 pairs 1,567 KB. The byte planes were kept: same reader as Part 07, and the browser rebuilds the index buffer in a worker in one pass. Brotli on the server would be smaller still; not measured (no brotli module here).

Load order: `as-open.bin` with the scene; `as-nodes.bin` and `as-links.bin` before 11.4; `as-names.bin` on the first search or selection.

## Must not claim

- That the graph is a wiring diagram, or complete. One collector sees a third of the links; all collectors together still miss most private peering.
- That a link is a cable, a contract, or carries a known traffic volume.
- That inferred types are verified business relationships.
- That graph distance or layout distance is geographic distance or delay.
- That a node's size or brightness is bandwidth. Use cone or link count, and say which.
- That missing links mean no connection.
- That everything passes through one organisation, Google included.

## Reproduce

    .venv/bin/python -I scripts/part-08/prepare_as_topology.py               # 5 CAIDA files, about 9 MB
    .venv/bin/python -I scripts/part-08/prepare_as_topology.py --routeviews  # optional check, 77 MB, deleted after
    .venv/bin/python -I scripts/part-08/layout_as_topology.py                # 5 to 7 minutes, then reads its files back
    .venv/bin/python -I scripts/part-08/build_shape.py                       # shipped files and divide-shape.json, seconds

For a later month, change `SNAPSHOT` in `prepare_as_topology.py` and the RIB URL. CAIDA publishes on about the 5th of each month.

## Open questions

- Confirm with CAIDA that shipping the derived binary files is fine (our reading says yes, with citation and report).
- Organisation names include natural persons who hold AS numbers. They are public registry records, but the site could show the AS name first and the organisation only on selection.
- Whether to show peer links from looking glasses at all in the cinematic part; they are inferred differently.
