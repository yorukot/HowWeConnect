# Ships: how a container ship is connected far from land

Retrieved 16 December 2026. Values and dimension sheet: `data/raw/remote/ships.json`. Sources: `data/sources/remote-places.json` (ids in brackets). Scripts: `.work/part-06/agent-c/`, `.work/part-06/geo.py`.

## Result

1. **The place can stay: 38.0° N, 148.0° W.** It is 2,035 km from the nearest coast (Haida Gwaii, 52.0° N 131.1° W; calculated, [natural-earth-10m]). No point of the north-east Pacific is farther from a coast in our one-degree grid.
2. A container ship on the way to Los Angeles is **plausible** there, on a route that keeps south because of the weather. The shortest line from East Asia runs farther north, near 45° N at this longitude.
3. The main antenna is a dish under a radome, high on the deckhouse. Motors cancel the movement of the ship. Flat antennas without moving parts exist as well.
4. Distress and safety radio is separate from broadband.
5. Crews: since 23 December 2024 the Maritime Labour Convention names social connectivity among the facilities for all seafarers. This is no promise of free or unlimited internet.

### The sentences

| Section | Proposed | Verdict |
| --- | --- | --- |
| 9 | But what if you're not on a plane? | Keep |
| 9 | What if you're in the middle of nowhere? | Keep. Figure of speech |
| 9.1 | Thousands of kilometers from the nearest coastline. | **Change: "Two thousand kilometers from the nearest coast."** It is 2,035 km. "Thousands" promises more, and the north-east Pacific has no such place |
| 9.1 | Still connected. | Keep. It is true for this ship. Never "ships are connected" |

### What to model

Complete sheet: `model` in `ships.json`.

| Part | Size | Basis |
| --- | --- | --- |
| Hull | 334 x 42.8 m, draught 13.0 m, main deck 11.6 m above the water | published for a class of 8,238 TEU [marinelink-hugo-2004] |
| Containers on deck | 17 rows; 15 bays of 40 ft in front of the deckhouse, 4 behind it | published [marinelink-hugo-2004] |
| Tiers | 5 in the first bays, up to 7 behind | calculated from the view over the bow [us-cfr-33-164-15]; 4 to 7 published |
| Eye height on the bridge | 42 m above the water | calculated. No source for a real ship |
| Mast top | 54 m above the water | our decision, below 57.91 m [wikipedia-panamax] |
| Radar bars | 2.55 m and 3.82 m wide, 24 turns a minute | published [furuno-far-2xx8] |
| Radome, two of them | 1.46 m high, 1.38 m wide | published [intellian-v100nx] |
| Post of the radome | 2.5 m high, 0.22 m thick, with three braces | published [sailor-900-manual] |
| Flat terminal | 0.575 x 0.511 x 0.041 m, tilted 8° | published [starlink-flat-hp-spec] |

## Evidence

### Is the route real?

| Evidence | What it says | At 148° W |
| --- | --- | --- |
| Ever Smart, Taipei to Los Angeles, 26 October to 8 November 2017 [maib-ever-smart-2020] | Planned on a great circle from the south of Japan, 6,056 nautical miles. On the second day the weather service "advised the master that a more southerly course should be steered", and the ship followed | no coordinates published |
| CMA CGM G. Washington, Xiamen to Los Angeles, January 2018 [maib-g-washington-2020] | "rhumb line track to 34°N 172°E and then a great circle track to Los Angeles", later "approximately 120nm further south" | 39.1° N, then about 37° N (calculated by us) |
| Sailing directions of the United States [nga-pub-120] | San Francisco to Yokohama, September to May: by 37° N 130° W and 35° N 140° W | south of our ship, westbound |
| Shortest lines, calculated | Kaohsiung and Yokohama to Long Beach | 45.3° N and 44.8° N |

Our ship at 38.0° N lies between the two tracks of the second case, about 130 km from the first. Both reports are about accidents. We use them only for the routes, and the story does not mention them.

### Antennas on board

- A manual for a stabilised dish asks for "as much 360° free line of sight to the satellite as possible". Masts, funnel and bridge can hide the satellite. Even a steel wire of 6 mm within 50 m can weaken the signal. The dish is put on a mast or a post on the deckhouse [sailor-900-manual].
- The same manual keeps the dish at least 15° above or below the beam of a radar, and forbids paint on the radome.
- Sizes differ much: radomes from 0.93 x 0.86 m [intellian-v60e] to 4.31 x 3.91 m [intellian-v240mt]. Pairs of steered dishes for low satellites exist [intellian-ow70m], and flat terminals [intellian-ow11fm], [starlink-flat-hp-spec].
- Two antennas on two sides of the mast are our choice. The reason is geometry: the mast hides a part of the sky from each.
- From the ship a geostationary satellite at 150° W stands 45.9° above the horizon (calculated).

### Safety

Rules of the United States that follow the international convention require radio by sea area: VHF, short wave, a satellite terminal, and a beacon at 406 MHz [us-cfr-47-80-gmdss], background in [wikipedia-gmdss]. A ship of more than 10,000 gross tons has two independent radars [us-cfr-33-164-37]. Broadband is none of this equipment.

### The crew

- Standard A3.1, paragraph 17: facilities "including social connectivity" for the benefit of all seafarers. The standard binds the states that ratified the convention [ilo-mlc-compendium-2026], [ilo-mlc-dates].
- Guideline B3.1.11, paragraph 8, does not bind: shipowners "should, so far as is reasonably practicable, provide seafarers on board their ships with internet access, with charges, if any, being reasonable in amount".
- A survey of the third quarter of 2026: "The industry has moved past asking whether a ship has Wi-Fi to evaluating speed, reliability, privacy, and affordability", and "Limited data caps force seafarers to ration conversations" [seafarers-happiness-q3-2026]. People choose to take part, so it is not a random sample.
- Crew of a real ship of 7,024 TEU: 19 persons [maib-ever-smart-2020].

## What varies

Number, kind and size of antennas; the satellite system; price and data limit for the crew; route by season and weather; place of the deckhouse (very large ships have two).

## Simplifications in the picture

- One invented ship with two radomes and one flat terminal. Real ships carry more small antennas.
- The ship moves straight at 9 m/s (17.5 knots). The real passage above started at 18.2 knots.
- The beam to the satellite is drawn as a line.

## What must not be said

- That the ship or its position is real, or that the shortest route from Asia passes here.
- That every ship or every crew has internet, or that it is free or without limit.
- That the broadband antenna is the safety equipment.
- The name of an operator, maker or satellite system in the tour.

## Rejected

- 2 x 2 m radomes on a ship of this size: possible, but the 1 m dish is a common size in the catalogues and fits the deckhouse better.
- "Most ships use low satellites now": no independent figure found.

## Open questions

- Height of the bridge and air draught of a ship of this size. Our 42 m follows from the rule on the view over the bow.
- Size of the small domes of safety terminals (0.17 x 0.15 m is our decision).
- Share of ships with broadband.

## Method

Searches that ran: "container ship general arrangement length beam … 8,000 TEU Panamax", "SAILOR 900 VSAT installation manual above deck unit mounting mast". Refused because the shared search budget was used up: radome data sheets, radar brochure, bridge height and air draught of 8,000 TEU ships, weather routes to Los Angeles, seafarer internet surveys. Pages were then opened directly.

Not opened, and left alone: iso.org, normlex.ilo.org, navcen.uscg.gov, hapag-lloyd.com (403); imo.org (500); the notices of the Panama Canal Authority (404).
