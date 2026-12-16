# Depths and terrain along the way of the cable

Retrieved 2026-12-16. Source records: `data/sources/ocean-bathymetry.json`. Published depths used as a check:
`data/raw/ocean-bathymetry/depths.json`.

## Result

- The sea floor below the drawn course of the Pacific Light Cable Network comes from **GEBCO_2026** (15
  arc-seconds) from the beach to 60 km beyond the deep place, and from **ETOPO 2022** (60 arc-seconds) from there
  to California. Both may be used freely; GEBCO must be credited, NOAA asks for it.
- The land at Toucheng comes from the **20 m elevation model of Taiwan's Ministry of the Interior** (2025;
  Turtle Island from 2020), under the Open Government Data License, version 1.0, with credit.
- The **deep place** lies at 31.19° N, 133.55° E, 1,362 km along the course from the waterline, in the Shikoku
  Basin, the northern part of the Philippine Sea. Depth in the model: **4,701 m**. Along the course the floor
  changes by no more than 12 m over 20 km. All cells within 15 km rest on multibeam sonar.
- The way down passes 0, 100, 500, 1,000, 2,000 and 4,000 m. It does **not** pass 5,000 m. The course reaches
  5,000 m for the first time at km 2,229, on the way into the Japan Trench.
- The drawing shows the way to the deep place **123 times shorter** than it is: 1,362 km in 11.1 km. Depths are
  not changed.

## Credits to show

- GEBCO Bathymetric Compilation Group 2026 (2026). The GEBCO_2026 Grid. doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa
- NOAA National Centers for Environmental Information. 2022: ETOPO 2022 Global Relief Model. doi:10.25921/fd45-gt74
- 內政部 2025, 2025年版全臺灣20公尺網格數值地形模型DTM資料, and 2020, 2020年版全臺灣及部分離島20公尺網格數值地形模型DTM資料.
  Open Government Data License, version 1.0, https://data.gov.tw/license. This credit is a condition of the license.

## What exists, and why we chose this

| Data | Spacing | License | Decision |
|---|---|---|---|
| GEBCO_2026 | 15″ (about 450 m) | public domain, credit required | used from the beach to the deep place, and for the sea at Toucheng |
| ETOPO 2022 | 15″, 30″, 60″ | CC0 | the 60″ file is already in the project; used beyond the deep place and for the coarse relief |
| SRTM15+ | 15″ | not stated on its page | contained in GEBCO_2026 |
| NOAA multibeam archive | single surveys | not looked into | not needed: GEBCO says which cells rest on multibeam |
| EMODnet Bathymetry | 1/16′ (about 115 m) | not looked into | Europe only |
| Ocean Data Bank, Taiwan | 200 m and 500 m | on application only | not open; it would be better for the first 50 km |
| Taiwan 20 m model (2025, 2020) | 20 m | Open Government Data License 1.0 | used for land and Turtle Island |
| Copernicus DEM GLO-30 | 30 m | free, with credit | coarser, and includes trees and buildings |

## How good the numbers are

**Against depths measured by ships.** 28 drill sites of the Ocean Drilling Program around the North Pacific have a
published depth. ETOPO 2022 differs from them by 7 m in the middle case and 41 m at most. At the nine of them for
which we hold GEBCO_2026, the difference is 6 m in the middle case and 31 m at most. Site 1177, 68 km from the deep
place: 4,844.3 m measured, 4,844 m in GEBCO.

**Between the two models**, from km 60 to km 1,497: 8 m in the middle case, below 65 m in 95 of 100 places.

**Where the depth is not measured.** GEBCO records the origin of each cell. From km 1,000 to the deep place 96
percent of the course rests on direct measurements, but in the first 60 km off Taiwan only 7 percent. There the
depth is mostly predicted from satellite gravity. The distances of the marks at 100, 500 and 1,000 m can be wrong by
kilometers, and the steep step near 550 m (km 23) may belong to the model, not to the sea.

**Against published depths of the large forms.**

| Form | On our course | Published |
|---|---|---|
| Okinawa Trough | down to 2,016 m (km 308) | deepest 2,716 m ¹ |
| Rise over the Ryukyu Arc | up to 255 m (km 898) | |
| Between Ryukyu Trench and Nankai Trough | 4,885 m (km 1,286) | Ryukyu Trench deepest 7,460 m, elsewhere ¹ |
| Shikoku Basin | 4,701 m | drill sites 4,751 to 4,844 m |
| Izu Arc | up to 125 m (km 2,006) | |
| Japan Trench, southern end | 8,224 m (km 2,293), 8,165 m after averaging | 8,046 m given as the deepest of the trench ¹ |
| Beside Suiko Guyot | up to 1,078 m (km 4,877) | summit 951 m ¹ |
| Emperor Trough | 7,689 m (km 5,191) | |

