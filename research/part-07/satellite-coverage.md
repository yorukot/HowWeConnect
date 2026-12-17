# Coverage and capacity

Checked on 2026-12-16 and 17. Sources, named in [brackets]: `data/sources/space-mechanics.json`. Values: `data/raw/space/mechanics.json`. Library: `src/lib/space/{visibility,constellation,coverage,capacity}.ts`. Second calculation: `scripts/part-07/calculate_coverage.py`.

Everything here is geometry and a teaching model. It describes no network. "In view" means: a straight line from the place to the satellite, at least 25° above the horizon.

## Result

| Stage | Satellites | Orbits | Surface of the Earth in view | Within 58° N to 58° S | Two or more there | In view at Delhi |
|---|---:|---:|---:|---:|---:|---|
| `one` | 1 | 1 | 0.43% | 0.51% | 0 | 4 min 7 s at the best pass; 0.4% of the time |
| `plane` | 28 | 1 | 11.3% | 13.2% | 1% | 52 min without a gap, then hours without; 11% of the time |
| `seven` | 196 | 7 | 52.6% | 61.3% | 22% | 66% of the time |
| `band` | 616 | 22 | 86.6% | **100%, at every moment** | 98% | always, 2 to 5 at once, 2.7 on average |
| `double` | 1,232 | 44 | 86.8% | 100% | 100% | always, 4 to 8 at once, 5.4 on average |

- **The last stage for coverage closes the belt from 58° south to 58° north.** Farther north live people too: Oslo, Stockholm, Helsinki, Saint Petersburg, Anchorage and Reykjavik are outside it. So never "everywhere" and never "everyone".
- If a scene wants the whole globe: `POLAR`, 252 more satellites in 9 orbits over the poles at 490 km. It is not part of the stages.
- From 616 to 1,232 the area hardly changes, but twice as many satellites stand above each place. This is the step from coverage to capacity.

## How the counts follow

Chosen, after published systems: height 480 km and inclination 53° (licensed shell [fcc-26-36]; most satellites of that system now fly at 460 to 485 km), lowest elevation 25° [fcc-21-48], evenly spaced circular orbits. Everything else follows.

1. **The area of one satellite.** acos(R cos e / r) − e = 7.56° at the middle of the Earth, a circle of 841 km radius on the ground.
2. **28 in one orbit.** Neighbours must be closer than two radii, 15.1°, so 24 just touch. The strip along the orbit that always sees one has the half width acos(cos 7.56° / cos(180°/n)): 0.97° for 24, 3.58° for 27, 3.99° for 28. 28 is the first number with a strip at least half as wide as the area. This rule is ours.
3. **22 orbits.** With 28 in each, every even pattern with 1 to 21 orbits leaves a gap in the belt at some moment; all 231 phasings were tried. With 22, four of the 22 phasings leave none: 1, 17, 19 and 21. We use 21, the same as −1. It has the most to spare (0.37°, 41 km) and its satellites stay farthest apart (74.5 km at the nearest).
4. **The second group** has its orbits half way between and keeps 99 km away.

What must not be claimed: that 616 is the smallest possible number. A survey with other numbers per orbit found 594 (22 orbits of 27), 598 (23 of 26) and 609 (21 of 29). It was not complete. With the strip rule of step 2 the answer is 616.

### An error that was found and corrected

The first version had 21 orbits of 28, 588 satellites, and a "proof" that they close the belt. The proof was wrong: it assumed that the pattern looks the same from orbit to orbit at one moment. It does so only together with a shift in time, so just a seventh of the cases had been looked at. A test that did not share the assumption showed it. 588 satellites leave small gaps now and then. The proofs now cover all longitudes and all times.

### How "no gap at any moment" is proven

A grid can miss a small gap. The belt, all longitudes and one full repeat in time are divided into pieces. A piece is done if it lies as a whole in the area of one satellite, with everything that satellites can move in its span of time. Otherwise it is divided again, until all are done or a gap is found. The Python script and the unit test do this separately and agree. The same method does find gaps beyond the belt (at 60°), and with one satellite missing.

## The place: Delhi, 28.6° N, 77.2° E

Only a position. Nothing here says that a satellite service is offered, allowed or good there.

- Satellite 0 stands exactly above it at second 0, on its way north. In view from −123 s to +123 s.
- With one orbit: connected from −1,569 s to +1,575 s. Handovers about every 210 s, the nearest at −105 s and +105 s. Then the Earth carries the place out of the strip.
- The next orbit in the list is always the one to the east, because the Earth carries the place there.
- Rule of the model: the highest satellite serves. It depends only on the moment, so time can run backwards. Real terminals get a new satellite by a schedule every 15 s [tanveer-2023].

### The city in the picture

The steps about capacity show the land around this place, so that one sees that many people live there. `scripts/data/build_delhi.py` draws it from the settlements of GeoNames [geonames-cities500], the same file as for `people.md`:

1. All settlements up to 200 km to the east, west, north and south, 541 of them. Parts of a city that the list names beside it are left out, as in `people.md`.
2. Each needs as much land as its people take at 5,000 for every square kilometre, the density of `people.md`. It gets the cells of 2.5 km nearest to its point that are still free, the larger settlement first. Delhi and its neighbours grow together that way.
3. The tone fades from 90 km on and is gone at 198 km, so that the map does not end at a straight edge.

What is true: where the towns are, and which are large. What is calculated: how much land they cover, 8,960 km² in all. What is not known: their outlines, the rivers and parks within them, and the villages, which the list does not have. The numbers of people are of different years.

