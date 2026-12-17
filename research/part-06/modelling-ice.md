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
blue (0.46 : 0.62 : 0.84). Flat snow in the sun is 0.88 in the picture (linear), neutral. Slopes towards the sun
go up from there and approach 1 slowly, so that no ridge is cut off at white.

**Light in the engine.** The picture already holds the light, so usual lighting would darken each drift a
second time. All three kinds of snow follow one rule, `snow.light` in `ice.json`: as level ground, without
reflections, times the sunlight on the finest relief from the normal map. With different rules for the snow
near the station and the plain, a rectangle of 256 × 128 m shows from above. The engine raises the light of the
whole place, ground and station alike, until flat snow of 0.88 is white on the screen. The colour that was asked for
is about #E9ECEF.

**Plain.** A picture of 256 m repeats, made in the same way. It is bent a little, and broad streaks of a few
per cent in the vertex colours lie over it, so that the repetition does not show. Two meshes, to 620 m and to
9 km, because the compressed file stores places with 14 bits over the size of a part. The fine normal map is
only on the first: from far away it gives nothing but a pattern. Both follow the curve of the Earth, share the
same border in all three versions, and the outer rim dives below the endless plain of the engine. Between 0.8 and
5 km the streaks fade and the colour rises to an even 0.88, the same as that plain. The far mesh stores places to
1 m only, so a hem of 1.6 m on both sides of the border covers the gaps.

## Built things

One material with an atlas of 1024 × 1024 (base, normal, roughness) serves everything that was built: wall
panels with joints, ribs, corrugated steel, grating, louvres, tracks, shell of the dome, doors, wood, cloth.
Paint is a vertex colour. The occlusion (Cycles, 2.6 m) is multiplied into it. The people are distance fields,
one per garment, turned into a surface and reduced. Every part has a middle and a low version.

**Roof of the northern module.** The tour ends here, 2 to 6 m from the two flat terminals. They sit on a beam on
two trestles, which stand loose on slabs and rubber mats. The supply box hangs under the beam. The cable to the network
follows `cable.flatToRoom` exactly, with the same rounded corners as in the engine: from the terminal through a pipe, then in
a tray on rubber feet to a hood over the hole in the roof. The signal therefore runs in a cable that can be seen. Around it: walkway
with railing, hatch, vents, air handling unit, a line to hook on to along both edges, snow in the lee of each thing.
The arrangement is our decision. No maker's mounting was copied.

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

| Round | What was weak | What was changed |
| --- | --- | --- |
| 1 | Ridges looked like parallel brush strokes. Dark smudges around the windows. Skis, stairs and gratings nearly black. Seams of the dome like welds. Black rectangles in the snow below sledges. Corners in the tracks. A regular pattern from 3 km. | New calculation for the ridges, with calm patches between. Shade taken from the open corners of a wall, not from those hidden in a frame. Lighter steel and grating. Flat seams. Sky light on the ground never below 0.42. Tracks follow curves. |
| 2 | Drifts beside sledges and vehicle like ink, because picture and surface both darkened them. Saw teeth between plain and far plain. Snow on roofs and skis as white rectangles. Dark strips above the windows of the red module. The dish without any structure. | Slope of the drifts only in the picture. Same roughness for all snow. Mounds with irregular outline. Softer drifts. Twelve panels in the dish, whites a little darker. |
| 3 | A sharp line between the snow near the station and the plain, which had no fine relief. | Fine relief on the plain up to 620 m, without patches that repeat. |
| 4 | Pictures in the engine's own `RemoteScene`: a rectangle around the station, blurred snow near the dish, gaps in the plain where the engine mixes versions, black skis, a black strip for the stairs and a creased dome in the low version. | One rule of light for all snow. The same border in all versions. Snow over the skis. Better low versions. |
| 5 | Review of the site: snow like concrete (#B3B8BD), a strip like a second horizon, an empty roof with a cable that ended in the air. | Snow 0.88 instead of 0.74, bluer shade; light and horizon in the engine. New roof around the terminals. Railings whose bars are no longer black. Flat roofs without the dark areas that came from their few corners. Snow that covers the skis. No line at 620 m. |

After each round the compressed file was looked at again: in rounds 1 to 4 in test stages, in round 5 on the site
itself, at the moments of the tour and in Explore.

## Numbers

| | Full | Middle | Low |
| --- | --- | --- | --- |
| Triangles with everything in the picture at once | 219,489 | 80,040 | 19,931 |
| of which snow near the station | 91,000 | 30,000 | 9,000 |

29 parts in three versions each, 4 materials, 7 pictures. File: 2,460,100 bytes, most of it geometry.
The budget was 220,000 triangles and 2.5 MB.

Checks by calculation: the dish keeps 0.50 m to the dome in every position from −5° to 95° of elevation.
Azimuth 0 and elevation 3.7 in the pointing rule look north and 3.7° up.

## What is simplified or weak

- The picture of the snow near the station has 12.5 cm per pixel. From closer than about 8 m the ridges look
  soft, the shadows of railings and legs too. The lowest heights for the camera are in `ice.json`.
- Both limits are nearly used up: about 500 triangles and 40 kB are left.
- The roofs of the other four modules have less on them than the one in the north. They are for a distance of more than 15 m.
- The drifts on the roofs are smooth low mounds. From 2 m they have no grain of their own.
- Without the light rule for snow the borders show and the snow near the dish looks blurred. See above.
- The sun is fixed. With another sun the shadows in the picture are wrong.
- The people are for a distance of more than 15 m. From close by the coats look like rubber and have no seams.
- The vehicle has plain surfaces: no interior, one dark colour for the glass.
- Nothing can be seen through the windows. The network room and the device are places, not models.
- The drifts follow rules of thumb for scoops and tails. They are not a simulation of the wind.
- The peaks are 44 km away and at most 0.2° high: a few dark pixels, or none in haze.
- The wind from the east is a decision. No source was found for this place.
