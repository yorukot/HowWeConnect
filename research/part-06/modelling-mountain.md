# The cabin in the mountains: how the model was made

Model: `static/assets/models/mountain-1k.glb`. Script: `scripts/assets/build_mountain.py`. Position, sun, pivots,
views and places of trees, rocks and plants: `src/lib/remote/layout/mountain.json`, written by the script. Sizes
of house and terminal: `data/raw/remote/homes.json`. Date: 2026-12-16 and 17.

## What is real and what is not

| Part | Origin |
| --- | --- |
| Shape of the land down to about 24 m | Real. Elevation data, true height, true position |
| Outlines of glaciers and small lakes, zones of vegetation | Real. Map data of British Columbia |
| Gullies, ledges, stones, colours of the ground | Invented by rules: they follow height, slope and flow of water |
| Places of trees, rocks and plants, the path | Invented |
| Cabin, terminal, everything in the room | Invented. No building stands at this place in the data that we used |

The origin of the model stands at 51.5978 N, 117.9525 W, 2,073 m above the sea, in the northern Selkirk Mountains
in Canada. Our elevation data give 2,072.96 m there.

## Sources and licences for the credits

- Elevation: Terrain Tiles (Tilezen/Mapzen, AWS open data), zoom 12, 11 and 9. In Canada they use the Canadian
  Digital Elevation Model of Natural Resources Canada, Open Government Licence - Canada. Source ids:
  `terrain-tiles`, `nrcan-cdem`.
- Glaciers, lakes, vegetation: BC Data Catalogue, Open Government Licence - British Columbia. Source id:
  `bc-data-catalogue`.

Line for the credits (also in the layout, key `credit`):

> Elevation: Terrain Tiles (Mapzen), from the Canadian Digital Elevation Model. Contains information licensed under
> the Open Government Licence – Canada and the Open Government Licence – British Columbia.

The glacier outlines come from older base maps. The ice is smaller today. We did not check by how much.

## Photographs

Looked at for shape, proportion and colour only. Nothing was copied into a texture, and none is part of the site.

- US National Park Service, North Cascades:
  [lake and range 1](https://www.nps.gov/noca/planyourvisit/images/HiddenLake_BSeifried-2.JPG),
  [lake and range 2](https://www.nps.gov/noca/planyourvisit/images/HiddenLake_BSeifried.JPG),
  [path in a meadow](https://www.nps.gov/noca/planyourvisit/images/IMG_20190731_134723448_HDR.jpg).
- US National Park Service, Mount Rainier:
  [trees and heath in autumn](https://www.nps.gov/mora/images/fallcolor-GoodShotSnag-ParadiseVAlley-lateSept2018-StevenDRedman-PAradiseMORA1.JPG),
  [dead trees in the first snow](https://www.nps.gov/mora/images/fallcolor-SnagsinSnow-UpperGgateTrl-PAradMRNPark-SDRedman-oct4th2017.JPG),
  [trees at the upper limit of the forest](https://www.nps.gov/mora/images/forest-Subalpine-MtHemolock-AltaVistaCrest-PAradMORA-SDRedman-7-11-2019web.jpg).
- The two alpine huts in `visual-references.md`, section "Mountain cabin".

They show similar mountains, not this place. We found no free photograph of the place itself. Wikimedia Commons
answered our search with "429 too many requests". We stopped using it.

## Decisions

- **One surface in four rings** (0.64, 7.4, 26 and 100 km wide). Points lie close where the cameras of the story see
  an angle change, and far apart elsewhere. Each ring has a hem that hangs down, so no gap opens between two
  versions.
- **Light in the colour.** The relief of the detail and the shadows of the mountains are painted for a sun at bearing
  205°, height 28°. The engine has to use this sun. Cabin, mast and trees carry no painted shadow of the sun.
- **Early October after the first snow.** Snow lies high up and in hollows, the meadow is yellow and brown. This
  shows height without words.
- **Corrected for the tone curve.** `NeutralToneMapping` takes the same amount from all three channels. Dark colours
  get darker and more vivid. Grey solar panels looked navy, and blue is kept for the signal. The pictures therefore
  carry the inverse of the curve (`answer` in the script).
- **The terminal** has the published size 0.594 × 0.383 × 0.040 m and leans 20° to the north. It has no name and no logo.
