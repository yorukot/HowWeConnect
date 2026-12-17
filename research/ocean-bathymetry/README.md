# Depths and terrain along the way of the cable

Retrieved 2026-12-16; the GEBCO Gazetteer on 2026-12-17. Source records: `data/sources/ocean-bathymetry.json`. Published depths used as a check:
`data/raw/ocean-bathymetry/depths.json`.

## Result

- The sea floor below the drawn course of the Pacific Light Cable Network comes from **GEBCO_2026** (15
  arc-seconds) from the beach to 60 km beyond the deep place, and from **ETOPO 2022** (60 arc-seconds) from there
  to California. Both may be used freely; GEBCO must be credited, NOAA asks for it.
- The land at Toucheng comes from the **20 m elevation model of Taiwan's Ministry of the Interior** (2025;
  Turtle Island from 2020), under the Open Government Data License, version 1.0, with credit.
- The **deep place** lies at 26.56° N, 132.75° E, 1,120 km along the course from the waterline, in the Kita-Daito
  Basin of the Philippine Sea. Depth in the model: **5,376 m**. Along the course the floor changes by 74 m over 20 km.
- The way down passes 0, 100, 500, 1,000, 2,000, 4,000 and 5,000 m. The course reaches 5,000 m for the first time at
  km 753, on the wall of the Nansei-Shoto Trench.
- The drawing shows the way to the deep place **86 times shorter** than it is: 1,120 km in 13.0 km. Depths are
  not changed.

These numbers are those of 17 December 2026. Before that day the drawn course went past the Tokara Islands, met no
trench, and the deep place was in the Shikoku Basin (4,701 m). Why the course changed is in
[research/cables](../cables/README.md).

## Why this place

The rule is in `deep_place` in `scripts/data/build_ocean_profile.py`: the middle of the first wide plain beyond the
Nansei-Shoto Trench. A plain is wide if the floor stays within 250 m over at least 40 km and nearly all of it is
measured. Both limits are our choice.

- Between the trench and the plain the course climbs over the Daito Ridge, up to 2,028 m. That is no plain.
- The plain goes from km 1,067 to km 1,173, with depths from 5,186 to 5,434 m. Every cell on that stretch comes from
  direct measurement. Along the meridian of 133° E, floor deeper than 5,000 m goes on for about 120 km.
- Behind it the floor rises to 3,470 m, before the next basin and the Kyushu-Palau Ridge.
- The GEBCO Gazetteer of Undersea Feature Names has the Kita-Daito Basin as a line from 27.0° N, 131.5° E
  to 26.4° N, 135.0° E. The deep place is about 25 km from it.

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
which we compared GEBCO_2026, the difference is 6 m in the middle case and 31 m at most. No drill site is near the new
deep place. The nearest one that we compared, Site 1177, lies 580 km away.

**Between the two models**, from km 60 to km 1,500: 7 m in the middle case, within 55.3 m in 95 of 100 places.

**Where the depth is not measured.** GEBCO records the origin of each cell. From km 700 to the deep place 97
percent of the course rests on direct measurements, but in the first 60 km off Taiwan only 9 percent. There the
depth is mostly predicted from satellite gravity. The distances of the marks at 100, 500 and 1,000 m can be wrong by
kilometers, and the steep step near 650 m (km 28) may belong to the model, not to the sea.

**Against published depths of the large forms.**

| Form | On our course | Published |
|---|---|---|
| Okinawa Trough | down to 2,114 m (km 326) | deepest 2,716 m ¹ |
| Nansei-Shoto Ridge (Ryukyu Arc) | up to 235 m (km 493) | |
| Nansei-Shoto Trench (Ryukyu Trench) | 6,945 m (km 798), 6,936 m after averaging | deepest 7,460 m ¹ |
| Daito Ridge | up to 2,028 m (km 894) | |
| Kita-Daito Basin | 5,376 m at the deep place | |
| Kyushu-Palau Ridge | up to 3,216 m (km 1,363) | |
| Horeki Seamount | up to 556 m (km 1,882) | |
| Izu-Ogasawara Trench | 9,512 m (km 2,206), 9,510 m after averaging | |
| Emperor Seamount Chain | up to 1,227 m (km 4,957) | |
| Emperor Trough | 6,508 m (km 5,384) | |

