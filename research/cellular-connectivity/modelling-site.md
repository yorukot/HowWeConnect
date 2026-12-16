# Modelling the building with the antennas

Written on 16 December 2026. Script: `scripts/assets/build_cell.py`. Layout: `src/lib/travel/layout/cell.json`, cables `cell-jumper` and `cell-fiber` in `cables.json`. Sizes and sources: `data/raw/connectivity/cellular.json`. Research: [README](README.md), drawing `site.svg`.

## Result

A representative house of nine storeys with a small rooftop site of one operator. It shows no real place and no maker.

| Part | As modelled | Basis |
| --- | --- | --- |
| Pipes | three, 89 mm thick, 4.0 m long, 1.8 m apart, on the roof of the east stair (2.8 m above the main roof) | diameter: source; the rest: our decision |
| 4G panel | 1400 x 350 x 208 mm, bottom at 2.45 m, 85 mm from the pipe, 3 degrees down | size, gap: source |
| 5G active unit | 730 x 395 x 160 mm, bottom at 1.05 m, 100 mm from the pipe, 4 degrees down | size, gap: source |
| Radio unit | 457 x 276 x 123 mm behind the pipe, one per sector, four jumpers with loops | size: source; number: ours |
| Lightning rod | 12 mm, ends 1.0 m above the pipe | source |
| Cabinets | two, 1750 x 700 x 710 mm, on steel and concrete, 0.2 m high | size: source |
| Cable ladder | 356 mm wide, rungs every 300 mm | width: source |
| Cables | six of 18.3 mm, one for each radio unit and each 5G unit | source; number: ours |

Directions of the three sectors: 98.8, 218.8 and 338.8 degrees. The first looks at the house with the phone. The signal arrives in the middle of the front of its 5G unit, at x -76.655, y 33.404, z -17.792.

## The way of the signal

1. `cell-jumper`: out of the connector in the bottom edge of the 5G unit, down the pipe, over the roof of the stair on rubber feet, down its south wall on the ladder, along the main ladder, into the cabinet from behind.
2. `cell-fiber`: starts where the first ends, along the ladder to the east, over the parapet, down the east facade in the middle one of three pipes, into a hand hole, and north in ducts of its own.

The research lets the fibre go down inside the building. We lead it down the facade, because it can be seen there. Photographs show cables of such sites on outside walls, but not which of them is the fibre. This is our decision.

The name `cell-jumper` is older than the research. The cable carries fibre and power. A 5G unit contains its radio and needs no coaxial jumper.

## Other choices

- The site stood on three separate frames at the edges of the roof at first. It was moved to the roof of the stair after the research.
- The stays turn 14 degrees away from the middle of the triangle, so that they pass each other.
- Tiles, balconies, window hoods, split air conditioners, steel water tanks and the second stair follow the general look of such houses. Their sizes are estimates.

## Weak points

- Real sites are more crowded: several operators, more pipes, an equipment room.
- The shade is stored per corner. Behind the window hoods it draws soft diagonal shadows.
- The file is larger than the budget: 344 kB, 128 kB with gzip. The budget was 300 kB.

## Photographs used for comparison

All from Wikimedia Commons, retrieved on 16 December 2026. None is copied into the repository.

| Photograph | Author, licence |
| --- | --- |
| Mobile phone base station in New Taipei | RwysTC, CC0 |
| Massive cell tower in Southeastern Beitun | Jidanni, CC0 |
| Telltale cell tower cables | Jidanni, CC0 |
| Cell cabinets CHT 9560 Taichung | Jidanni, CC BY-SA 4.0 |
| NHPB Zhulin Branch 20231021 | Solomon203, CC BY-SA 4.0 |
| Celltower antennas | 4shadoww, CC BY-SA 4.0 |
| Base station on building | Taftpunk, CC BY-SA 3.0 |

## Must not be said

- That this is a real site, or that certain equipment is used in Taiwan.
- That the fibre of a base station always runs down the facade.

## Open questions

- The size of the GPS antenna and the inside of the cabinets have no source.

## Search

No text search was possible on Wikimedia Commons at the time (too many requests). The pictures were found through its category lists for base stations and for Taiwan.
