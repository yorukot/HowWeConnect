# Antarctica: a station on the ice and its connection

Retrieved 16 December 2026. Values and dimension sheet: `data/raw/remote/antarctica.json`. Sources: `data/sources/remote-places.json` (ids in brackets). Scripts: `.work/part-06/agent-c/geometry.py`, `reach480.py`.

## Result

1. **Place: 77.6° S, 155.0° W**, Edward VII Peninsula [wikipedia-edward-vii], Marie Byrd Land. Ice that rests on land, about 270 m above the sea, 32 km from the coast. No station stands there; ours is invented.
2. The first draft (78.5° S, 165° W) was on an ice shelf. The land mask of our globe counts ice shelves as sea, so the station would have stood in water.
3. No submarine cable reaches Antarctica [antarctic-cable-workshop-2021], [wikipedia-telecom-antarctica]. Stations use satellites, and they differ: high ones, low ones or both.
4. From this place a geostationary satellite stands at most 3.7° above the horizon. Satellites in a 53° orbit at 480 km are never above the horizon south of 74.6° S. The station needs low satellites in orbits that pass near the poles.
5. Stations on ice stand on legs, so that the wind carries the snow away below them and they can be raised.

### The sentences

| Section | Proposed | Verdict |
| --- | --- | --- |
| 9.4 | Even in Antarctica. | Keep. Not "everywhere in Antarctica", not "always" |
| 10 | Across oceans. | Keep |
| 10 | Above the clouds. | Keep |
| 10 | Beyond the reach of cables. | Keep, if the picture shows ground stations, fibre and submarine cables at the other end |

### What to model

Complete sheet: `model` in `antarctica.json`.

| Part | Size | Basis |
| --- | --- | --- |
| Modules | 20 x 10 m, five in a line from north to south, middle one with two storeys | size published [hba-halley-vi]; number ours |
| Free height below | 4 m | our decision; a real station has about 6 m [awi-neumayer-iii] |
| Legs | four per module, each on a ski of 6.0 x 1.2 m | our decision after [hba-halley-vi] |
| Colour | light grey panels, middle module muted red, no flag, no text | our decision |
| Radome on its own stand | 4.31 m high, 3.91 m wide | published [intellian-v240mt] |
| Flat terminals, two on a 6 m mast | 0.609 x 0.396 x 0.040 m | published [starlink-performance-spec] |
| Sun | 17.4° high, azimuth 33°, on 10 October at 20:00 UTC | calculated |

## Evidence

### Buildings

| Station | Form | Source |
| --- | --- | --- |
| Neumayer III, Ekström Ice Shelf, since 2009 | One building on a platform of 68 x 24 m, about 6 m above the snow, on 16 hydraulic legs. Raised every year by 80 to 100 cm | [awi-neumayer-iii], [wikipedia-neumayer] |
| Halley VI, Brunt Ice Shelf | Modules of 10 x 20 m on legs with skis, in a line across the wind. Blue, the middle one red. Can be towed | [hba-halley-vi] |
| SANAE IV, on rock | Three linked modules of 44 x 14 m on legs; dish in a separate structure | [wikipedia-sanae-iv] |
| Amundsen-Scott, South Pole | Elevated station, completed 2008, "to improve resistance to snow accumulation" | [nsf-south-pole] |

Many stations near the coast stand on rock and look different. Ours stands for those on ice.

### Connection by station