¹ English Wikipedia, read 2026-12-16; used only to check plausibility, not to be cited on the site.

The slope off Taiwan falls by 2.1° on average between 100 and 1,000 m. That is ordinary for a continental slope
(average about 3° ¹).

## Trenches

The course crosses two trenches: the Nansei-Shoto Trench between Okinawa and the Daito Islands, and the
Izu-Ogasawara Trench south-east of Japan, the deepest part of the course. Both are in the profile with their depth in
the model. This follows from our **computed** course. Where the real cable crosses is not known to us. The course also
runs over Horeki Seamount and the Emperor Seamount Chain, and over shallow ground beside the Channel Islands of
California, where a real cable would be laid around.

## How the numbers are kept apart

1. **True depth**: `depthAt(km)`, `firstAt(depth)`, `DEEP` in `src/lib/ocean/profile.ts`. Grid averaged over 1 km
   up to 60 km beyond the deep place (km 1,180, where GEBCO_2026 ends) and over 5 km from there, stored as a line
   with 1,298 points. That line lies 4 m from the model in the middle case, 15 m beyond km 1,180.
2. **The way down**: `descent(t)`. The floor sinks to 2,113 m in the Okinawa Trough, rises over the Ryukyu Arc, and
   sinks into the trench, deeper than the deep place behind it. A camera that followed it would rise in between. The way
   therefore consists only of the stretches where the floor is deeper than anywhere before. Each depth it gives is the true one at the distance it gives.
   What is passed over is listed in `LEFT_OUT`. The longest piece is km 764 to 1,120: the way leaves the wall of the trench
   at 5,376 m and goes on at the same depth on the plain. The next one is the rise over the arc, km 329 to 624.
3. **Drawing**: `drawnAt(x)`, `LENGTH`, `COMPRESSION`. Heights are true. A drawn slope is 2.4 times the square root
   of the true one, held between 6° and 31°, so gentle slopes gain more than steep ones. Over the stretches that are
   shown this shortens the way 14 times on average; with those left out, 86 times.
4. **The cut at the coast**: `src/lib/ocean/layout/section.json`, `cut`. One scale for everything, with a proposed
   enlargement of heights of 6. The true proportion of width to height is 33 to 1 (`trueProportion` 33.2: 54 km
   across, 1,628 m from the highest to the lowest point).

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
- That the cable lies 5,376 m deep. Say: "about 5,400 m deep here, in a public model of the sea floor".
- That the deep place is the deepest part of the way. The trench before it is deeper.
- That the view shows where the cable lands. The town is right; the place on the beach is chosen.

## The ground at the deep place

We have no description of the sediment in the Kita-Daito Basin. ODP Site 1177, which we used before, lies in the
Shikoku Basin, 580 km away, and says nothing about this place. Fine mud is our assumption and not an observation.

## Open questions

- GEBCO reports an unresolved offset between its 2025 and 2026 grids in the North Pacific. ETOPO is used there.
- The depth off Toucheng should be replaced if an open survey appears.
- If `network.json` is built again and the course changes, run the scripts below again.
  `tests/unit/ocean-profile.test.ts` fails when the deep place no longer lies on the line.

## Steps

```
.venv/bin/python -I scripts/data/build_ocean_profile.py    # needs the 60″ file from fetch_terrain.py
.venv/bin/python -I scripts/data/build_ocean_terrain.py
node scripts/data/build_ocean_section.mjs
node scripts/data/measure_scenes.mjs
python3 scripts/data/build_ocean.py
```

`scripts/data/bathymetry.py` reads blocks of 4° × 4° of GEBCO from the OPeNDAP service at CEDA, one at a time. On
the day of retrieval the service often answered with errors 500 and 503 and then not at all for some minutes. We
stopped there and used ETOPO 2022 for the rest, which was already on disk.

No web search was used. Pages opened directly: GEBCO (grid, terms, errata, names), NOAA NCEI, data.gov.tw, Ocean
Data Bank, EMODnet, SRTM15+, AWS Open Data registry, ODP Janus database and Leg 190 reports, Wikipedia.
