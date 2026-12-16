# Modelling the home building

The building of "How data travels", steps 1, 2 and 4. It is invented: a walk-up of five storeys as they were built in Taipei from the 1970s to the 1990s, with the flat of the visitor on the top floor. It is not a copy of a real house.

- Model: `scripts/assets/build_home.py`. It writes `.work/assets/home.glb`, and the list `places` in the layout.
- Positions: `src/lib/travel/layout/home.json`.
- Dimensions come from `data/raw/connectivity/architecture.json` (third version, 16 December 2026). Source ids in brackets belong to `data/sources/connectivity-architecture.json`.

## Dimensions

"Choice" marks a value of ours inside the range of the source, or without a source.

| Part | Model | Source | Basis |
| --- | --- | --- | --- |
| Storeys | 5 | 4 to 5 | [whe-report-61] |
| Upper storey, floor to floor | 3.15 m | 2.9 to 3.2 m | [whe-report-61]: 3 m. Choice in the range, for room above the desk |
| Ground storey | 3.6 m | 3.3 to 4.2 m | [whe-report-61]: typically 4 m. Choice in the range: no arcade |
| Frontage, depth | 19 × 12 m | 18 to 21 m, 10 to 14 m | Choice of the project |
| Roof slab with its coating | 0.15 m | 0.12 to 0.15 m | [whe-report-61] |
| Beams under the roof | 0.24 × 0.65 m with the slab | 0.24 to 0.40 × 0.45 to 0.80 m | Choice of the project |
| Outer wall | 0.20 m | 0.15 to 0.26 m | [whe-report-61]: 0.24 m in brick |
| Partition | 0.12 m | 0.10 to 0.13 m | [tw-building-design-code] |
| Balcony | 5.4 × 1.2 m | 3.0 to 5.0 × 0.9 to 1.5 m | Photograph 01. Ours is 0.4 m wider, so that it spans the room |
| Parapet of balcony and roof | 1.1 m, coping above | at least 1.10 m | [tw-building-design-code], Art. 38 |
| Hood over a window | 0.50 m deep | at most 0.60 m | [taipei-unauthorised-building-rules] |
| Hood over the shop | 0.90 m deep | at most 0.90 m | same |
| Security grille | 0.34 m deep | 0.10 to 0.60 m | same |
| Outdoor unit | 0.80 × 0.56 × 0.29 m | 0.75 to 0.90 × 0.50 to 0.65 m | Choice of the project |
| Pipes on the facade | 0.10 to 0.11 m | 0.08 to 0.12 m | Choice of the project |
| Water tank | diameter 0.98 m, 1.96 m with stand | at most 2.0 m with stand | [taipei-unauthorised-building-rules], Art. 21 |
| Stair | 3.0 m wide, 5.4 m deep | 2.4 to 3.0 m wide | Choice of the project |
| Stair tower | 2.7 m high | at most 6 m | [tw-building-design-code] |
| Ceramic tile | 95 × 45 mm, joint 5.5 mm | joint at least 3 mm | Scaled on photograph 09 against the width of a window, about ± 10 mm |
| Room door | 0.85 × 2.1 m | 0.80 to 0.90 m | Choice of the project |
| Flat door | 0.90 × 2.1 m | 0.90 to 1.00 m | Choice of the project |
| Window of the room | 1.8 × 1.3 m, sill 0.95 m | 1.2 to 1.8 × 1.1 to 1.4 m, sill 0.80 to 1.10 m | Photograph 01 |
| Other windows | 1.4 × 1.3 m, 0.6 × 0.6 m | as above | Photograph 01; the small one is an estimate |
| Skirting | 0.08 m | 0.08 to 0.12 m | Choice of the project |
| Floor boards | 0.12 m wide | none | Estimate |

Furniture has usual sizes. They are estimates and stand in the layout file.

## What the photographs show and the model repeats

Photographs were used for looking only. Nothing was traced or used as a texture.

- The stair lies behind the middle of the front. A pale bay with one window on each half landing stands between two dark fins of brown tile.
- Every owner has treated the balcony in a different way: open rail with plants, steel cage with a green hood, or closed with sliding windows.
- Outdoor units hang on brackets beside the windows. Pipes run on the side walls.
- The ground floor has roller shutters, a small shop and a recessed steel door with letter boxes.

Photographs 01, 02, 07, 09 and 11 of `images/`, and these from Wikimedia Commons:

- [Apartments at Fujin Street 20141009.jpg](https://commons.wikimedia.org/wiki/File:Apartments_at_Fujin_Street_20141009.jpg), CC BY-SA 3.0. The main reference for the front.
- [Byggnader i Taipei 8 augusti 2023 02.jpg](https://commons.wikimedia.org/wiki/File:Byggnader_i_Taipei_8_augusti_2023_02.jpg), CC BY-SA 4.0. Cages, hoods, outdoor units, pipes.
- [A Barred balcony in Taiwan.jpg](https://commons.wikimedia.org/wiki/File:A_Barred_balcony_in_Taiwan.jpg), CC BY 2.0.
- [Apartment buildings in Shilin, Taipei 20220705.jpg](https://commons.wikimedia.org/wiki/File:Apartment_buildings_in_Shilin,_Taipei_20220705.jpg), CC BY-SA 2.0. Roofs.

## Deliberate simplifications

- No arcade. Most houses of this kind on a main road have one. Here the cut through the pavement has to reach the wall.
- The plan of the flat is ours. It has one bedroom, while the source describes two bedrooms and a study. The room of the visitor takes the place of living room and study.
- The door between hall and kitchen has a stone sill 11 cm high. The fibre lies at its foot, out of the way of feet. A real fitter would rather lead it over the door.
- The wall between room and hall is taken away in the open view. A stub of 35 × 22 cm stays where the fibre and the power cables pass.
- The fibre goes down in a shaft beside the stair. In many real houses of this age it hangs on the facade or runs through the stair.
- All walls of the open flat are cut at one height, 2.6 m above the floor. The beams go up with the roof.
- The other flats are empty. Behind each window there is a dark box with a curtain.
- No door numbers, names or signs. The boards over the shops are blank.
- Concrete, stone and plaster have no stains, and no cables hang on the front. Real houses of this age have both.
- The west and north sides are plainer than the front: the camera hardly sees them.
- Beyond about 40 m a window is a picture of a window, drawn by the script.
