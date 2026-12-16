# Visual references for the models of Part 06

Retrieved 16 December 2026. Numbers: `data/raw/remote/shapes.json`. Sources: `data/sources/remote-shapes.json` (ids in brackets).
Sizes of communication equipment are in `aircraft.json`, `ships.json`, `satellites.json`, `homes.json` and `antarctica.json` in the same folder and win over this file.

All objects are invented. The photographs show real ones with names and marks. Use them for proportion, construction, surface and light. Never copy a name, a colour scheme or a whole design.

## Aircraft

`shapes.json` → `aircraft`, as numbers for a script: fuselage stations, wing sections with thickness and twist, tail, nacelle, fan, pylon, fairings, doors, windows.

What makes it look real
- The wing is bent. In cruise the tip stands far above the body. The bend grows towards the tip.
- The wing twists: 6.7° nose up at the root, about 4° nose down at the tip [nasa-crm-paper].
- The engines are large: the nacelle is more than half as high as the fuselage.
- The inlet lip is bare metal, smooth, with a sharp colour line to the paint. Inside it is dull grey, then dark.
- Fan: 18 to 22 wide, curved blades [ge-genx-page, nasa-sdt-fan], dark, with a thin bright metal edge in front. The spinner is small, with a white spiral.
- The belly has a wide, flat fairing between the wings. It hides the join.
- Windows are small (0.28 × 0.47 m) against a body of 6 m. Light catches each rim.
- Panel lines show only at the joints of barrels, doors and flaps. White paint mirrors sky above and sea below: the lower half is blue-grey.

What models usually get wrong
- Nose too pointed, or cockpit windows too high and too large.
- Tail cone symmetrical. In reality the belly rises and the crown stays nearly straight.
- Flat, untwisted wing of constant thickness that sticks in the fuselage without a fillet.
- Pylon as a plain board. It starts on the upper side of the nacelle and runs under the front of the wing.
- A dark grid of panel lines over the whole skin.
- Trailing edges thick like a ruler.

