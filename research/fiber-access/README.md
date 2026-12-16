# Fibre access: from the street to the flat

Checked on 2026-12-16. Values are in `data/raw/connectivity/home.json`, source records in `data/sources/connectivity-home.json`. Numbers on how common fibre is: [How a home in Taiwan is connected](../residential-connectivity/README.md).

## Wording

| Term | Recommended text | Source |
|---|---|---|
| Optical network terminal (ONT) | The optical network terminal ends the provider's optical fibre in the home. It changes light into electrical signals for the Ethernet cable, and back. | ITU-T G.984.1, definition 3.2.8 [itu-t-g984-1]; conversion: [wikipedia-fttx] |
| Fibre to the home (FTTH) | Fibre to the home means that the optical fibre runs all the way into the flat or house. With fibre to the building it ends in the building, and another cable covers the rest. | [itu-t-g984-1]; glossary in [cht-annual-report-2025-zh] |

On screen "fibre-optic terminal" is fine. People in Taiwan call the device 小烏龜, "little turtle"; Chunghwa Telecom uses the word in its own guide [cht-home-guide].

## The way through the building

From the regulation on telecommunications equipment in buildings, in force since 22 February 2021 [building-rule-2021]. It applies to new buildings.

| Station | What the regulation says | Article |
|---|---|---|
| 1. Entrance conduit (電信引進管) | Brings the cable in, underground or overhead | 3 |
| 2. Telecommunications room (電信室) or main distribution box (總配線箱) | Room if there are more than 48 fibre cores on the subscriber side, or if the building has 5 or more storeys, a basement and more than 20 telephone pairs. Otherwise a box | 8, 9 |
| 3. Optical distribution frame and subscriber-side fibre box | Here the provider's part ends and the building's part begins | 6, 8 |
| 4. Riser (垂直幹管) in a shaft, with branch boxes (支配線箱) | Carries fibre to the floors | 3, 8 |
| 5. In-flat wiring box (宅內配線箱) | End of the building's fibre | 8 |
| 6. Wiring in the flat, outlets | Cat 5e or better in buildings certified for FTTH | 8, 12 |

- With two or more basement levels, the room is in principle not on the lowest one. So it may be in the basement, but not at the bottom of a deep one.
- Smallest room: 3.6 m², at least 2.1 m high, narrowest side at least 1.5 m (49 to 96 cores, Appendix 1).
- New residential blocks (集合住宅) must be built with fibre.

**Older buildings differ.** A study for the NCC of 2013 says that most buildings had been wired with copper only and that their conduits were full [ncc-fibre-loop-study-2013]. Chunghwa Telecom still names old buildings without fibre into the flat as a reason why a line cannot be upgraded [cht-hinet-faq]. The neat riser of the scene is that of a newer or refitted building. Say so in the panel.

## The terminal

| | Width × depth × height, mm | Ports | Source |
|---|---|---|---|
| A | 196 × 130 × 35 | 1 SC/APC, 4 LAN, 2 telephone | [zhone-2424gn] |
| B, with Wi-Fi | 140.8 × 141.5 × 31.65 | 1 SC/APC, 4 LAN | [ubiquiti-uf-wifi6] |
| C | 95.0 × 75.0 × 29.3 | 1 SC/APC, 1 LAN | [tplink-xz000-g3] |
| D, upright | 102.7 × 37.9 × 106.9 | 1 SC/APC, 1 LAN | [tplink-tx-6610] |

None of these four is known to be installed in Taiwan. I found no data sheet for a terminal that Chunghwa Telecom supplies. Its guide shows the type [cht-home-guide]: a flat black box with ventilation holes on top, sockets at the rear, and nine lamps along the front edge.

Lamps from left to right: POWER, PON, ALARM, LAN1, LAN2, LAN3, LAN4, 2.4G, 5G. Steady green or blue is normal. Red is a fault. The guide is an illustration of an unnamed device, so the lamp row is typical, not exact.

**Suggestion:** size and ports of A, lamps of the guide. For a terminal without Wi-Fi leave out 2.4G and 5G.

## Fibre and connector

| | Value | Source |
|---|---|---|
| Indoor drop cable, flat, one fibre | 2.0 ± 0.2 × 1.6 ± 0.2 mm, white, two steel wires | [ufoc-lfc], made in Hsinchu |
| Its minimum bend radius | 30 mm at rest, 60 mm under load (15 and 30 times 2.0 mm, our calculation) | [ufoc-lfc] |
| Bare fibre in a box | 10, 7.5 or 5 mm, by category | [itu-t-g657] |
| Ferrule of the SC plug | 2.5 mm | [senko-sc-premium] |
| SC/APC coupler in a wall box | 27.4 × 22.3 × 9.6 mm, panel opening 9.5 × 13 mm | [lcom-foa-017] |

SC/APC plugs are green [occ-c112950]. The outer size of the plug is not confirmed: IEC 61754-4 must be bought, and the open drawings have no numbers. It must be slightly narrower than the coupler (9.6 mm).

## What must not be said

- That every flat in Taiwan has this path, or that the terminal is always in the flat. With fibre to the building the optical equipment is in the building, and copper covers the rest.
- That the fibre carries electricity. The terminal needs its own power adapter.
- That the room, riser and boxes are those of a real building.
- That the fibre is as thick as it looks. At full size the cable is 2 mm wide.

## Open questions

- The NCC's technical specification (建築物屋內外電信設備設置技術規範) has the sizes of boxes and conduits. It is on the NCC's website, which refuses automated clients. A person can open it in a browser.
- Which cable and which terminal an operator uses today.
