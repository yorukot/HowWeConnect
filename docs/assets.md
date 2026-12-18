# Assets

Every file that the site ships, where it comes from, under which license, what was changed, and
which script makes it. Licenses are stated as recorded in `data/sources/` or in the package of the
asset. What could not be established is under [Open questions](#open-questions).

"Own work" means made for this project. The [MIT License](../LICENSE) covers the original software.
See [asset licenses](../ASSETS-LICENSES.md) and [data licenses](../DATA-LICENSES.md) for the separate
terms that apply to the content, including data embedded in source files.

## 3D models

In `static/assets/models`, binary glTF, compressed with meshopt, textures as WebP.

Every model on the site is own work, made in Python. No model, texture or photograph was downloaded into
one, from a library or from anywhere else. Photographs served for comparison only. Two models contain
real land made from open data, and one takes over a piece of it: see
[Beach, landing station and sea floor](#beach-landing-station-and-sea-floor) and [Mountain](#mountain).

The objects that the story uses for comparison:

| File                         | Content                                                                 | Made by                     |
| ---------------------------- | ----------------------------------------------------------------------- | --------------------------- |
| `hdd-1k.glb`, `hdd-2k.glb`   | 3.5-inch hard drive, with textures of 1024 and 2048 px                  | `build_hdd.py`              |
| `hdd-unit.glb`               | The same drive in three simple levels, for scenes with a hundred drives | `build_hdd_unit.py`         |
| `references.glb`             | Person, building, Taipei 101, airliner, space station, satellites       | `build_references.py`       |
| `crowd.glb`                  | Three standing adults in everyday clothes, which stand for a hundred people | `build_crowd.py`        |

- **Origin and author**: own work, modeled in Python with Blender. No model was downloaded.
- **License**: own work. No credit to others is required.
- **Basis**: published dimensions, used as facts. The documents themselves are under copyright and are
  not shipped. Hard drive: Seagate data sheet and product manual, Serial ATA specification. Other
  objects: the sources in `data/sources/physical-comparisons.json` and `astronomy.json`. One outline was
  taken from a picture: the cover of the hard drive was traced from a figure in the product manual. The
  finish of the metal
  was judged from two CC0 photographs on Wikimedia Commons, of which nothing is shipped.
  The standing adults are 1.72 m tall before they are varied. This height is our own choice.
- **Labels**: original artwork without any maker's marks. The lettering is rendered into the textures
  with Inter, IBM Plex Mono and Frank Ruhl Libre, see [Fonts](#fonts).

## Home, city and networks

The models of "How data travels". The buildings and the district are invented, the sizes are typical ones.

| File | Content | Sizes and choices in | Made by |
| --- | --- | --- | --- |
| `home-1k.glb` | Walk-up of five storeys, as built in Taipei from the 1970s to the 1990s, with the flat on the top floor | [modelling-home.md](../research/architectural-references/modelling-home.md) | `build_home.py` |
| `devices-1k.glb` | Computer, monitor, keyboard, mouse, laptop, phone, router and optical terminal, with plugs, cables and sockets | [modelling-devices.md](../research/residential-connectivity/modelling-devices.md) | `build_devices.py` |
| `city.glb` | Twelve types of house, trees, and the ground with its roads | [modelling-street.md](../research/architectural-references/modelling-street.md) | `build_city.py` |
| `street-1k.glb` | The street in front of the home, with ducts, chambers, a trench and fiber cables | As above | `build_street.py` |
| `cell-1k.glb` | Building of nine storeys with a mobile base station on its roof | [modelling-site.md](../research/cellular-connectivity/modelling-site.md) | `build_cell.py` |
| `exchange-1k.glb` | Telecommunications building, cut open, with its equipment | [modelling-exchange.md](../research/isp-architecture/modelling-exchange.md) | `build_exchange.py` |
| `interconnect.glb` | Room of an Internet exchange point, cut open | [README.md](../research/internet-exchange-points/README.md) | `build_interconnect.py` |

- **Origin and license**: own work, textures included. No credit to others is required.
- **Basis**: published dimensions, used as facts. The numbers are in `data/raw/connectivity/`, the sources
  in `data/sources/connectivity-*.json`. A few sizes of the home were scaled from a photograph. Nothing was
  traced or used as a texture.
- **Labels**: none. No shape, name or logo of a maker or an operator was copied.
- **Positions**: in `src/lib/travel/layout/`.

## Submarine cable

`subsea-1k.glb` (0.71 MB) and `subsea-2k.glb` (0.91 MB) in `static/assets/models`, with textures of 1024 and
2048 px. Made by `build_subsea.py`, shown by `src/lib/engine/actors/subsea.ts` and `fiber.ts`.

- **Origin and license**: own work, modeled in Python with Blender, textures included. No credit to
  others is required.
- **Content**: the layers of a deep-sea cable, which slide along its axis, an armored cable for shallow
  water, a pencil, a coin, and the coating of one optical fiber at 100 times its size. Parts have up to
  three levels of detail: no ending, `-mid` and `-low`. Parts that repeat, such as wires, yarns and fibers, are stored
  once. The viewer makes the copies.
- **Dimensions**: in `src/lib/ocean/layout/subsea.json`, read by the script and by the viewer.
  `data/raw/ocean/cable.json` says for each number whether it was published, measured in a drawing,
  calculated or decided by us. The sources are in `data/sources/ocean-cable.json`.
- **Basis**: figure 2.4 of "Submarine Cables and the Oceans" (ICPC and UNEP-WCMC, 2009), which shows cables
  at life size. The finishes were judged from the photographs of cut samples in the same report. Nothing
  of the report is shipped.
- **Generic**: it is one representative design, not the cable of a certain system or maker, and bears no
  print. The coin has the diameter of a NT$10 coin. Its ornament is our own and follows no real coin.
- **Our choice**: the colors of the fiber coatings, the 12 fibers, how far the layers are cut back, the
  bend of the magnified fiber, and the colors, length and speed of the light in it. Real light in such a
  fiber is infrared. The magnified glass and its light are made in code by `fiber.ts`.
- **Amplifier**: made in code by `src/lib/engine/actors/amplifier.ts`. Its length, its width and the order
  of its parts follow figure 2.5 of the same report. The rest of its shape is our own and simplified, so
  it is not the product of one maker.

## Beach, landing station and sea floor

The land at Toucheng is real, the station is not. Real data in these files:

| File and part | Data | License | Required credit |
| --- | --- | --- | --- |
| `coast-1k.glb`: heights of the land, the beach and Turtle Island | Copernicus DEM GLO-30, cell N24 E121 | Copernicus license, free for the general public | Both [Article 6 notices](../ASSETS-LICENSES.md#copernicus-worlddem-30) |
| `coast-1k.glb`: fields, woods, roads and a part of the houses | OpenStreetMap, extract by Geofabrik of 2026-12-09 | ODbL 1.0 | © OpenStreetMap contributors, with the ODbL named |
| `landing-1k.glb`: ground around the station | The ground of `coast-1k.glb` | As the two rows above | As the two rows above |
| `landing-1k.glb`: sea floor beside the beach | GEBCO_2026 Grid | Public domain | Acknowledgement of GEBCO |
| The same part, where it meets the land | Elevation model of Taiwan, 20 m, editions 2025 and 2020, Ministry of the Interior | Open Government Data License 1.0 (Taiwan) | The two titles below |
| `src/lib/ocean/layout/section.json`: cross-section | The same model for the land, GEBCO_2026 for the sea | As above | As above |
| `src/lib/data/ocean-profile.json`: depth along the cable | GEBCO_2026 for the first 1,180 km, then NOAA ETOPO 2022 | Public domain; CC0 1.0 | Acknowledgement of GEBCO; citation of ETOPO requested |
| `src/lib/data/travel-coast.json`: places of the trees | Written together with `coast-1k.glb` | As `coast-1k.glb` | As `coast-1k.glb` |

- Keep the [Copernicus attribution and liability statement](../ASSETS-LICENSES.md#copernicus-worlddem-30)
  with the modified terrain, including the landing station scene.
- **Titles of the model of Taiwan**: 內政部 2025, 2025年版全臺灣20公尺網格數值地形模型DTM資料, and 內政部 2020,
  2020年版全臺灣及部分離島20公尺網格數值地形模型DTM資料.
- **Changes to the land**: simplified, and smoothed where it is flat, because the elevation model contains
  houses and trees. The profile of the beach is drawn. Fields and woods became colors of the ground, houses
  became plain blocks with invented heights and colors.
- **Changes at the station**: a low ridge, a hollow and the level yard were added. Between the shore and the
  first value of GEBCO the sea floor follows the usual form of a sandy beach.
- **Invented**: station, yard, lane, ducts, beach manhole, layers of the ground and the course of the cable
  there. Own work. Nothing shows a real station or a real landing. Reasons and sizes:
  [modelling-landing.md](../research/cable-construction/modelling-landing.md).
- **Made by** `build_coast.py` and `build_landing.py` in `scripts/assets`, and by `build_ocean_terrain.py`,
  `build_ocean_profile.py` and `build_ocean_section.mjs` in `scripts/data`. More on the depths:
  [research/ocean-bathymetry/README.md](../research/ocean-bathymetry/README.md).

## Ship, aircraft, ice and mountain

The models of "Beyond the reach of cables". All are invented. Only the land of the mountain is real.

| File | Content | Sizes and choices in | Made by |
| --- | --- | --- | --- |
| `ship-1k.glb` | Container ship, 334 × 42.8 m, with its satellite antennas | [modelling-ship.md](../research/part-06/modelling-ship.md) | `build_ship.py` |
| `aircraft-1k.glb`, `aircraft-2k.glb` | Twin-engine wide-body from outside | [Aircraft](#aircraft) | `build_aircraft.py` |
| `aircabin-1k.glb` | An open stretch of its cabin, with seats, lining, structure and the equipment below the floor | [modelling-aircabin.md](../research/part-06/modelling-aircabin.md) | `build_aircabin.py` |
| `antennas-1k.glb` | Steered antenna with its radome, flat electronic antenna, the skin below them, blade antenna of the belly | [modelling-antennas.md](../research/part-06/modelling-antennas.md) | `build_antennas.py` |
| `ice-1k.glb` | Research station on the ice of Antarctica | [modelling-ice.md](../research/part-06/modelling-ice.md) | `build_ice.py` |
| `mountain-1k.glb` | Cabin with a satellite terminal, and the mountains around it | [Mountain](#mountain) | `build_mountain.py` |
| `space-1k.glb` | A high and a low satellite, and two ground stations | [modelling-space.md](../research/part-06/modelling-space.md) | `build_space.py` |

- **Origin and license**: own work, textures included. No credit to others is required, except for the land
  of the mountain.
- **Basis**: published dimensions, used as facts. The numbers are in `data/raw/remote/`, the sources in
  `data/sources/remote-*.json`. Documents of makers are "All rights reserved". Only numbers were taken.
- **Photographs**: looked at for shape, proportion and material. The notes name each one, with its author and
  license where they are known. Nothing was traced or copied into a texture.
- **Hull of the ship**: drawn by us from the main dimensions. No table of offsets was used.
- **Labels**: none. No name, logo, flag or writing.

### Mountain

The cabin stands at 51.5978 N, 117.9525 W, in the northern Selkirk Mountains in Canada.

| Part | Data | License | Required credit |
| --- | --- | --- | --- |
| Shape of the land down to about 24 m | Terrain Tiles by Mapzen, zoom 12, 11 and 9. In Canada they use the Canadian Digital Elevation Model | Open Government Licence – Canada | Mapzen, and "Contains information licensed under the Open Government Licence – Canada" |
| Outlines of glaciers and small lakes, zones of vegetation, in `data/raw/remote/terrain-outlines.json` | BC Data Catalogue, layers `FWA_GLACIERS_POLY`, `FWA_LAKES_POLY` and `BEC_BIOGEOCLIMATIC_POLY` | Open Government Licence – British Columbia | "Contains information licensed under the Open Government Licence – British Columbia" |
| Gullies, ledges, stones, colors, trees, plants, path, cabin, terminal, room | Invented | Own work | None |

- **No pictures**: the model contains no satellite or aerial picture and no data of land cover. The colors
  follow from height, slope and the flow of water.
- **Changes**: the heights are smoothed, and relief below 24 m is added. The ice is smaller than on the map,
  because the outlines are older than today's glaciers. By how much the real ones have shrunk was not checked.
  Outside of the mapped section of 12 × 12 km, ice and forest follow the height.
- **Layout**: `src/lib/remote/layout/mountain.json` contains heights of the same land, and the credit line
  under the key `credit`.
- **Notes**: [modelling-mountain.md](../research/part-06/modelling-mountain.md).

### Aircraft

`aircraft-1k.glb` (2.50 MB) and `aircraft-2k.glb` (2.66 MB) in `static/assets/models`, with textures of 1024 and
2048 px. Made by `build_aircraft.py` with the shapes in `flight.py`.

- **Origin and license**: own work, modeled in Python with Blender, textures included. No model and no
  texture was downloaded. No credit to others is required.
- **Content**: the outside of a twin-engine wide-body in cruise, 64 m long with a span of 62.6 m. It has
  no name, no logo and no maker's marks.
- **Basis**: published dimensions, used as facts. Proportions come from planning documents for airports of
  four wide-body types, the NASA Common Research Model (wing) and a vertical tail published by ONERA. The
  sources are in `data/sources/remote-shapes.json`, the numbers in `data/raw/remote/shapes.json`. The row
  `modelling-decision` marks what we chose or estimated. Photographs served for comparison. Nothing of them
  is shipped.
- **Layout**: `src/lib/remote/layout/aircraft.json` holds frames, windows, doors, the opening, the radome,
  antennas, the rule for the bend of the wing and the places of the fans. The models of the cabin and of the
  antennas are built to it. `build_aircraft.py --layout` writes only this file.
- **Cover of the antenna**: `radome`, the panel of the fuselage round it and the blades of `antenna-ground` have the
  shape, the joints, the screws and the rivets of the models in `build_antennas.py`. The tour replaces one model
  with the other in a single frame. `build_aircraft.py` takes the shape of the cover and the places of screws and
  rivets from the functions of `build_antennas.py`, so build the aircraft again after a change there.
- **Levels of detail**: no ending (214,789 triangles), `-mid` (49,421), `-low` (13,916) and `aircraft-far` (1,224, one
  mesh). Change at 900, 300 and 60 device pixels of length.
- **Parts that move**: `fan` is stored once and drawn twice. `shell-crown`, `shell-port`, `shell-starboard` and
  `radome` come off. The objects `inside-…` and `opening` show the cut edges and are drawn only while the shell
  is off. `opening-deck`, `blind-port` and `blind-starboard` close the view while no cabin is drawn.
- **Bend of the wing**: the vertex attribute `_FLEX` holds the share of a movement of the tip, from 0 to 1.
- **Our choice**: the colors, the number and the places of the windows, the positions of the small antennas,
  and the stretch that opens.

## Spacecraft

The models of "Internet from space".

| File | Content | Sizes and choices in | Made by |
| --- | --- | --- | --- |
| `orbiters-1k.glb`, `orbiters-2k.glb` | The International Space Station as of December 2026 and a GPS III satellite, at true size | [modelling-orbiters.md](../research/part-07/modelling-orbiters.md) | `build_orbiters.py` |
| `spacecraft-1k.glb`, `spacecraft-2k.glb` | One broadband satellite, and its optical terminal in parts | [modelling-spacecraft.md](../research/part-07/modelling-spacecraft.md) | `build_spacecraft.py` |

- **Origin and license**: own work, textures included. No credit to others is required. No model file of
  others was used.
- **Station and GPS satellite**: these two are real machines. Sizes are published, measured by us in public
  photographs, most of them by NASA, or estimated. No picture is shipped.
- **Broadband satellite**: it has the published sizes of one generation, Starlink V2 Mini. We measured the
  arrangement in public drawings of the operator. The inside of the optical terminal is a teaching model
  after a published NASA terminal, not the inside of the real one.
  `src/lib/space/layout/spacecraft.json` gives the basis of each size.
- **Labels**: none. No name, logo, flag or letter.

## Textures

In `static/assets/textures`, WebP. The maps store distances, shading and heights in one channel.
The shaders add the colors.

| Files                             | Data                                               | License                                   | Required credit                                   |
| --------------------------------- | -------------------------------------------------- | ----------------------------------------- | ------------------------------------------------- |
| `globe-relief-2k`, `-4k`          | NOAA ETOPO 2022, 60 arc-seconds                    | Free for any use                          | Citation requested: DOI 10.25921/fd45-gt74        |
| `globe-height-2k`                 | NOAA ETOPO 2022                                    | Free for any use                          | As above                                          |
| `globe-coast-2k`, `-4k`           | Natural Earth, coastline and lakes                 | Public domain                             | None; the site credits it                         |
| `region-*`, `basin-*`             | Terrain Tiles by Mapzen on AWS Open Data; Natural Earth | A composite, see below; public domain | Mapzen and the contributing sources               |
| `coast/<column>-<row>` (119 files) | OpenStreetMap, simplified land polygons from osmdata.openstreetmap.de | ODbL 1.0           | © OpenStreetMap contributors, with the ODbL named |
| `peaks`, `peaks-height`           | Terrain Tiles, in Canada from the CDEM; NOAA ETOPO 2022; Natural Earth, lakes | As for the [mountain](#mountain); free for any use; public domain | As for the mountain |
| `moon`                            | NASA CGI Moon Kit (LRO and LOLA data)              | NASA media guidelines                     | NASA's Scientific Visualization Studio            |
| `stack-side`, `stack-top`         | Renderings of our own hard drive                   | Own work                                  | None                                              |
| `clouds-a`, `clouds-b`            | Renderings of eight computed cumulus clouds        | Own work                                  | None                                              |
| `cloud-map`, `cloud-field.bin`    | Computed places and sizes of 5,000 clouds          | Own work                                  | None                                              |
| `sea`                             | Computed slopes of small waves, and foam           | Own work                                  | None                                              |
| `seabed-grain`, `-ripple`, `-form`, `-rock` | Computed relief of mud, sand, mounds and broken rock | Own work                      | None                                              |
| `seabed-large.bin`                | Computed heights of gullies and spurs, 4,096 m wide | Own work                                 | None                                              |

- **Changes to the maps**: resampled to the size of each map, converted to shaded relief, to a height
  on a square-root scale, or to the distance from the shore, and compressed. Made by
  `scripts/data/build_geo.py`; the coast tiles by `scripts/data/build_coast_tiles.py`.
- **`peaks`** is the land around the mountain cabin from above, up to 850 km away. Heights, coast and large
  lakes are real. Woods, meadows, rock and snow follow height and slope by the rules of the model. Made by
  `scripts/assets/build_peaks.py`.
- **Changes to the Moon**: color and height combined into one shaded picture of 1024 × 512 px.
- **Terrain Tiles** combine data sets with terms of their own. For the two areas of the regional maps
  (East Asia and the Taipei basin) our record names ETOPO1, GMTED2010, SRTM, GMRT and national models.
  The [attribution page of the tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
  asks for Mapzen and for a line for each source, such as "SRTM data courtesy of the U.S. Geological
  Survey".
- **OpenStreetMap** asks that the credit be near the map and name the license, see its
  [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines).
- **Stack pictures** are baked by `scripts/assets/bake_stack.py`.
- **Clouds, waves and sea floor** are computed by `build_clouds.py`, `build_sea.py` and `build_seabed.py` in
  `scripts/assets`. These pictures hold only the small forms of the sea floor. The large ones follow the
  depths in `src/lib/data/ocean-profile.json`.
- No texture comes from a library.

The credits are in the section `credits` of `src/lib/i18n/locales/en/info.ts`.

## Maps of Taiwan and Taipei

In `static/assets/maps`, unless a path is given. Made by `scripts/data/build_travel_maps.py`.

| Files | Content | Data | License | Required credit |
| --- | --- | --- | --- | --- |
| `taiwan-relief.webp`, `taiwan-height.webp` | Shaded relief, and height | Terrain Tiles, zoom 10. Shore from OpenStreetMap | A composite, see [Textures](#textures); ODbL 1.0 | Mapzen and the contributing sources; as below |
| `taiwan-coast.webp` | Distance from the shore | OpenStreetMap, simplified land polygons | ODbL 1.0 | © OpenStreetMap contributors, with the ODbL named |
| `taiwan-built.webp`, `taipei-built.webp` | Built-up area | OpenStreetMap: streets, land use, buildings | As above | As above |
| `taipei-water.webp` | Rivers, lakes and the sea | OpenStreetMap: water, land polygons | As above | As above |
| `lines.bin` | Rivers and roads as lines, in three levels of detail | OpenStreetMap | As above | As above |
| `src/lib/data/travel-routes.json` | Drawn networks, places of 30 districts, outline of Taiwan | OpenStreetMap: main roads, places, land polygons | As above | As above |

- **OpenStreetMap**: extract of Taiwan by Geofabrik, state of 2026-12-09, and the land polygons of
  osmdata.openstreetmap.de.
- **Changes**: joined, simplified, rounded to a grid or turned into masks. Small streets and houses are left
  out. The files keep the real streets around the invented district. The page fades them out while it draws
  the district.
- **Method**: `static/openstreetmap-method.txt` describes each step, also for the coast tiles and the beach.
  The ODbL lets us offer this in place of the derived data, and the credits link to it. It was written by hand
  from the scripts. Change it together with `land.py`, `build_coast_tiles.py`, `build_travel_maps.py` and
  `build_coast.py`.
- **The networks are invented.** Their lines follow main roads. They are no operator's network.

## Submarine cables and hubs

`src/lib/data/network.json` has the lines, and `src/lib/data/cables.json` the details.

- **Cables**: names, years and landings are facts from licenses, operators, Wikipedia and the press, no
  text copied. Each record in `data/raw/cables/` names its sources. How many there are, and which share
  of the routes is charted, is in [research/cables/README.md](../research/cables/README.md).
- **Routes**: charted where an open chart exists, see the table. All the rest is computed by us and
  approximate.
- **Hubs**: 50 cities with large exchange points, in `data/raw/network-hubs.json`, each with its
  source. Coordinates are from Wikidata.

| Charted routes and shore ends from | License | What it asks |
| --- | --- | --- |
| OpenStreetMap | ODbL 1.0 | Credit, and the derived lines on offer: `static/assets/cables/openstreetmap.geojson` |
| NOAA Marine Cadastre | US public domain | Citation |
| ACMA and Geoscience Australia | CC BY 4.0 | Credit, link to the license, note of changes |
| EMODnet Human Activities and its providers | CC BY 4.0 | Credit, link to the license, note of changes |
| LINZ (New Zealand), shore ends only | CC BY 4.0 | Credit, link to the license, note of changes |
| Province of British Columbia, strips of seabed and shore ends | OGL British Columbia | Credit |
| KHOA (South Korea), shore ends only | No restriction | Nothing |
| GeoNames, towns | CC BY 4.0 | Credit |

The full records are in `data/raw/cables/routes-sources.json`. The credits are in the section `credits` of
`src/lib/i18n/locales/en/info.ts`.

`scripts/data/merge_cables.py` joins the records, `scripts/data/build_cables.py` draws the lines, and
`scripts/data/check_landings.py` checks the landing points.

KIS-ORCA data must not be used either. Its terms forbid redistribution.

Data of TeleGeography must not be used, in any form. Its license does not allow it.

## Satellites and stars

| File | Content | Origin | License | What it asks |
| --- | --- | --- | --- | --- |
| `static/data/space/satellites.bin` | Orbits of 16,962 active satellites on 2026-12-16, fitted for six hours before and after 16:00 UTC | Public orbital elements of the US Space Force, downloaded once from CelesTrak | Released by US Space Command for redistribution | Citation |
| `static/data/space/details.bin` | Their names, numbers, launch dates and elements | As above | As above | Citation |
| The same file | Operator and purpose | GCAT by J. McDowell, planet4589.org/space/gcat | CC BY 4.0 | Credit, link to the license, note of changes |
| `static/data/space/people.bin` | 8,262 points, one for every million people | Settlements of GeoNames (`cities500.zip` of 2026-12-16), populations and shares online of the World Bank, totals of ITU | CC BY 4.0 (GeoNames, World Bank) | Credit, link to the license, note of changes |
| `src/lib/space/layout/delhi.json` | Built-up land around Delhi as cells of 2.5 km, and 300 invented places of users on it | Settlements of GeoNames (the same `cities500.zip`); the area of each town is calculated from its people | CC BY 4.0 | Credit, as for `people.bin` |
| `src/lib/data/requests.json` | 995 illustrative places from which a web request starts, and the city each one runs to | Chosen among the points of `people.bin` that stand for people online; land from Natural Earth | CC BY 4.0 (as `people.bin`) | Credit, as for `people.bin` |
| Places of bright stars in `src/lib/engine/actors/space.ts` and `src/lib/space/link-views.ts` | A shortened list, rounded | HYG database 4.4 by David Nash | **CC BY-SA 4.0** | Credit; the list itself stays under the same license |
| `src/lib/space/sgp4.ts` | Calculation of satellite orbits | A port of `sgp4` 2.27 by Brandon Rhodes | MIT | The text of the license, in `static/licenses.txt` |

- CelesTrak states no license for its own work. Its status codes and its groups are therefore not in the
  repository; only numbers that we counted with them are.
- `scripts/part-07/prepare_orbits.py` makes both files from the packed copy of the orbit data in `data/raw/space/catalog/`
  and the classes in `data/processed/space/classes.json.xz`. That folder also holds a packed copy of GCAT: the US Space
  Command allows passing on the orbit data with citation, and GCAT is CC BY 4.0.
  `research/part-07/satellite-catalog.md` says how to get it again and what would then be different.
- `scripts/data/build_people.py` makes `people.bin` from the download, which is not in the repository.
- `scripts/data/build_delhi.py` makes `delhi.json` from the same download.
- `scripts/part-07/place_requests.py` makes `requests.json` from `people.bin`. Run it again whenever `people.bin` changes.
- The picture never shows live positions. The date of the data is on the page.

## Data of Parts 07 and 08

In `static/data/divide`, loaded when a picture first needs it. Made by the scripts in `scripts/part-08/`,
whose headers name every input. The numbers that the texts say are in `src/lib/data/divide-*.json`, each
with the ids of its sources.

| Files | Content | Origin | License | Made by |
| --- | --- | --- | --- | --- |
| `humanity-10k.bin`, `humanity-100k.bin` | The people of the world as points, one for about 10,000 or 100,000 people, online or offline from 1990 to 2026 | Settlements of GeoNames, UN World Population Prospects 2024, shares online of the World Bank and Our World in Data, ITU for 2026, the survey of Taiwan's Ministry of Digital Affairs | CC BY 4.0; CC BY 3.0 IGO (UN); CC BY-NC-SA 3.0 IGO (ITU); CC0 1.0 (Taiwan) | `prepare_population.py`, `build_humanity.py` |
| `addresses/ipv4-map.bin` | The IPv4 address space as sums for each /16 | IANA registries and the statistics of the five regional registries | CC0 1.0 (IANA); the terms of each registry | `build_addresses.py` |
| `atlas/regions.json`, `regions-2048.webp`, `regions-4096.webp` | The countries of the atlas, and which one each point of the Earth belongs to | Natural Earth 1:50m | Public domain | `build_speed_atlas.py` |
| `atlas/speed-*.json` | Speed tests per country, 2026 Q3 | Speedtest by Ookla Global Fixed and Mobile Network Performance Maps | **CC BY-NC-SA 4.0**, with the attribution text in each file | `build_speed_atlas.py` |
| `atlas/adoption.json`, `adoption-<year>.json` | Share of people using the Internet, as published | World Bank and Our World in Data; Taiwan's Ministry of Digital Affairs | CC BY 4.0; CC0 1.0 | `build_atlas_layers.py` |
| `atlas/coverage-3g.json`, `coverage-4g.json` | Share of people within reach of 3G or 4G | ITU through the World Bank | CC BY 4.0 per catalog record, [scope under review](../DATA-LICENSES.md#itu) | `build_atlas_layers.py` |
| `atlas/ipv6.json` | Share of tested users that can use IPv6 | APNIC Labs | © APNIC, re-use with attribution | `build_addresses.py` |
| `atlas/ipv4-per-person.json` | IPv4 addresses registered in a country, per person | Statistics of the regional registries, UN World Population Prospects 2024 | As the registries; CC BY 3.0 IGO | `build_atlas_layers.py` |
| `atlas/profile.json` | Population, working time for mobile data in eight economies, and the point that the globe turns to | UN World Population Prospects 2024, our calculations | CC BY 3.0 IGO | `build_atlas_layers.py` |
| `topology/as-*.bin` | The networks of the Internet and the links that the pictures draw, with AS names | The CAIDA UCSD AS Relationships and AS Organizations Datasets, 2026-12-01, with routing data from RouteViews and RIPE RIS | **CAIDA Acceptable Use Agreement** | `prepare_as_topology.py`, `layout_as_topology.py`, `build_shape.py` |

- Each file of the atlas states its license, its period and the ids of its sources in its header. The
  legend of the atlas shows them.
- The RIPE NCC allows its records only unmodified, so `ipv4-map.bin` holds sums and no single record.
- The site uses selected CAIDA links and AS names. The repository also contains derived node and
  neighbor tables. See [CAIDA](../DATA-LICENSES.md#caida) for the distinction.
- The atlas shows working time for eight economies. The repository contains additional price
  fields from ITU spreadsheets. See [ITU](../DATA-LICENSES.md#itu) before redistributing them.

## Fonts

The browser loads Latin and Latin Extended from the four Fontsource files in
`src/lib/ui/fonts.css`. Inter, Frank Ruhl Libre and IBM Plex Mono are used to render the device
textures offline. The Chinese and Japanese fonts come from
[google/fonts](https://github.com/google/fonts) at commit `214da10a99e5a6d390cb7465c4bd217f4d3f41ce`.
The script `scripts/assets/subset_fonts.py` makes the local WOFF2 files.

| Typeface         | Files                                                                        | Source                               | Copyright                                         | License |
| ---------------- | ---------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------- | ------- |
| Newsreader       | Latin, Latin Extended                                                        | `@fontsource-variable/newsreader` 5.3.1 | 2020 The Newsreader Project Authors                | OFL 1.1 |
| Instrument Sans  | Latin, Latin Extended                                                        | `@fontsource/instrument-sans` 5.3.1 | 2022 The Instrument Sans Project Authors           | OFL 1.1 |
| Inter            | Latin, Latin Extended                                                        | `@fontsource-variable/inter` 5.3.2   | 2016 The Inter Project Authors                    | OFL 1.1 |
| Frank Ruhl Libre | Latin, Latin Extended                                                        | `@fontsource/frank-ruhl-libre` 5.3.1 | 2015 The Frank Ruhl Libre Project Authors         | OFL 1.1 |
| IBM Plex Mono    | Latin                                                                        | `@fontsource/ibm-plex-mono` 5.3.2    | 2017 IBM Corp.                                    | OFL 1.1 |
| Chiron Sung HK   | `static/fonts/zh-Hant/serif*.woff2`                                          | google/fonts `214da10`, subset       | 2025 The Chiron Sung HK Project Authors            | OFL 1.1 |
| Chiron Hei HK    | `static/fonts/zh-Hant/sans*.woff2`, `src/lib/ui/fonts/languages-tc.woff2`    | google/fonts `214da10`, subset       | 2025 The Chiron Hei HK Project Authors             | OFL 1.1 |
| Noto Serif JP    | `static/fonts/ja/serif*.woff2`                                               | google/fonts `214da10`, subset       | 2017-2024 Adobe                                   | OFL 1.1 |
| Noto Sans JP     | `static/fonts/ja/sans*.woff2`, `src/lib/ui/fonts/languages-jp.woff2`         | google/fonts `214da10`, subset       | 2014-2021 Adobe, with Reserved Font Name 'Source' | OFL 1.1 |

Headings and large figures use Newsreader at 380 or Chiron Sung HK at 500. Body text uses
the same families at 400 and 440 respectively. Controls, labels and tables use Instrument Sans
or Chiron Hei HK at 400. Japanese uses Noto Serif JP and Noto Sans JP at 400.

Each locale stylesheet lists its characters in `unicode-range`. The Chinese fonts also include
digits and punctuation for numbers. The two `languages-*.woff2` files contain just the letters
needed by the language menu.

The license asks that its text and the copyright line go with every copy of the fonts.
`scripts/assets/licenses/` holds the `OFL.txt` of each Chiron and Noto family from google/fonts,
and `build_licenses.mjs` adds them to `static/licenses.txt`.

## Poster and icons

| File                       | Content                                         | Origin                     | License and credit                                          | Made by              |
| -------------------------- | ----------------------------------------------- | -------------------------- | ----------------------------------------------------------- | -------------------- |
| `static/assets/earth.webp` | The globe, shown until the 3D view has loaded   | Picture of this site       | Own work; carries the credits of the globe and the cables   | `render_poster.mjs`  |
| `static/favicon.svg`       | Site logo and tab icon                          | Provided for this site     | Supplied as SVG                                             | Project owner        |

The symbols on buttons are paths in `src/lib/ui/Icon.svelte`. No icon library is used.

Render the poster again after a change to the globe, the cables on it or the opening view.

## Data

Figures from publications are used as facts and cited in the notes panel. `data/sources/` records
the terms recorded for each source. For the data files used in the visualizations, see
[Satellites and stars](#satellites-and-stars) and [Data of Parts 07 and 08](#data-of-parts-07-and-08).
Conditions to keep in mind:

- **Non-commercial.** ITU publishes Facts and Figures under CC BY-NC-SA 3.0 IGO, Ookla its open data
  under CC BY-NC-SA 4.0, and Cloudflare the data files of Radar under CC BY-NC 4.0. All three exclude
  commercial use. The speed layers derived from Ookla's data carry its license.
- **CAIDA.** Its Acceptable Use Agreement asks that the data be cited, and that every publication that
  uses it, web pages included, be reported to CAIDA. See [reporting instructions](../DATA-LICENSES.md#caida).
- **Credits.** The page names its sources in the section `credits` of
  `src/lib/i18n/locales/en/info.ts` and in the notes of each scene of Parts 07 and 08.

## Software in the build

three.js with its meshopt decoder (MIT), d3-geo (ISC), Svelte and SvelteKit (MIT).

`static/licenses.txt` contains the project's MIT license and the notices for dependencies, fonts and
`sgp4`. The site links to it. Regenerate it when the license, dependencies or fonts change.

```sh
node scripts/assets/build_licenses.mjs
```

## Photographs in the research notes

60 photographs lie in `research/architectural-references/images` and `research/part-06/images`. They are
working material and not part of the site. Most are under CC BY or CC BY-SA. Author, license and page of each
one are in [the first README](../research/architectural-references/README.md) and in
[visual-references.md](../research/part-06/visual-references.md). Keep these lists with the pictures, also in
a copy of the repository.

## Making the assets again

Set up [the Python environment](development.md#requirements-and-installation) first. Run everything from the
root of the project.

Models, in this order, because some scripts read what earlier ones write. `build_coast.py` also needs the
[maps](#maps-of-taiwan-and-taipei), and `build_landing.py` the [depths](#beach-landing-station-and-sea-floor):

```sh
.venv/bin/python scripts/assets/build_hdd.py
.venv/bin/python scripts/assets/build_hdd_unit.py
.venv/bin/python scripts/assets/build_references.py
.venv/bin/python scripts/assets/build_crowd.py
.venv/bin/python scripts/assets/build_subsea.py
.venv/bin/python scripts/assets/bake_stack.py
.venv/bin/python scripts/assets/build_home.py
.venv/bin/python scripts/assets/build_devices.py
.venv/bin/python scripts/assets/build_city.py
.venv/bin/python scripts/assets/build_street.py
.venv/bin/python scripts/assets/build_cell.py
.venv/bin/python scripts/assets/build_exchange.py
.venv/bin/python scripts/assets/build_interconnect.py
.venv/bin/python scripts/assets/build_coast.py
.venv/bin/python scripts/assets/build_landing.py
.venv/bin/python scripts/assets/build_ship.py
.venv/bin/python scripts/assets/build_aircraft.py
.venv/bin/python scripts/assets/build_aircabin.py
.venv/bin/python scripts/assets/build_antennas.py
.venv/bin/python scripts/assets/build_ice.py
.venv/bin/python scripts/assets/build_mountain.py
.venv/bin/python scripts/assets/build_peaks.py
.venv/bin/python scripts/assets/build_space.py
.venv/bin/python scripts/assets/build_orbiters.py
.venv/bin/python scripts/assets/build_spacecraft.py
node scripts/assets/optimize.mjs
```

`optimize.mjs` takes names, such as `optimize.mjs home cell`, and then treats only these. Some script headers
start with `.work/with-blender.sh`. That file is not in the repository and not needed. It only limits how many
builds run at the same time.

Computed textures:

```sh
.venv/bin/python scripts/assets/build_clouds.py
.venv/bin/python scripts/assets/build_sea.py
.venv/bin/python scripts/assets/build_seabed.py
```

Maps:

```sh
.venv/bin/python scripts/data/fetch_terrain.py
.venv/bin/python scripts/data/build_geo.py
.venv/bin/python scripts/data/build_coast_tiles.py
.venv/bin/python -I scripts/data/build_travel_maps.py
```

- `fetch_terrain.py` downloads to `data/raw/cache`, which is not committed. The elevation model alone
  is 466 MB.
- `build_coast_tiles.py` and `build_travel_maps.py` need the land polygons, which no script downloads. Get the
  zip file named in `scripts/data/land.py` and unpack it into `data/raw/cache/osm-land`.
- `build_coast_tiles.py` deletes the old tiles first, takes no options, and starts 24 processes that
  together use about 7 GB of memory. Lower the number in `main()` on a smaller machine.
- The maps and the coast tiles come out identical, byte for byte. The models differ by a few hundred
  bytes from run to run. Look at them before you commit them.

Three models need real land:

| Model | Input | Made by |
| --- | --- | --- |
| `coast`, and `landing` after it | `.work/part-04/maps/dem/n24e121.npy`, heights from Copernicus DEM GLO-30. Not committed | `scripts/data/fetch_heights.py beach`, downloads 37 MB |
| `mountain` | `.work/part-06/mountain/dem`, heights from Terrain Tiles of zoom 12, 11 and 9. Not committed | `scripts/data/fetch_heights.py mountain`, downloads 97 tiles |
| `mountain` | `data/raw/remote/terrain-outlines.json`, outlines from the BC Data Catalogue. In the repository | `scripts/data/fetch_bc_terrain.py`, only needed for newer outlines |

The downloads of these two scripts have not been run in their present form. From files that were downloaded
earlier, `fetch_heights.py` makes the same arrays, byte for byte.

Submarine cables, after the maps, because the script needs the same cache:

```sh
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 .venv/bin/python scripts/data/build_cables.py
```

It keeps finished sections in the cache and only calculates new and changed ones. `WORKERS` sets the
number of processes, up to 400 MB each. `--regions` and `--out` allow a trial.

Depths, after the cables, because they follow the course of one of them:

```sh
.venv/bin/python -I scripts/data/build_ocean_terrain.py
.venv/bin/python -I scripts/data/build_ocean_profile.py
node scripts/data/build_ocean_section.mjs
```

Fonts for Chinese and Japanese, after a change of the texts in `src/lib/i18n/locales/zh-Hant/` or
`src/lib/i18n/locales/ja/`:

```sh
.venv/bin/python scripts/assets/subset_fonts.py
node scripts/assets/build_licenses.mjs
```

The first run downloads 52 MB of fonts to `data/raw/cache/fonts`. The script prints the size of each
file and the `unicode-range` of the language-menu subsets, which `src/lib/ui/fonts.css` repeats. A
locale whose sans would exceed 600 KB is cut into `*-core.woff2` and `*-panel.woff2`, the second with
the characters that only the notes use.

Poster, with the development server running. It must match the first frame of the 3D view, so render
it again after any change to the globe, its colors or the opening view:

```sh
node scripts/assets/render_poster.mjs
```

To judge a model without the site:

```sh
.venv/bin/python scripts/assets/preview.py .work/assets/hdd.glb .work/preview.png 35 30
```

The numbers are the azimuth and the elevation of the camera in degrees.

## Adding an asset

1. Prefer own work from published dimensions. Download only what has a license that allows changes and
   distribution, and check the license on the page of the author.
2. Record the source in `data/sources/`, with its license in the words of the publisher.
3. Commit the script that makes the shipped file.
4. Stay within the budgets that `pnpm data:validate` checks: 1.2 MB for a texture, 2.75 MB for a model
   and 3.5 MB for its version with 2048 px textures. Large models load only with the part that shows
   them.
5. Add the asset to this document and, if a credit is required, to the section `credits` in `info.ts`.

## Open questions

1. **Maps and the ODbL.** The site names OpenStreetMap and the license, offers the cables and landing points
   as GeoJSON, and describes how all other maps were derived. What is left: nobody with legal knowledge has
   checked that this description is enough under section 4.6 of the license. It also leaves out the
   computed routes of cables. For them the land polygons only served to keep the lines off the land, and we
   take it that they are no data of OpenStreetMap.
2. **Terrain Tiles.** It is not established which contributing sources cover each area. The site names
   the likely ones and links the publisher's complete list. For the mountains in Canada our record names
   the Canadian Digital Elevation Model. Whether that holds for the whole 100 km was not checked.
3. **Outlines taken from pictures.** The manual of the hard drive is "All rights reserved". The proportions of the aircraft were measured in planning documents of makers, and
   those of the broadband satellite in drawings of its operator. Whether tracing or measuring an outline
   needs permission was not examined.
4. **SIGCables routes.** EMODnet publishes them under CC BY 4.0, and we use them from there. The SIGCables
   site itself states no license, and an import of the same cables into OpenStreetMap has no recorded
   permission.
5. **CAIDA.** Confirm publication reporting and the scope of permission for the browser files and
   the tables in Git. See [topology research](../research/part-08/as-topology.md).
6. **Coverage and prices.** Verify the scope of the World Bank release of ITU indicators and permission
   for the selected spreadsheet fields. See [data licenses](../DATA-LICENSES.md#itu).
7. **Transcribed tables.** Check applicable rights before redistributing extracts from commercial
   reports. See the [commercial reports notice](../DATA-LICENSES.md).