The 300 marks for users are invented. They stand on this land, densest in the middle, at least 2.75 km apart and up to 112 km away.

## Coverage and capacity are different things

| | Coverage | Capacity |
|---|---|---|
| Question | Is a satellite in view? | How much can be sent there at once? |
| Follows from | height, lowest elevation, orbits | spectrum, beams, reuse of frequencies, power, ground stations, how many share it |
| One more satellite | changes nothing where one is in view already | helps, but less each time |

- **Spectrum.** One system uses 8 channels of 240 MHz between 10.7 and 12.7 GHz towards homes [humphreys-2023]. More satellites do not make this band wider.
- **Reuse.** The same frequency can serve many places at once if they are far enough apart, and one place several times only from clearly different directions. Until 2026 US rules in effect allowed one satellite of a system per place and frequency; the new ones reckon with "from one to as many as eight" and a growth of capacity of 100% to 700% "in a given area in the United States" [fcc-26-26]. These figures come from operators. Elsewhere the older limits hold unless a country decides otherwise.
- **Beams.** A study assumes 96 Gbit/s per satellite in up to 16 beams of 6 Gbit/s, each about 163 km² [meinrath-2025]. It is an assumption; the operator publishes no such analysis.
- **Demand by region.** A simulation of 2021 finds 24.94 Mbit/s per user in the busiest hour with one user per 10 km², and 2.49 Mbit/s with ten times as many [ogutu-oughton-2021]. Satellites fly over oceans and cities alike, so a crowded place cannot use what is free elsewhere.

## The capacity model

1. One satellite gives the city 6 Gbit/s: one beam [meinrath-2025].
2. Eight directions can be used at once [fcc-26-26]. Each satellite takes one by chance, and two in the same count once. So C(n) = 48 · (1 − (7/8)ⁿ) Gbit/s: every further satellite adds an eighth less than the last, and 48 Gbit/s are never passed.
3. Everybody who is active wants 100 Mbit/s [fcc-24-27] and gets an equal part, never more than that: min(100, C / users).

| Active users | 1 satellite | 2 | 4 | 8 |
|---:|---:|---:|---:|---:|
| City in total | 6.0 Gbit/s | 11.3 | 19.9 | 31.5 |
| 60 | 100 Mbit/s each | 100 | 100 | 100 |
| 600 | 10 | 18.8 | 33.1 | 52.5 |
| 6,000 | 1 | 1.9 | 3.3 | 5.3 |

Eight times the satellites give 5.25 times the capacity. One mark on the ground stands for 20 active users. The numbers are chosen for teaching; the step from "8 beams allowed" to "8 places taken by chance" is ours. Real networks plan better than chance, and are held back by ground stations, weather, power and other customers, which are left out.

## Painting the area

| Way | For | Accuracy of an edge | Time |
|---|---|---|---|
| `CoverageMask` 256 × 128, `MASK_GLSL` | the globe, any number | 4 km as a rule, 8 km at most; corners up to 80 km | 3.4 ms for 616, 5.7 ms for 1,232 |
| the same, 512 × 256 | sharper corners | 1 km, 2 km; corners up to 40 km | 10 and 18 ms |
| `circlesGlsl(n)`, n up to 64 | close views | about 1 m | no work on the processor |
| `bandShare` | numbers, tests | exact along each circle of latitude | about 8 ms for 588 and 360 circles |

The map stores the distance to the edge instead of yes or no; that is why 256 points around the globe are enough. Times are from a machine under heavy load. Both shaders were compiled and run in WebGL 2 (software): they agree with the processor within 1.2 m and 0.3 m. `n` must come from the geometry: sine and cosine in the shader were off by up to 550 m.

## Check of the sentences of the specification

| Sentence | Verdict |
|---|---|
| 11.1 "A single satellite can only reach a small part of Earth." "And it doesn't stay there." | Keep. 0.43%; four minutes |
| 11.2 "One orbit still leaves gaps." | Keep. 87% of the belt |
| 11.3 "Together, they form a constellation." | Keep |
| 11.4 "So why keep launching more satellites?" | Keep |
| 11.4 "Reaching everyone is only half the problem." | Careful: the model does not reach everyone. "Being in reach is only half the problem." would be true |
| 11.4 "Serving everyone is another." | Keep |

For the panel: "Every place between 58° north and 58° south always has a satellite at least 25° above the horizon. This is geometry. Whether there is a service, a licence, a free view of the sky and enough capacity are other questions."

## What must not be said

- "616 satellites are needed for global coverage", or any count as a property of real systems.
- "Covered", "connected" or "served" for mere line of sight, without saying so. "Connected" in the scene belongs to the model.
- "Everywhere", "everyone", "every inhabited latitude".
- "Twice the satellites, twice the capacity."
- That a city or Delhi has 6 Gbit/s, or that 1 Mbit/s is what a customer gets.
- That the new US rule holds worldwide, or that eight times the capacity has been reached.

## Weak points and open questions

- Capacity of a real satellite and of a real place: only assumptions of others were found.
- The model puts the satellites of a belt evenly. Real systems have several shells, uneven gaps and spare satellites.
- 25° is a value from filings. Houses, trees and mountains stand higher in many places, and antennas avoid the direction of the geostationary ring, which is left out here and opens gaps near the equator.
- Inter-satellite links, ground stations in reach and weather are not part of "in view".

## Rejected

- A study for an association of fibre companies on the capacity of satellites: not opened, because its address moved to another site and the party has an interest. The university study says as much.
- The first search results on "2 satellites" per cell from mailing lists: no source.
