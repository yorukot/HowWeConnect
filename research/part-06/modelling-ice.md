# The station on the ice: how the model was made

Model: `static/assets/models/ice-1k.glb`. Script: `scripts/assets/build_ice.py`. Positions, pivots, places,
cable, light and views: `src/lib/remote/layout/ice.json`, written by `build_ice.py --layout`. Sizes:
`data/raw/remote/antarctica.json`, key `model`, which says for each value whether it is published, calculated
or our decision. Date: 2026-12-17.

The station is invented. No station looks like this one, and none stands at this place.

## What was decided

- **Plan.** Five modules of 20 × 10 m stand in a line from north to south, across the wind from the east. The
  wind blows through below them and takes the snow with it. The dish stands 34 m north of the end of the line, outside the
  wind shadow of the station. Sledges stand south of it, the hut and the mast on the windward side.
- **Sun.** 17.4° high at azimuth 33° (10 October, 20:00 UTC). It is fixed, because the snow near the station
  has its shadows in the picture. A shadow is 3.2 times as long as the thing is high.
- **Colours.** Light grey walls and one muted red module. Blue is used nowhere: it belongs to the signal. The
  shade on the snow is blue-grey with little colour in it.
- **No text.** No name, logo, number or flag of a nation. The flags along the routes are plain and red.

## Snow

The relief has three scales, and each is made in the way that costs least:

| Scale | How | What it shows |
| --- | --- | --- |
| over 2 m | mesh of `snow-near`, 256 × 128 m | swept trench below the line, bank behind it, scoops and tails at everything that stands in the snow, ruts |
| 0.25 to 4 m | picture of `snow-near`, 2048 × 1024, 12.5 cm per pixel | ridges with their light and cast shadows, tracks, footsteps, shadows of everything that stands still |
| under 1 m | normal and roughness maps that repeat every 16 m | broken edges, ripples, single glazed grains |

**Ridges (sastrugi).** Not a noise picture. Blocks of hard snow are laid out with a steep front towards the
wind. Then a calculation walks down the wind, row by row: behind each block the surface sinks slowly and
spreads to the sides. That gives the broken edges on the windward side and the smooth tails on the other.

**Light in the picture.** For every point: the slope towards the sun, the shadow that the relief casts, the
part of the sky that it sees, and the sun and sky that the buildings leave over (two renderings of the ground
from above with Cycles, sun and sky apart). Sunlight counts as warm (1 : 0.90 : 0.77), light of the sky as
blue (0.50 : 0.63 : 0.80). The picture then holds the colour divided by the light that the surface gets from
its own slope in the engine. Otherwise a drift that leans away from the sun would be darkened twice.

**Plain.** A picture of 256 m repeats, made in the same way. It is bent a little, and broad streaks of a few
per cent in the vertex colours lie over it, so that the repetition does not show. It has no normal map: from
far away that gave a regular pattern. Two meshes, to 620 m and to 9 km, because the compressed file stores
places with 14 bits over the size of a part. Both follow the curve of the Earth.

## Built things

One material with an atlas of 1024 × 1024 (base, normal, roughness) serves everything that was built: wall
panels with joints, ribs, corrugated steel, grating, louvres, tracks, shell of the dome, doors, wood, cloth.
Paint is a vertex colour. The occlusion (Cycles, 2.6 m) is multiplied into it. The people are distance fields,
one per garment, turned into a surface and reduced. Every part has a middle and a low version.

The dish under the dome is in two parts with their own axes, azimuth and elevation, and the dome is a part
that can be lifted. With the dome off the reflector of 2.4 m turns freely.

## Pictures looked at

On 2026-12-16, for shape, light and proportion only. Nothing of them is part of the site, and no station was
copied.

- Alfred Wegener Institute, press pictures of a station on an ice shelf, photographer T. Steuer, linked from
  <https://www.awi.de/en/about-us/service/press/single-view/10-jahre-neumayer-station-iii.html>:
  `2011_Aussenaufnahmen_TSteuer-004.jpg` and `-012.jpg` (building on legs, trodden snow),
  `2011_Bauwerk_TSteuer-042.jpg`, `2011_Luftchemie_TSteuer-012.jpg` (container on legs with railing and
  stairs), `2011_Meteorologie_TSteuer-047.jpg`, `2011_Antarktis_TSteuer-020.jpg` and `-049.jpg` (surface of
  the snow), `2011_SupplyNMIII_TSteuer-005.jpg`, `2011_Versorgung_TSteuer-004.jpg` (sledges, vehicles).
- Architect's page of a station with modules on ski legs:
  <https://hbarchitects.co.uk/halley-vi-british-antarctic-research-station/>, and the article
  <https://www.architecturalrecord.com/articles/2789-halley-vi-antarctic-research-station-by-hugh-broughton-architects>.
- NASA picture library, balloon campaign in Antarctica, `GSFC_20171208_Archive_e001125`, `e001146`, `e001148`,
  `e001149`, `e001466`, `e001468`, `e001475`, `e001477`, `e000945`, through <https://images.nasa.gov>.

What they taught: snow under a low sun is not pure white, and a white wall in the sun is brighter than the
snow. Shade is blue-grey, not blue. The horizon is sharp. Cables hang on poles. Skis and feet are partly
covered with snow.

Wikimedia Commons answered a search with HTTP 429. We stopped there and did not ask again. Two other pages
(`ice.org.uk`, `antarcticsun.usap.gov`) refused or did not answer and were left alone.

## Rounds

Pictures were taken with the engine's own sky, air and endless plain (`.work/part-06/ice/view`), from the
views in the layout.

ROUNDS

## Numbers

NUMBERS

## What is simplified or weak

WEAK