¹ English Wikipedia, read 2026-12-16; used only to check plausibility, not to be cited on the site. The published
deepest point of the Japan Trench is less deep than our model at its southern end. We have not resolved this.

The slope off Taiwan falls by 3.3° on average between 100 and 1,000 m. That is ordinary for a continental slope
(average about 3° ¹).

## Trenches

The course reaches the Philippine Sea between the northern end of the Ryukyu Trench and the western end of the
Nankai Trough, where the Kyushu-Palau Ridge meets the margin. There is no deep trench at this place. The one deep
trench it crosses is the Japan Trench at its southern end. This follows from our **generalized** course. Where the
real cable crosses is not known to us. The course also runs over the flank of Suiko Guyot and over shallow ground
among the Izu Islands and beside the Channel Islands of California, where a real cable would be laid around.

## How the numbers are kept apart

1. **True depth**: `depthAt(km)`, `firstAt(depth)`, `DEEP` in `src/lib/ocean/profile.ts`. Grid averaged over 1 km
   (5 km beyond the deep place), stored as a line with 1,432 points. That line lies 4 m from the model in the middle
   case, 14 m beyond the deep place.
2. **The way down**: `descent(t)`. The floor sinks to 2,015 m in the Okinawa Trough, rises over the Ryukyu Arc, and
   sinks again. A camera that followed it would rise in between. The way therefore consists only of the stretches
   where the floor is deeper than anywhere before. Each depth it gives is the true one at the distance it gives.
   What is passed over is listed in `LEFT_OUT`; the longest piece is km 309 to 1,017.
3. **Drawing**: `drawnAt(x)`, `LENGTH`, `COMPRESSION`. Heights are true. A drawn slope is 2.4 times the square root
   of the true one, held between 6° and 31°, so gentle slopes gain more than steep ones. Over the stretches that are
   shown this shortens the way 14 times on average; with those left out, 123 times.
4. **The cut at the coast**: `src/lib/ocean/layout/section.json`, `cut`. One scale for everything, with a proposed
   enlargement of heights of 6. The true proportion of width to height is 32 to 1.

The beach of the drawing (slope 4.5 percent, land 5 m high) is chosen, not measured.

## The date line

Points of the course are handled as directions from the center of the Earth and joined by great circles. Longitudes
are used only to find cells, modulo 360°. No special case is needed.

## Terrain files

`data/processed/ocean/`, each `.npz` (`height`, int16, times `scale` from the JSON) with a `.json`. `landing` joins
land and sea at height 0. Three parts of it are not measured: the sea floor within 420 m of the shore follows the
usual form of a sandy beach (depth = 0.11 × distance^⅔, our choice of the factor); the rest of the sea floor there is
mostly predicted by GEBCO; the last 50 m of land run down to 0. It is 18.5 × 10 km and not 12 × 10 km, because
Turtle Island lies 11 to 14 km off the coast.

## What must not be said

- That this is the depth profile, route or crossing of the real cable.
- That the cable lies 4,701 m deep. Say: "about 4,700 m deep here, in a public model of the sea floor".
- That the course passes 5,000 m before the deep place.
- That the view shows where the cable lands. The town is right; the place on the beach is chosen.

## The ground at the deep place

ODP Site 1177, on the same basin floor, drilled through mudstone with thin beds of volcanic ash, and sandy layers
deeper down. The top of the sea floor was not cored there. Fine grey-brown mud is a reasonable picture, not an
observation.

## Open questions

- GEBCO reports an unresolved offset between its 2025 and 2026 grids in the North Pacific. ETOPO is used there.
- The depth off Toucheng should be replaced if an open survey appears.
- If `network.json` is built again and the course changes, run the three scripts below again.
  `tests/unit/ocean-profile.test.ts` fails when the deep place no longer lies on the line.

## Steps

```
.venv/bin/python -I scripts/data/build_ocean_profile.py    # needs the 60″ file from fetch_terrain.py
.venv/bin/python -I scripts/data/build_ocean_terrain.py
node scripts/data/build_ocean_section.mjs
```

`scripts/data/bathymetry.py` reads blocks of 4° × 4° of GEBCO from the OPeNDAP service at CEDA, one at a time. On
the day of retrieval the service often answered with errors 500 and 503 and then not at all for some minutes. We
stopped there and used ETOPO 2022 for the rest, which was already on disk.

No web search was used. Pages opened directly: GEBCO (grid, terms, errata, names), NOAA NCEI, data.gov.tw, Ocean
Data Bank, EMODnet, SRTM15+, AWS Open Data registry, ODP Janus database and Leg 190 reports, Wikipedia.