| Station | Connection | As of | Source |
| --- | --- | --- | --- |
| McMurdo (77.8° S), Palmer | Low satellites around the clock | August 2023 | [nsf-morale-2023]; still used near McMurdo in 2026 [stripes-antarctica-2026] |
| Amundsen-Scott, South Pole | High satellites for a few hours a day, about 750 ms there and back. Low ones not offered because of possible interference with science | October 2023; August 2023 | [brr-south-pole-2023], a personal account; [nsf-morale-2023] |
| Scott Base (77.8° S) | Low satellites since March 2023, beside "geo-stationary satellites in high orbits" | April 2023 | [antarctica-nz-2023] |
| Rothera (67.6° S) | Trial with low satellites since January 2024; ground station at Punta Arenas in Chile | April 2024 | [bas-rothera-2024] |
| Casey, Davis, Mawson | Geostationary through a dish of 7.3 m, since 1987 and 1988 | 2017 | [aad-satellite-history] |
| Syowa | Geostationary link | 2017 | [comnap-catalogue-2017] |
| Escudero, King George Island | Low satellites | 2026 | [polarin-escudero] |
| Neumayer III | "Internet, Satellite Link, VHF, HF"; system not named | 2026 | [polarin-neumayer] |

Before low satellites, one announcement put connections in Antarctica at "at most 1-5 Mbps" [bas-rothera-2024]. This is a claim of the parties.

### Which satellites can serve our station

| | Value (calculated) |
| --- | --- |
| Highest geostationary satellite | 3.7° (McMurdo 3.5°, Halley 5.8°, Neumayer 10.8°, South Pole 8.6° below the horizon) |
| Geostationary satellites end | at 81.3° S |
| 53° orbit at 480 km above the horizon | to 74.6° S; more than 25° high to 60.6° S |
| Station to a ground station in New Zealand | 4,030 km. One satellite at 560 km half way would stand only 5.7° high at both ends |
| Station to southern Chile | 4,168 km, 4.9° |

So one low satellite cannot usefully see our station and another continent at once. The picture passes the signal from satellite to satellite. Show it, do not explain it: that belongs to Part 07. Rothera is different, because Chile is only about 1,600 km away.

### Surroundings

- Prevailing wind at Neumayer III from the east, mean 32.4 km/h, greatest 133.6 km/h [comnap-catalogue-2017]. For our site we assume east.
- Mean temperature of the year -23.5 °C at Roosevelt Island, about 250 km away [rice-2018].
- Sastrugi: ridges that the wind cuts into the snow [nsidc-sastrugi].
- The surface is white. Ice looks blue where light goes a long way through it [usgs-blue-ice].
- In the south, 44 km away, low granite peaks stand a little out of the snow [wikipedia-rockefeller-mountains]. They are at most 0.2° high in the picture.
- From 1929 to 1958 stations stood on the ice shelf near this coast [wikipedia-little-america].

## What varies

Building, size, number of people by season (Neumayer III: as a rule nine over winter [awi-neumayer-press-2019]), satellite system, hours of service, rules for private use.

## Simplifications in the picture

- One invented station that joins features of several.
- A large radome and flat terminals together: both kinds exist, not necessarily at one station.
- Calm air and a clear sky. Bad weather is common.

## What must not be said

- That low satellites cover every place in Antarctica at every moment, or that all stations have the same connection.
- That a geostationary satellite stands high above a station near the pole. Also not that such satellites miss all of Antarctica.
- That Neumayer III or Halley VI uses a certain low-orbit service. No source found.
- That the station or its place is real.

## Rejected

- Places on an ice shelf, including 78.5° S, 165° W and Neumayer III: sea on our globe. Natural Earth has a separate layer of ice shelves that could be added to the mask.
- The longitude of Neumayer III: far from ship and cabin, on the other side of the globe in the last picture. Our station is 12,863 km from the ship and 14,591 km from the cabin.

## Open questions

- Prevailing wind at our site.
- Connection of Halley VI, Neumayer III, Syowa and the Australian stations in 2026.
- Whether a cable to McMurdo has been decided since the study of 2021.

## Method

Searches that ran: "Neumayer Station III Internetverbindung Satellit …", "Halley Research Station satellite internet link …", "Antarctic station low Earth orbit internet year-round …". Others were refused because the shared search budget was used up (elevated stations, low orbit by station, South Pole 2025). Pages were then opened directly.

Not opened, and left alone: bas.ac.uk (challenge page), usap.gov (500), satellitetoday.com and spaces.awi.de (403), future.usap.gov (does not resolve), the weather station archive of the University of Wisconsin (timeout).
