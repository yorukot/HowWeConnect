# Maps, metropolitan network and the line to the coast

Checked on 2026-12-16. Source records, named in [brackets]: `data/sources/travel-maps.json`.

## Result

- Land, rivers, roads and districts are real. They come from OpenStreetMap, state of 2026-12-09 [osm-taiwan-shapes-2026-12-09].
- Every network line is invented. This is also true where a line follows a road.
- The line to the sea ends on a beach near Toucheng in Yilan, at 24.853° N, 121.831° E. That is a place with the precision of the town. It is not the position of a landing station, and nothing is drawn there.
- Three credits are needed. They are listed below.

## What is drawn from what

| Picture | Source | Own work |
|---|---|---|
| Coastline, rivers, roads, built-up areas, districts | [osm-taiwan-shapes-2026-12-09] | chosen, simplified, quantised |
| Relief of the island | [aws-terrain-tiles-taiwan] | shading |
| Land at the shore, Turtle Island | [copernicus-dem-glo30] | flat land smoothed, beach profile drawn |
| Houses, roads, woods and fields at the shore | [osm-taiwan-shapes-2026-12-09] | houses as plain boxes; their heights are invented |
| Trees, surf, sea | none | drawn |

## The metropolitan network

33 links reach 30 districts of greater Taipei. They start at the exchange of the invented neighbourhood and follow main roads, because a line along streets is easier to read on a map. Which districts are joined to each other is our choice. No source for real routes in the city was looked for or used.

## The line to the coast

No evidence was found for where fibre runs today along railways, motorways or power lines in Taiwan (see `README.md`). So the line follows the general lie of the land from Taipei to the plain of Yilan. It was not laid on a named road or railway. It stays on land.

The stored topology ends in Yilan. The last part, from there to the beach, was added for this picture.

## Credits that are needed

- © OpenStreetMap contributors, ODbL 1.0. Extract by Geofabrik.
- "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." This is the wording that the page asks for when data have been changed.
- Terrain Tiles, Mapzen / AWS Open Data. The site credits them already for the globe.

## Rejected

- **Nominatim.** The first version of the script asked it for district points. The service refused after its limits were broken. The points now come from the extract, and the script no longer contains the address.
- **Exports of the Humanitarian OpenStreetMap Team.** Same data, but too slow to work with. Not used.
- **ESA WorldCover.** Loaded for trial. The land use in OpenStreetMap was enough. Not used.
- **Overpass.** It answered with errors 500 and 502. Not used.

## What must not be said

- That a line shows a real cable, or that a real cable comes ashore at this beach.
- That the metropolitan links are how districts of Taipei are connected.
- That the line follows a railway, a motorway or a power line.
- That heights, houses or trees at the shore are exact.

## Open questions

- The full licence text of the Copernicus model is a PDF on the same page. It was not read.
- The beach was chosen on the map. Its look was not compared with photographs.

## Search queries

None. The pages were opened directly: the Copernicus data space (COP-DEM), the AWS registry (copernicus-dem), `copernicus-dem-30m` (readme), and the download pages of Geofabrik.
