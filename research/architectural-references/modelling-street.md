# Modelling the street, the ground and the district

The surroundings of "How data travels", steps 1 and 4. The street, the lane, the park and the 1,690 houses are invented. They are not a map of a real place. No house, duct or chamber stands for a real one.

- Models: `scripts/assets/build_street.py` and `scripts/assets/build_city.py`. They write `.work/assets/street.glb` and `.work/assets/city.glb`.
- Positions: `src/lib/travel/layout/street.json`, and three entries of `cables.json`: `fiber-riser`, `fiber-entry`, `fiber-main`. `city.json` is written by `build_city.py` from a fixed seed.
- Order: `build_city.py` first. The street takes its neighbours from the same layout.
- Dimensions come from `data/raw/connectivity/architecture.json` (version 3, 16 December 2026). Source ids in brackets belong to `data/sources/connectivity-architecture.json`.

## Dimensions of the street

"Choice" marks a value of ours inside the range of the source, or without a source.

| Part | Model | Source | Basis |
| --- | --- | --- | --- |
| Street from front to front | 15.0 m: 2.8, 10.0 and 2.2 m | 8 to 15 m, pavement at least 1.2 m clear | [tw-public-housing-design-rules], choice in the range |
| Lane without pavement | 7.0 m | 4 to 8 m | Choice in the range |
| Kerb | 0.15 m | at most 0.15 m | [tw-urban-road-standard], Art. 16 |
| Tree pit | 1.5 × 1.0 m | at least 1.5 m² | same, Art. 21 |
| Crossing | stripes 0.40 m, gaps 0.60 m, 4 m long | same | [tw-road-marking-rules], Art. 185 |
| Stop line | 0.40 m, 2.5 m before the crossing | 2 to 3 m | Art. 170 |
| Box for scooters | 4.0 m deep, only at the signals | 2.5 to 6 m | Art. 174-2 |
| Centre line, edge line | 2 × 0.10 m yellow, 0.15 m white | same | Art. 182 and others |
| Red and yellow line | 0.10 m wide, 0.30 m from the kerb | same | Arts 168, 169 |
| Parking bay, scooter bay | 5.5 × 2.0 m, 2.05 × 1.0 m | 5 to 6 × 2 to 2.5 m, 2 to 2.5 × 1 to 1.5 m | Art. 190 |
| Power cabinet | 1.50 × 0.90 × 1.25 m on a plinth | same | [taipei-power-cabinet-standard] |
| Lamp | 6 m, every 30 to 33 m | 6 m, 30 m | Estimate. No rule was opened |

## Dimensions under the street

| Part | Model | Source | Basis |
| --- | --- | --- | --- |
| Cover over the telecom ducts | 1.20 m below the road | at least 1.2 m on roads over 8 m | [taipei-road-excavation-ordinance], Art. 9 |
| Distance of the ducts from the kerb | 2.30 m | 2.30 m | [tw-highway-land-use-rules], figure 2 |
| Duct bank | 3 × 2 ducts, 90 mm outside, 130 mm apart | 6 ducts with a bore of 80 mm | [tw-telecom-facility-specification], table 16-5. Outside size and spacing are estimates |
| Chamber, inside | 2.10 × 1.00 × 1.80 m | at least 2.10 × 1.00 × 1.80 m | same, 16.2.3 |
| Cover of the chamber | 0.70 m | at least 0.70 m | same |
| Roof of the chamber | 0.20 m below the road | at least 0.20 m | [taipei-road-excavation-works-rules] |
| Handhole, inside | 1.20 × 0.60 × 1.40 m, long side along the street | large handhole B | [tw-telecom-facility-specification], table 16-4 |
| Ducts at the handhole | through both short walls | short wall | same, 15.2.10 |
| Entry to the house | 4 ducts, 48 mm outside, 0.6 m deep | 4 ducts of 41 mm, at least 0.5 m deep | same, 15.1.1 |
| Branch from chamber to handhole | 3 ducts, below the side ditch, above power and water | below the side ditch | same, 15.2.8. The number is a choice |
| Side ditch | 0.40 × 0.62 m inside, a grate every 8 m | 0.40 m wide, grates every 4 to 10 m | [tw-sewer-standard] |
| Power, water | 0.35 and 0.95 m from the kerb, 1.4 m deep | same distances | [tw-highway-land-use-rules], figure 2 |
| Sewer | under the pavement, 2.0 m deep | none | Assumption |
| Asphalt, base | 0.20 m in two layers, 0.30 m | at least 0.20 m; 0.20 to 0.40 m | [taipei-road-excavation-works-rules], assumption |

A text beside the model may say what the rule asks. It may not say that ducts in Taipei lie at this depth.

## How the ground opens

The number `ground` of the travel state goes from 0 to 1. `cuts` in `street.json` says what each part does.

1. `cut-surface`, `cut-base` and `cut-soil` are the block of ground from x −10.8 to 5.4 and z 0.2 to 8.9. They rise by 2.5, 1.5 and 0.6 m, one after the other, and dissolve.
2. `cut-west-1` to `cut-west-6` are six lengths of the road above the ducts, from the opening to the exchange. They rise and dissolve in turn, so that a trench opens towards the west.
3. Parts called `in-…` lie in the opening: `in-pit` (walls and floor of the section), `in-services`, `in-chamber`, `in-entry`, `in-ducts` and `in-ducts-west`. They need to be drawn only while the ground is open.
4. The covers, and the lid of the handhole, stay in their place. They show how deep the things below them lie.

The duct with the cable is open along its upper side between the spacers. Chamber and handhole have no south wall. Both are devices of the drawing.

## The district

The layout follows the statistics of the research file for Da'an and Songshan: blocks of about 100 to 145 × 50 m, rows of houses back to back, lanes of 5 to 10 m, houses 12 to 20 m wide, directions close to north and east. Streets bend by a few degrees with distance. From 330 m outwards plots stay empty at random, and beyond 900 m there are none.

Twelve types of house: four walk-ups of four and five storeys, a corner house with an arcade, a house of three storeys, five buildings with a lift from 7 to 22 storeys, and a school.

Each has up to three levels. The middle level keeps balconies and windows. The far level is a box with pictures of the near level, which the script takes itself. The four highest types have no near level.

The ten features of the research file were used as a list: closed, caged and open balconies side by side, small hoods, outdoor units on brackets, tiles in beige, grey and brown, arcades and shutters, tanks and sheet-metal rooms on the roofs, scooters in bays, plants in pots, red and yellow lines, grates and covers in patches of other asphalt. The yellow 30 on the asphalt is left out, because the models carry no text.

## Deliberate simplifications

- Gas pipes and the storm sewer in the middle of the road are left out. The storm sewer would stand in front of the section.
- Beyond the opening only the telecom ducts are shown.
- Pipes hang free in the opening. In the ground they lie in sand and fill, which the west wall shows in section.
- No overhead lines, parked cars, people, number plates, shop names or company marks.
- Signal heads are dark.

## Photographs

Used for looking only: 01, 02, 04 to 06, 11 to 13, 17, 18, 20, 22, 23, 26 and 28 of `images/`. Nothing was traced or used as a texture.

During the work nine photographs were also fetched from Wikimedia Commons by their file address, after its search had answered that it was too busy. They lie in `.work/part-04/street/ref/` and are not part of the project. No map service was asked.
