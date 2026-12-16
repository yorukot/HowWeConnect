# Modelling the provider's building

Written on 16 December 2026. Script: `scripts/assets/build_exchange.py`. Layout: `src/lib/travel/layout/exchange.json`, cables `fiber-exchange`, `patch-access`, `patch-router`, `patch-frame` and `fiber-out` in `cables.json`. Sizes and sources: `data/raw/connectivity/networks.json`. Research: [README](README.md).

## Result

A plain building of 30 x 24 m with four storeys, 18 m high, without a name. Its south side opens in three places: the ground in front of the cable vault, the wall of the room where the cables rise, and the wall of the equipment hall on the second level. The building is invented.

| Object | As modelled | Basis |
| --- | --- | --- |
| Distribution frame | 900 x 300 x 2200 mm, six chassis of 311 mm with twelve trays, two trays pulled out | size, chassis: source; trays: ours |
| Line terminal | 493 x 287 x 486 mm, 535 mm with ears, 17 upright boards, 16 ports a board, in a rack 600 x 300 x 2200 mm | source |
| Aggregation switch | 2 units of 19 inches, above the line terminal in the same rack | ours |
| Core router | 703 x 441 x 940 mm, eight line cards, in a 19-inch cabinet 800 x 1200 x 2200 mm | router: source; cabinet: ours |
| Fibre channel | 305 x 102 mm, underside 2.3 m above the floor | size: source; height: ours |
| Cable ladder | 305 mm wide, rungs every 300 mm over the first row, underside about 2.5 m above the floor | size: source; height: ours |
| Hall | 24 x 12.65 m, 4.1 m clear, four rows, no raised floor | ours |
| Vault | 10 x 4 m, 3 m high, steel uprights with arms, splice closures | ours, after photographs |

## The way of the signal

| Cable | From | To |
| --- | --- | --- |
| `fiber-exchange` | end of `fiber-main` in the vault | inner side of a port on the upper open tray |
| `patch-access` | the same port, outside | a port on the fourth board of the line terminal |
| `patch-router` | uplink port on the control board | in and out of the aggregation switch, then a port on the sixth line card of the router |
| `patch-frame` | the neighbouring port of the router | a port on the lower open tray |
| `fiber-out` | the same port, inner side | down into the vault, out through ducts of its own |

The outside cables are drawn at full thickness up to 0.7 m above the floor of the hall. There a clamp holds them, and a thin tube goes on to the tray.

## Choices

- **Equal things are stored once.** Boards, line cards, chassis, patch panels and racks stand in lists of places in the layout. This keeps the file small. The price: all line cards have the same ports in use.
- **The router stands in the first row.** The research gives it a row of its own, because it is three to four times as deep as its neighbours. We put it beside them, so that one camera can follow the signal. Behind it 1.5 m stay free.
- **No splitter in the frame.** Splitters sit outside in this story.
- **Small green lamps only**, one for each board, power supply and used port of the switch.
- Ceiling 4.1 m instead of the 3.5 m first planned: the cut looks better and the beams are visible. It is slightly above our own range of 3.2 to 4.0 m.

## Weak points

- The rows behind show generic equipment and closed doors.
- Cords are bent lines with few corners. At less than 1 m this is visible.
- In the channel the cords of the signal lie on top of the others. From below the edge of the channel they cannot be seen.
- The file is larger than the budget: 569 kB, about 173 kB with gzip. The budget was 450 kB.

## Photographs used for comparison

All from Wikimedia Commons, retrieved on 16 December 2026. None is copied into the repository.

| Photograph | Author, licence |
| --- | --- |
| Cable trays at a telephone central office | Vivien Guéant, CC BY-SA 3.0 |
| Cable distribution corridor at a telephone central office | Vivien Guéant, CC BY-SA 3.0 |
| Fiber optic distrib frame | Bermet Juke, CC BY-SA 3.0 |
| Optical-fiber-distribution-frame-0a | Adamantios, CC BY-SA 3.0 |
| FIMP 1 | Ralph Engel, CC BY-SA 3.0 |
| Servers at LAAS 0389 | Guillaume Paumier, CC BY 3.0 |
| Left rack (top) | Ben Ostrowsky, CC BY 2.0 |

## Must not be said

- That this is the room or the building of a certain provider, or that it is typical in number of racks.
- That the three devices always stand side by side.

## Open questions

- No source for the arrangement of a vault in Taiwan was opened.
- The yellow of the cords is common practice. No standard was opened for it.

## Search

No text search was possible on Wikimedia Commons at the time (too many requests). The pictures were found through its category lists for telephone exchanges, distribution frames and patch panels.