Photographs
- [787 First Flight](https://www.flickr.com/photos/21683557@N00/4188984305), Dave Sizer, CC BY 2.0. Copy: `images/shape-aircraft-rear-in-flight.jpg`. The view of our chapter. Bend of the wing, thin trailing edge.
- [Singapore Airlines Airbus A350-900](https://www.flickr.com/photos/88123769@N02/48458412466), Bernard Spragg, Public Domain Dedication (CC0). Copy: `images/shape-aircraft-rear-quarter.jpg`.
- [Trent XWB](https://www.flickr.com/photos/26657772@N02/14677062078), Joao Carlos Medau, CC BY 2.0. Copy: `images/shape-aircraft-fan-front.jpg`.
- [Trent XWB](https://www.flickr.com/photos/98529529@N00/14272089101), Pink Dispatcher, CC BY-SA 2.0. Copy: `images/shape-aircraft-nacelle-side.jpg`. Seams, vents, pylon, spinner, reflections of the ground.
- [032 of 365 - [Explored]](https://www.flickr.com/photos/37161567@N04/6801761241), IncrediblyNuming, CC BY 2.0. Copy: `images/shape-aircraft-wing-in-flight.jpg`. Bend and flap track fairings in cruise.
- [SU-GEW Boeing 787-9](https://www.flickr.com/photos/129534682@N05/48865988927), Marvin Mutz, CC BY-SA 2.0. Nose and cockpit windows.
- [Asiana Airbus A350 lands at LAX](https://www.flickr.com/photos/23089307@N02/47030283862), beltz6, CC BY 2.0 (as listed by Openverse). Side view.

Drawings
- Planning manuals with views to scale: [787](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/787_ACAP_Rev_Q.pdf), [777X](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/777X_Rev_G.pdf), [A350](https://mediaassets.airbus.com/pm_38_916_916746-gxtwm2qvq4.pdf?fileName=a350-aircraft-characteristics-airport-and-maintenance-planning.pdf), [A330](https://mediaassets.airbus.com/pm_38_947_947445-4pkcw1ooov.pdf?fileName=ac-a330-dec-2026.pdf). Protected. Only measured numbers are kept.
- [NASA Common Research Model](https://commonresearchmodel.larc.nasa.gov/geometry/): free geometry of a whole aircraft for tests. The paper [nasa-crm-paper] has a table of the wing.

## Cabin

`shapes.json` → `cabin`: section as points, seats, window, frames, stringers, insulation, wiring.

What makes it look real
- Nothing is flat. Bins, ceiling and walls are curved panels with joints of 3 to 6 mm.
- Light comes from slots above the bins, not from lamps. Edges of the bins are dark against it.
- Rows of seats (0.81 m) and windows (0.61 m) do not line up.
- The window is a funnel 0.17 m deep. The pane outside is smaller than the opening inside.
- Seats stand on narrow legs in rails. One sees light below them.
- Behind the panels: frames every 0.61 m, stringers through them, dull silver bags, cables with a clamp at every frame. NASA's study has frames every 0.53 m [nasa-atcas-fuselage].

What models usually get wrong
- Cabin too high and too wide, aisle too wide (real: 0.46 m between the seats).
- Straight walls. The wall leans in already at shoulder height.
- Seat backs as plain boxes; no gap between seat and wall.
- Bright, even light. Against a window the interior is dark.
- Cables that hang free or run through the room.

Photographs
- [United Boeing 787 Cabin Lighting](https://www.flickr.com/photos/30552029@N00/49810683358), formulanone, CC BY-SA 2.0. Copy: `images/shape-cabin-ceiling-bins.jpg`. Best picture for panels, light slots, service units.
- [Boeing 787 Cabin ...](https://www.flickr.com/photos/65695019@N07/54042665771), Bernard DUPONT, CC BY-SA 2.0. Copy: `images/shape-cabin-from-behind.jpg`. Proportions in the length.
- [Inside the spacious 787 Dreamliner cabin](https://www.flickr.com/photos/60687350@N07/10832724356), Jetstar Airways, CC BY-SA 2.0 (as listed by Openverse). Shows a crew member, therefore no copy.

Drawings: cross sections in the planning manuals, 787 section 2.5.1, A350 "Typical cross-section".

## Ship

`shapes.json` → `ship`: rows of containers, hatch covers, lashing bridges, deckhouse, wake. The table of half widths was removed, because the test hull it was derived from states no licence; the model draws its own lines from the main dimensions.

What makes it look real
- The bow is knife-thin at the water and wide at the deck. At x = 149 m the deck is eight times as wide as the waterline.
- The stern is a flat plate that begins just above the water. The sides stay wide to the end.
- Containers stand in three groups across, with a wider gap between the groups. Between the bays stand steel frames.
- Tops of the stacks are uneven. Colours come in groups, roofs are paler than sides.
- The deckhouse is a thin slab. Only the bridge reaches over the full width.
- A red-brown band at the waterline, streaks of rust below openings, dented plates in grazing light.
- White water hugs both sides. Behind the ship lies a long smooth lane.

What models usually get wrong
- Hull like a box with a wedge as bow.
- Containers with smooth sides, all the same height, in rainbow colours.
- Loading cranes on deck. Ships of this size usually have none.
- Wake as two white lines at any angle. The wedge is 19.5° on each side of the track at this speed, made of short crests, and faint [rabaud-moisy-2013]. White is only near the hull and behind the stern.
- Waves too large. At 8 m/s of wind the sea is 1.4 m high, the top containers stand about 30 m above the water.

Photographs
- [Container Ship](https://www.flickr.com/photos/21442511@N08/2875308472), jdnx, CC BY 2.0. Copy: `images/shape-ship-from-above.jpg`. The best picture of all: cargo, bridge, roof with antennas, foam.
- [Container Ship](https://www.flickr.com/photos/21442511@N08/2875308394), jdnx, CC BY 2.0. Copy: `images/shape-ship-bow-wave.jpg`.
- [Port of Felixstowe MSC container ship aerial image](https://www.flickr.com/photos/29372296@N00/8658120615), John D Fielding, CC BY 2.0. Copy: `images/shape-ship-aerial-wake.jpg`. Lashing bridges at the stern, wake from the air.
- [Container Ship](https://www.flickr.com/photos/40322276@N04/5369581593), NOAA's National Ocean Service, CC BY 2.0. Copy: `images/shape-ship-at-sea.jpg`. Colour of the open sea.
- [Container Ship MSC Texas](https://www.flickr.com/photos/21442511@N08/4423023837), jdnx, CC BY 2.0. Copy: `images/shape-ship-side-lashing-bridges.jpg`.
- [MV Hanjin Xiamen](https://www.flickr.com/photos/9197427@N06/9548390227), pmarkham, CC BY-SA 2.0. Pure side view.
- [Ship wake in the Bay of Bengal, STS054-72-056](https://images.nasa.gov/details/sts054-72-056), NASA, NASA media. Wake in the glitter of the sun, from orbit.
- [Ship wakes off Florida, STS077-744-046](https://images.nasa.gov/details/sts077-744-046), NASA, NASA media.

## Satellites

`shapes.json` → `satelliteDetails`.

What makes it look real
- Contrast of two surfaces: flat mirror or white tiles in a strict grid, and creased foil beside it.
- Foil is made of sewn bags with tape, buttons and cut-outs. Creases are sharp, with flat facets.
- Most large communication satellites are black or silver, not gold.
- Solar cells are nearly black. Orange strips and points break the grid.
- Struts, hinges, cable clamps and hold-down points at every moving part.

What models usually get wrong
- Gold foil as a smooth bump texture over everything.
- Bright blue solar panels with white lines.
- Dishes without thickness, ribs or a way to fold.
- Stars in the background and fill light from all sides.

Photographs
- [GOES-S Move to Workstand; Transition into Highbay](https://images.nasa.gov/details/KSC-20171206-PH_LCH01_0033), NASA/Leif Heimbold, NASA media, no copyright in the United States. Copy: `images/shape-satellite-radiator-foil.jpg`. Tiles, foil, struts, edge of the solar panel in one picture.
- [KSC-2013-1053 (TDRS-K)](https://images.nasa.gov/details/KSC-2013-1053), NASA/Jim Grossmann, NASA media, no copyright in the United States. Copy: `images/shape-satellite-folded-solar-panel.jpg`. Strings of cells, folded reflectors, dark struts.
- [GOES-R stands vertically](https://images.nasa.gov/details/KSC-20160823-PH_SWW01_0079), NASA/Bill White, NASA media. People as scale.
- [GOES-S, base and foil bag](https://images.nasa.gov/details/KSC-20171206-PH_LCH01_0074), NASA/Leif Heimbold, NASA media.
- [Intelsat VI above the ocean, STS049-91-056](https://images.nasa.gov/details/s49-91-056), NASA, NASA media. Light in space, clouds below.
- Text: [Multilayer Insulation Material Guidelines](https://ntrs.nasa.gov/api/citations/19990047691/downloads/19990047691.pdf), NASA: layers, seams, tape, vents.

## Ground stations

`shapes.json` → `groundStationDetails`.

What makes it look real
- The reflector is made of petals with fine joints, its edge has many corners.
- The back is a frame of thin tubes. On the photographs it is about a tenth to a sixth of the diameter deep.
- Four struts (or three) hold the small mirror. Its round shadow lies on the dish.
- Platforms, ladders, cable loops, lamps, streaks of dirt.

What models usually get wrong
- Salad bowl: too deep, smooth, no back.
- Thin pole as mount. Dishes of 11 m stand on a wide frame or a thick drum.
- All dishes at random angles. Those for one geostationary region look in nearly the same direction.

Photographs
- [Teleport](https://www.flickr.com/photos/55907694@N04/5174843912), Per Olof Forsberg, CC BY 2.0. Copy: `images/shape-ground-dishes-front.jpg`.
- [batelco-side](https://www.flickr.com/photos/70594506@N00/340217930), octal, CC BY 2.0. Copy: `images/shape-ground-dish-side.jpg`.
- [Brewster, WA - Very Long Baseline Array](https://www.flickr.com/photos/25636851@N03/52130274933), ShebleyCL, CC BY 2.0. Copy: `images/shape-ground-dish-back.jpg`. A radio telescope, but the best view of a back frame.

## Mountain cabin

`shapes.json` → `cabinDetails`.

What makes it look real
- Log ends stand out beyond the corner. Logs of the two walls are offset by half a log [nps-brief-26].
- Thick and thin ends alternate. Grey on the weather side, brown under the eaves.
- Metal roof with seams, deep eaves with shadow, visible purlin ends.
- It stands on stones or posts, a little uneven, with a dark gap below.
- Traces of use: wood pile, step, stove pipe with collar, cable with clips.

What models usually get wrong
- Logs as perfect cylinders with one repeated texture, corners that run into each other.
- Roof without thickness, without overhang.
- House placed on the ground as on a table. Grass, snow and stones must touch the wall.
- Snow as white paint instead of a layer with an edge.

Photographs
- [Alpine hut](https://www.flickr.com/photos/91994044@N00/21670277955), quinet, CC BY 2.0. Copy: `images/shape-hut-log-metal-roof.jpg`. Corner, roof sheet, overhang.
- [Alpine hut](https://www.flickr.com/photos/32365888@N05/7434182174), Caza_No_7, CC BY 2.0. Copy: `images/shape-hut-shingle-roof.jpg`. Weathering, base, setting.
- [Notched Corner](https://www.flickr.com/photos/84496435@N00/137155532), Mulsanne, CC BY 2.0 (as listed by Openverse). Close view of a joint.
- Drawings: [Preservation Brief 26](https://www.nps.gov/orgs/1739/upload/preservation-brief-26-log-buildings.pdf), National Park Service, figure 10: five kinds of corner.

## Antarctic station

`shapes.json` → `stationDetails`.

What makes it look real
- The lower edge of the body is cut back at an angle: wind speeds up below and clears the snow.
- Row of legs with large boxes at the top. The free space below is high and dark grey, lit from the snow.
- Flat metal panels with fine joints, small windows with light frames, set in rows.
- Railings, masts, pipes and stairs are thin against the mass.
- Vehicle tracks, flags, drums and people give the scale. Air is clear, shadows are blue.

What models usually get wrong
- Clean, soft, hilly snow. Real ground is flat, with hard ridges in one direction.
- Bright white snow without tone. Keep it below the maximum.
- Legs without feet, or a body that stands on the snow. Drifts on the wrong side.
- Station too small for its windows and doors.

Photographs
- [Antarctica: South Pole Station](https://www.flickr.com/photos/80547277@N00/5673636950), eliduke, CC BY-SA 2.0. Copy: `images/shape-station-front.jpg`. Body, bevel, legs, mast, tracks.
- [Antarctica: South Pole Station](https://www.flickr.com/photos/80547277@N00/5673082217), eliduke, CC BY-SA 2.0. Copy: `images/shape-station-underside.jpg`. Underside, boxes, legs, flags.
- [Sastrugi](https://www.flickr.com/photos/57202181@N05/5909493197), Alan R. Light, CC BY 2.0. Copy: `images/shape-snow-sastrugi.jpg`.
- [Letzter Blick auf Neumayer](https://www.flickr.com/photos/48213136@N06/45951079794), DLR, CC BY 2.0. Station on a platform, work vehicle as scale.
- [Halley VI poised for a busy construction season](https://www.flickr.com/photos/91198056@N00/4589520497), Podknox, CC BY 2.0. One module on skis at night.
- [BARREL mission, crane at Halley](https://images.nasa.gov/details/GSFC_20171208_Archive_e001473), NASA, NASA media; the text says that a scientist supplied the pictures, therefore no copy. Modules, legs, bridge, railing.
- [Amundsen-Scott South Pole Station](https://www.flickr.com/photos/50979393@N00/39788188895), Christopher Michel, all rights reserved on 16 December 2026. Only look, no copy.

## Sky, clouds and sea

`shapes.json` → `skyDetails`, `cloudDetails`, `seaDetails`.

What makes it look real at 10.7 km
- Overhead dark blue: only 24 % of the air is above [us-standard-atmosphere-1976].
- The horizon lies 3.3° below eye level. No sharp line: a pale band of 2 to 4°.
- Small clouds in groups and streets with clear lanes, flat bases at one height, many small and few large.
- Distant clouds lie closer together, turn blue, then pale.
- The sea has no waves at this distance, only texture, shine and slow changes.

What makes it look real at the ship
- Sharp horizon at 23 km, seen from the bridge.
- Waves from two directions: wind sea of 56 m length and a long swell of 200 m and more.
- White caps are few (about half a percent of the surface is our choice) and short-lived. No long streaks: these begin at 10 to 12.5 m/s of wind [ross-cardone-1972].

What models usually get wrong
- Clouds as equal cotton balls at equal distances, or one size of noise.
- Clouds too high: cumulus next to the aircraft. Their tops are 8 km below.
- Horizon at eye level, strongly curved.
- Sky of the ground used at cruise: too light, too green.
- Waves that are visible from 10 km, or waves as parallel lines.
- Sea in one blue. It is dark below the viewer and takes the colour of the sky far away.

Photographs
- [Over the Pacific](https://www.flickr.com/photos/21063397@N00/986293551), Swami Stream, CC BY 2.0. Copy: `images/shape-sky-pacific-cruise.jpg`. Closest to our scene.
- [Clouds over Indian Ocean](https://www.flickr.com/photos/21063397@N00/1948449158), Swami Stream, CC BY 2.0. Copy: `images/shape-sky-cumulus-cruise.jpg`.
- [Sky](https://www.flickr.com/photos/21063397@N00/1680185319), Swami Stream, CC BY 2.0. Copy: `images/shape-sky-horizon-cruise.jpg`.
- [Sunset Over a Cloud Ocean](https://www.flickr.com/photos/84108876@N00/3109250815), Jason Pratt, CC BY 2.0. Closed layer from above.
- [Closed Large Cell Clouds in the South Pacific](https://images.nasa.gov/details/PIA03710), NASA/GSFC/LaRC/JPL, MISR Team, NASA media. Cells from orbit.
- [Cumulus, International Cloud Atlas](https://cloudatlas.wmo.int/en/cumulus-cu.html), WMO, protected. Only look.

## Pictures in `images/`

25 files, at most 1600 px wide, reduced and saved again as JPEG, otherwise unchanged. They are working material and are not part of the site. Pictures under CC BY-SA keep that licence. Licences of the Flickr pictures were read on Flickr itself on 16 December 2026.

| File | Title | Author | Licence | Page |
| --- | --- | --- | --- | --- |
| `shape-aircraft-rear-in-flight.jpg` | 787 First Flight | Dave Sizer | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/21683557@N00/4188984305) |
| `shape-aircraft-rear-quarter.jpg` | Singapore Airlines Airbus A350-900 | Bernard Spragg | [Public Domain Dedication (CC0)](https://creativecommons.org/publicdomain/zero/1.0/) | [page](https://www.flickr.com/photos/88123769@N02/48458412466) |
| `shape-aircraft-fan-front.jpg` | Trent XWB | Joao Carlos Medau | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/26657772@N02/14677062078) |
| `shape-aircraft-nacelle-side.jpg` | Trent XWB | Pink Dispatcher | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | [page](https://www.flickr.com/photos/98529529@N00/14272089101) |
| `shape-aircraft-wing-in-flight.jpg` | 032 of 365 - [Explored] | IncrediblyNuming | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/37161567@N04/6801761241) |
| `shape-cabin-ceiling-bins.jpg` | United Boeing 787 Cabin Lighting | formulanone | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | [page](https://www.flickr.com/photos/30552029@N00/49810683358) |
| `shape-cabin-from-behind.jpg` | Boeing 787 Cabin ... | Bernard DUPONT | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | [page](https://www.flickr.com/photos/65695019@N07/54042665771) |
| `shape-ship-at-sea.jpg` | Container Ship | NOAA's National Ocean Service | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/40322276@N04/5369581593) |
| `shape-ship-from-above.jpg` | Container Ship | jdnx | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/21442511@N08/2875308472) |
| `shape-ship-bow-wave.jpg` | Container Ship | jdnx | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/21442511@N08/2875308394) |
| `shape-ship-aerial-wake.jpg` | Port of Felixstowe MSC container ship aerial image | John D Fielding | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/29372296@N00/8658120615) |
| `shape-ship-side-lashing-bridges.jpg` | Container Ship MSC Texas | jdnx | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/21442511@N08/4423023837) |
| `shape-satellite-radiator-foil.jpg` | GOES-S Move to Workstand; Transition into Highbay | NASA/Leif Heimbold | [NASA media, no copyright in the United States](https://www.nasa.gov/nasa-brand-center/images-and-media/) | [page](https://images.nasa.gov/details/KSC-20171206-PH_LCH01_0033) |
| `shape-satellite-folded-solar-panel.jpg` | KSC-2013-1053 (TDRS-K) | NASA/Jim Grossmann | [NASA media, no copyright in the United States](https://www.nasa.gov/nasa-brand-center/images-and-media/) | [page](https://images.nasa.gov/details/KSC-2013-1053) |
| `shape-ground-dishes-front.jpg` | Teleport | Per Olof Forsberg | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/55907694@N04/5174843912) |
| `shape-ground-dish-side.jpg` | batelco-side | octal | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/70594506@N00/340217930) |
| `shape-ground-dish-back.jpg` | Brewster, WA - Very Long Baseline Array | ShebleyCL | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/25636851@N03/52130274933) |
| `shape-station-front.jpg` | Antarctica: South Pole Station | eliduke | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | [page](https://www.flickr.com/photos/80547277@N00/5673636950) |
| `shape-station-underside.jpg` | Antarctica: South Pole Station | eliduke | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | [page](https://www.flickr.com/photos/80547277@N00/5673082217) |
| `shape-snow-sastrugi.jpg` | Sastrugi | Alan R. Light | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/57202181@N05/5909493197) |
| `shape-hut-shingle-roof.jpg` | Alpine hut | Caza_No_7 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/32365888@N05/7434182174) |
| `shape-hut-log-metal-roof.jpg` | Alpine hut | quinet | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/91994044@N00/21670277955) |
| `shape-sky-pacific-cruise.jpg` | Over the Pacific | Swami Stream | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/21063397@N00/986293551) |
| `shape-sky-cumulus-cruise.jpg` | Clouds over Indian Ocean | Swami Stream | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/21063397@N00/1948449158) |
| `shape-sky-horizon-cruise.jpg` | Sky | Swami Stream | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [page](https://www.flickr.com/photos/21063397@N00/1680185319) |

"As listed by Openverse" means: the licence was read in that index only, not on the page of the picture. Read the page before making a copy.

## Method

- Outlines of the aircraft: measured by us on the drawings of the planning manuals, then mixed and changed. Checks against printed sizes: fuselage height of the 787-9 5.97 m (printed 5.94), of the 777-9 6.21 m (6.20), of the A350 6.04 m (6.09).
- Cabin section: measured by us on the section of one manual, scaled to our body, simplified.
- Hull: read from the published surface model, scaled and changed. Our table gives 116,757 m³ below the waterline.
- Colours: read on photographs with unknown settings. Only the relations are useful.
- Waves, wake, horizon: calculated with the formulas of the sources.

## Uncertain points

- How far the wing bends in cruise. The research model of NASA rises only 2.2 m from body to tip; ours rises 6.2 m. No primary document for a real aircraft was found.
- Panels, bins, joints, foil creases, tiles, lashing bridges and railings without an id in `shapes.json` are estimates from photographs.
- The bow of our hull meets the water at x = 157 m. `ships.json` assumes the forward perpendicular near x = 164 m.
- Heights of single cloud layers are choices inside the levels of the WMO. No statistics for 38° N, 148° W were opened.
- The geometry of the test hull is offered for download without a stated licence. The file is not kept; our table is a changed hull.

## Not reachable

- Drawings of the aircraft in DWG form: no reader at hand. The PDF drawings were measured instead.
- Wikimedia Commons answered "too many requests" (429). It was not used any more.
- NOAA JetStream answered 403. The page of the British Antarctic Survey about its station answered without content. A paper on the trade wind inversion near Hawaii did not load. The ISO page of the container standard answered 403. None was tried again.
- Two pictures of a station that Openverse lists as public domain carry the mark of a press agency. Several pictures of the same station were uploaded by a third party under CC BY although they come from the architects. None of them is used.
