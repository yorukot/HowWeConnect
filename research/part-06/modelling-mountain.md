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
- **A layer of turf** lies 5 cm above the ground along the camera's way and around the cabin (`land-turf`). Its picture
  shows grass and heath from above, with gaps, and comes again every 7.5 m. Where the ground is rock, snow or path, the
  layer dips below it. The ground gives the colour, the picture only says by how much a blade differs from it. So the
  ground gets sharp detail without a larger picture of the land.
- **The far forest is the same picture, thirty times as large** (`land-crowns`). At 1 to 3 km the bunches of grass are
  crowns with light on them. A model of a tree is only a speck there. This layer is a part of its own, because the
  compressed file places points in steps of 1/16,383 of the size of a part. In one part with the forest, the grass
  near the cabin had steps of 40 cm.
- **Far versions of the trees are pictures of the good model.** The script draws each tree from the side and puts the
  picture on two crossed cards. The nearer middle version has the boughs of the good model, but fewer of them.
- **The router is smaller than its model.** `homes.json` gives 0.299 × 0.120 × 0.043 m for the published device. In
  the picture it looked like a piece of furniture. The model has two thirds of that size, 0.199 × 0.080 × 0.029 m.
  This is our own decision and not the size of a router that we know.
- **Wood in the room has its own pictures** with fine grain and few knots: one for logs, one for floor boards, one for
  shelves and chair. The floor runs across the room, the table is painted. So the three do not run into each other.
- **Low plants show one side only.** They have their own material, `brush`. `three.js` turns the normal on the back of
  a two-sided card, and these plants went black there.

- **From high up the land is a picture.** The model ends 50 km from the cabin, and a camera that rises to space sees
  far more. `peaks.webp` and `peaks-height.webp` (`scripts/assets/build_peaks.py`) hold 850 km in every direction, with
  the same heights, rules of colour and sun. Around and below the model they are drawn from the first moment on. The
  model goes over into them while the camera is 50 to 105 km high, and they go over into the map of the globe between
  110 and 600 km. Both pictures show more detail the nearer a place is to the cabin. Beyond 90 km the heights are
  those of NOAA ETOPO 2022.

## What we compared and changed

The story's views were drawn in the engine's own way (`three.js`, neutral tone mapping, one sun with shadows) from the
compressed file, and set beside the photographs. First drafts were drawn in Blender.

| Round | Weaker than the photographs | Change |
| --- | --- | --- |
| 1 (land only) | Snow in spots near the cabin, stripes at the rim, smooth rock | Snow follows hollows and height, zoom levels blend, gullies and ledges |
| 2 | Meadow like camouflage, trees like cones with fins, crown of one smooth body, snow on the roof in blocks | Finer mix of grass and heath, skirts of hanging twigs and more boughs, snow with a drawn edge |
| 3 | Low plants half black, solar panels navy, stones with a red tint | Own one-sided material, inverse of the tone curve, neutral stone colours |
| 4 | Log ends of the gable walls through the roof, trees up to 4 m above the ground near the cabin, roof seams through the snow | Logs end under the roof, everything stands on the surface that is drawn, deeper snow |
| 5 | Low plants from above only strips, jagged stones under the porch | Cards show their upper side, plain stones |
| 6 | In the router view grass outside showed at the foot of the wall, the room was too dark, the low version had a bare bar instead of the porch roof | Sill under the end walls, floor up to the logs, lighter baked shade in the room, underside and posts for the low version |
| 7 (review in the site) | Smeared ground on the way down, black cones beside good trees, specks on the far slope, a white dead trunk like a pole, large wood grain in the room, flat snow with hard edges | Layer of turf, more low plants and stones, wider path, far trees drawn from the good model, layer of crowns, no dead trunk, fine grain, painted table, smaller router, rounded snow 5 to 8 cm thick |

Checks with `.work/part-06/mountain/check.py` on the exported model: middle and size of the radiating face of the
terminal, distance of the cable to its line in the layout, height of every tree, rock and plant above the land. With
`leak.py`: 240,000 rays from four points in the room, none of which leaves the house without touching it, in all three
versions.

## Numbers

| | Full | Middle | Low |
| --- | --- | --- | --- |
| Triangles with everything on show | 286,683 | 106,506 | 41,442 |

48 parts, 8 materials, 2,744,152 bytes after compression. The limit of the project is 2,750,000. Two pictures of
4096 × 1024 for the land, one of 512 × 512 for the turf, one of 1024 × 1024 for the plants, one of 1536 × 1024 for the
house, one strip for roughness.

## Simplified or still weak

- Seen from 8 to 30 km up, the ranges beside the model are softer than the model: the picture has 100 to 260 m for
  each pixel there.
- Shapes under about 24 m are invented. A climber would not find these ledges.
- The ground beside the cabin has one colour value per 10 cm. Where no turf lies, as on the path, on rock and within
  about 1 m of the walls, it looks soft from 4 m.
- The turf reaches about 70 m to each side of the camera's way. Beyond it, the ground has only its picture, which is
  soft while the camera is still 400 m away.
- The rock slopes above the far forest (1 to 3 km away) are softer than in a photograph. A sharper picture of them does
  not fit into the size limit.
- The far forest is flat against the slope. Its upper edge shows single dark crowns, but no trunks and no silhouettes.
- The snow on the north side of the roof is only in the full version, the snow on the south side in the full and the
  middle one.
- The shadows of the mountains do not move. More than about 15° away from the painted sun they are wrong.
- Trees are cards with gaps. They hold from about 5 m. Closer, the boughs look like cut paper.
- Tree species, heath and autumn colours are typical of the height, not surveyed at the place.
- The path, the shed, the wood pile and the rain barrel are invented. The model shows no road. That says nothing about
  the place: a rough track runs in the valley (`remote-connectivity.md`).
