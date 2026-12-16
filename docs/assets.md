# Assets

Every file that the site ships, where it comes from, under which licence, what was changed, and
which script makes it. Licences are stated as recorded in `data/sources/` or in the package of the
asset. What could not be established is under [Open questions](#open-questions).

"Own work" means made for this project. The project itself has no licence yet, see
[Open questions](#open-questions).

## 3D models

In `static/assets/models`, binary glTF, compressed with meshopt, textures as WebP.

| File                         | Content                                                                 | Made by                     |
| ---------------------------- | ----------------------------------------------------------------------- | --------------------------- |
| `hdd-1k.glb`, `hdd-2k.glb`   | 3.5-inch hard drive, with textures of 1024 and 2048 px                  | `build_hdd.py`              |
| `hdd-unit.glb`               | The same drive in three simple levels, for scenes with a hundred drives | `build_hdd_unit.py`         |
| `usb.glb`                    | USB flash drive                                                         | `build_usb.py`              |
| `references.glb`             | Person, building, Taipei 101, airliner, space station, satellites       | `build_references.py`       |
| `crowd.glb`                  | Three standing adults in everyday clothes, which stand for a hundred people | `build_crowd.py`        |

- **Origin and author**: own work, modelled in Python with Blender. No model was downloaded.
- **Licence**: own work. No credit to others is required.
- **Basis**: published dimensions, used as facts. The documents themselves are under copyright and are
  not shipped. Hard drive: Seagate data sheet and product manual, Serial ATA specification. Flash
  drive: Kingston data sheet, USB 3.1 legacy connector specification. Other objects: the sources in
  `data/sources/physical-comparisons.json` and `astronomy.json`. Two outlines were taken from
  pictures: the cover of the hard drive was traced from a figure in the product manual, and the
  outline of the flash drive was scaled from the photograph in its data sheet. The finish of the metal
  was judged from two CC0 photographs on Wikimedia Commons, of which nothing is shipped.
  The standing adults are 1.72 m tall before they are varied. This height is our own choice.
- **Labels**: original artwork without any maker's marks. The lettering is rendered into the textures
  with Inter, IBM Plex Mono and Instrument Serif, see [Fonts](#fonts).

<!-- TODO(part-04): add the models of the fourth chapter, with origin, licence, basis and script. -->

## Submarine cable

`subsea-1k.glb` (0.80 MB) and `subsea-2k.glb` (0.98 MB) in `static/assets/models`, with textures of 1024 and
2048 px. Made by `build_subsea.py`, shown by `src/lib/engine/actors/subsea.ts` and `fiber.ts`.

- **Origin and licence**: own work, modelled in Python with Blender, textures included. No credit to
  others is required.
- **Content**: the layers of a deep-sea cable, which slide along its axis, an armored cable for shallow
  water, a pencil, a coin, and one optical fiber at 100 times its size. Parts have up to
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
- **Our choice**: the colors of the fiber coatings, the 12 fibers, how far the layers are cut back, and
  the colors, length and speed of the light in the fiber. Real light in such a fiber is infrared.

## Textures

In `static/assets/textures`, WebP. The maps store distances, shading and heights in one channel.
The shaders add the colours.

| Files                             | Data                                               | Licence                                   | Required credit                                   |
| --------------------------------- | -------------------------------------------------- | ----------------------------------------- | ------------------------------------------------- |
| `globe-relief-2k`, `-4k`          | NOAA ETOPO 2022, 60 arc-seconds                    | Free for any use                          | Citation requested: DOI 10.25921/fd45-gt74        |
| `globe-height-2k`                 | NOAA ETOPO 2022                                    | Free for any use                          | As above                                          |
| `globe-coast-2k`, `-4k`           | Natural Earth, coastline and lakes                 | Public domain                             | None; the site credits it                         |
| `region-*`, `basin-*`             | Terrain Tiles by Mapzen on AWS Open Data; Natural Earth | A composite, see below; public domain | Mapzen and the contributing sources               |
| `coast/<column>-<row>` (119 files) | OpenStreetMap, simplified land polygons from osmdata.openstreetmap.de | ODbL 1.0           | © OpenStreetMap contributors, with the ODbL named |
| `moon`                            | NASA CGI Moon Kit (LRO and LOLA data)              | NASA media guidelines                     | NASA's Scientific Visualization Studio            |
| `stack-side`, `stack-top`         | Renderings of our own hard drive                   | Own work                                  | None                                              |
| `clouds-a`, `clouds-b`            | Renderings of eight computed cumulus clouds        | Own work                                  | None                                              |
| `cloud-map`, `cloud-field.bin`    | Computed places and sizes of 5,000 clouds          | Own work                                  | None                                              |
| `sea`                             | Computed slopes of small waves, and foam           | Own work                                  | None                                              |

- **Changes to the maps**: resampled to the size of each map, converted to shaded relief, to a height
  on a square-root scale, or to the distance from the shore, and compressed. Made by
  `scripts/data/build_geo.py`; the coast tiles by `scripts/data/build_coast_tiles.py`.
- **Changes to the Moon**: colour and height combined into one shaded picture of 1024 × 512 px.
- **Terrain Tiles** combine data sets with terms of their own. For the two areas used here
  (East Asia and the Taipei basin) our record names ETOPO1, GMTED2010, SRTM, GMRT and national models.
  The [attribution page of the tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
  asks for Mapzen and for a line for each source, such as "SRTM data courtesy of the U.S. Geological
  Survey".
- **OpenStreetMap** asks that the credit be near the map and name the licence, see its
  [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines).
- **Stack pictures** are baked by `scripts/assets/bake_stack.py`.
- **Clouds and waves** are computed by `scripts/assets/build_clouds.py` and `scripts/assets/build_sea.py`.

<!-- TODO(part-04): add the textures and map data of the fourth chapter, such as `clouds-*`, `cloud-*`, `seabed-grain`
     and `src/lib/data/travel*.json`, with origin, licence, credit and script. Check GEBCO (`scripts/data/gebco.py`). -->

The credits are in the section `credits` of `src/lib/i18n/locales/en/info.ts`.

## Submarine cables and hubs

`src/lib/data/network.json` has the lines, and `src/lib/data/cables.json` the details.

- **Cables**: names, years and landings are facts from licences, operators, Wikipedia and the press, no
  text copied. Each record in `data/raw/cables/` names its sources. How many there are, and which share
  of the routes is charted, is in [research/cables/README.md](../research/cables/README.md).
- **Routes**: charted where an open chart exists, see the table. All the rest is computed by us and
  approximate.
- **Hubs**: 50 cities with large exchange points, in `data/raw/network-hubs.json`, each with its
  source. Coordinates are from Wikidata.

| Charted routes and shore ends from | Licence | What it asks |
| --- | --- | --- |
| OpenStreetMap | ODbL 1.0 | Credit, and the derived lines on offer: `static/assets/cables/openstreetmap.geojson` |
| NOAA Marine Cadastre | US public domain | Citation |
| ACMA and Geoscience Australia | CC BY 4.0 | Credit, link to the licence, note of changes |
| EMODnet Human Activities and its providers | CC BY 4.0 | Credit, link to the licence, note of changes |
| LINZ (New Zealand), shore ends only | CC BY 4.0 | Credit, link to the licence, note of changes |
| Province of British Columbia, strips of seabed and shore ends | OGL British Columbia | Credit |
| KHOA (South Korea), shore ends only | No restriction | Nothing |
| GeoNames, towns | CC BY 4.0 | Credit |

The full records are in `data/raw/cables/routes-sources.json`. The credits are in the section `credits` of
`src/lib/i18n/locales/en/info.ts`.

`scripts/data/merge_cables.py` joins the records, `scripts/data/build_cables.py` draws the lines, and
`scripts/data/check_landings.py` checks the landing points.

KIS-ORCA data must not be used either. Its terms forbid redistribution.

Data of TeleGeography must not be used, in any form. Its licence does not allow it.

## Fonts

From npm packages. `src/lib/ui/fonts.css` selects the files, and the build copies five of them.

| Typeface         | Files                      | Package                              | Copyright                                    | Licence |
| ---------------- | -------------------------- | ------------------------------------ | -------------------------------------------- | ------- |
| Inter            | Latin, Latin Extended      | `@fontsource-variable/inter` 5.3.2   | 2016 The Inter Project Authors               | OFL 1.1 |
| Instrument Serif | Latin, Latin Extended      | `@fontsource/instrument-serif` 5.3.1 | 2022 The Instrument Serif Project Authors    | OFL 1.1 |
| IBM Plex Mono    | Latin                      | `@fontsource/ibm-plex-mono` 5.3.2    | 2017 IBM Corp.                               | OFL 1.1 |

Not changed by us. The licence asks that its text and the copyright line go with every copy of the
fonts.

## Poster and icons

| File                       | Content                                         | Origin                     | Licence and credit                                          | Made by              |
| -------------------------- | ----------------------------------------------- | -------------------------- | ----------------------------------------------------------- | -------------------- |
| `static/assets/earth.webp` | The globe, shown until the 3D view has loaded   | Picture of this site       | Own work; carries the credits of the globe and the cables   | `render_poster.mjs`  |
| `static/favicon.svg`       | Icon of the page                                | Not recorded               | See [Open questions](#open-questions)                       | Written by hand      |

The symbols on buttons are paths in `src/lib/ui/Icon.svelte`. No icon library is used.

<!-- TODO(cables): render the poster again after the cables on the globe have changed. -->

## Data

Figures from publications are used as facts and cited in the notes panel. `data/sources/` records
the licence of each source. No table, picture or text of a source is shipped as a copy. One
condition to keep in mind: ITU publishes under CC BY-NC-SA 3.0 IGO, which excludes commercial use of
its material.

## Software in the build

three.js with its meshopt decoder (MIT), d3-geo (ISC), Svelte and SvelteKit (MIT).

## Making the assets again

Needs `.venv`, see the [README](../README.md#requirements-and-installation). Run everything from the
root of the project.

Models, in this order, because later scripts read what earlier ones write to `.work/assets`:

```sh
.venv/bin/python scripts/assets/build_hdd.py
.venv/bin/python scripts/assets/build_hdd_unit.py
.venv/bin/python scripts/assets/build_usb.py
.venv/bin/python scripts/assets/build_references.py
.venv/bin/python scripts/assets/build_crowd.py
.venv/bin/python scripts/assets/build_subsea.py
.venv/bin/python scripts/assets/bake_stack.py
node scripts/assets/optimize.mjs
```

Maps:

```sh
.venv/bin/python scripts/data/fetch_terrain.py
.venv/bin/python scripts/data/build_geo.py
.venv/bin/python scripts/data/build_coast_tiles.py
```

- `fetch_terrain.py` downloads to `data/raw/cache`, which is not committed. The elevation model alone
  is 466 MB.
- `build_coast_tiles.py` needs the land polygons, which no script downloads. Get the zip file named in
  `scripts/data/land.py` and unpack it into `data/raw/cache/osm-land`.
- `build_coast_tiles.py` deletes the old tiles first, takes no options, and starts 24 processes that
  together use about 7 GB of memory. Lower the number in `main()` on a smaller machine.
- The maps and the coast tiles come out identical, byte for byte. The models differ by a few hundred
  bytes from run to run. Look at them before you commit them.

Submarine cables, after the maps, because the script needs the same cache:

```sh
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 .venv/bin/python scripts/data/build_cables.py
```

It keeps finished sections in the cache and only calculates new and changed ones. `WORKERS` sets the
number of processes, up to 400 MB each. `--regions` and `--out` allow a trial.

Poster, with the development server running. It must match the first frame of the 3D view, so render
it again after any change to the globe, its colours or the opening view:

```sh
node scripts/assets/render_poster.mjs
```

To judge a model without the site:

```sh
.venv/bin/python scripts/assets/preview.py .work/assets/hdd.glb .work/preview.png 35 30
```

The numbers are the azimuth and the elevation of the camera in degrees.

## Adding an asset

1. Prefer own work from published dimensions. Download only what has a licence that allows changes and
   distribution, and check the licence on the page of the author.
2. Record the source in `data/sources/`, with its licence in the words of the publisher.
3. Commit the script that makes the shipped file.
4. Stay within the budgets that `pnpm data:validate` checks: 1.2 MB for a texture and 1.0 MB for a
   model.
5. Add the asset to this document and, if a credit is required, to the section `credits` in `info.ts`.

## Open questions

1. **OpenStreetMap credit.** The coast tiles are made from OpenStreetMap data, but the site does not
   name OpenStreetMap or the ODbL anywhere. The credit is required.
2. **Coast tiles and the ODbL.** It is not settled whether the tiles are a produced work, which needs
   only the notice, or a derivative database, which must itself be offered under the ODbL.
3. **Terrain Tiles.** It is not established which contributing sources cover the two areas, and so
   which credit lines are required. The record of this source was not checked against the original.
   The site names NOAA, USGS, SRTM and GMTED2010 "and others".
4. **Licence texts in the build.** `build/` contains no licence text for the fonts (OFL 1.1), three.js
   and Svelte (MIT) or d3-geo (ISC). These licences ask that the text and the copyright line go with
   each copy.
5. **Favicon.** No record says who made `favicon.svg`. It looks like own work, but this is not
   established.
6. **Outlines taken from pictures.** The manual and the data sheet are "All rights reserved". Whether
   tracing the outline of a device from them needs permission was not examined.
7. **The project itself** has no licence file. Until there is one, nobody else may reuse its code or
   its own models.

8. **SIGCables routes.** EMODnet publishes them under CC BY 4.0, and we use them from there. The SIGCables
   site itself states no licence, and an import of the same cables into OpenStreetMap has no recorded
   permission.
