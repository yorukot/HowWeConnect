# Homes far from any network, and the places beyond the reach of cables

Retrieved 16 December 2026. Values and dimension sheet: `data/raw/remote/homes.json`. Sources: `data/sources/remote-places.json` (ids in brackets). Scripts and outlines of the terrain: `.work/part-06/agent-c/`.

## Result

1. **Region: Northern Selkirk Mountains, British Columbia, Canada.** Section of 12 x 12 km, centre **51.610° N, 117.940° W** (51.556 to 51.664° N, 118.027 to 117.853° W).
2. **Cabin: 51.5978° N, 117.9525° W**, 2,073 m, on ground with a slope of about 2°. In the section 860 m west and 1,360 m south of the centre. The cabin is invented. The nearest building on the official map is 23 km away [bc-data-catalogue].
3. No internet service is reported within 26 km, no mobile service within 32 km, no fibre to the home within 58 km (calculated from [ised-national-broadband-data]).
4. Low satellites serve this latitude: an orbit inclined by 53° passes directly above.
5. A home terminal needs more than a free sky: a service that covers the place, permission, electricity and a subscription.

### The sentences

| Section | Proposed | Verdict |
| --- | --- | --- |
| 9.2 | No fiber. | Keep. It describes this place |
| 9.2 | No cell towers. | Keep |
| 9.2 | Just a clear view of the sky. | **Change: "But a clear view of the sky."** "Just" says that the sky is enough. If it stays, the panel has to name the other needs |

### What to model

Complete sheet: `model` in `homes.json`.

| Part | Size | Basis |
| --- | --- | --- |
| Flat terminal | 0.594 x 0.383 x 0.040 m, 2.9 kg, field of view 110° | published [starlink-standard-spec] |
| Cable, router, power supply | 15 m; 0.299 x 0.120 x 0.043 m; 0.173 x 0.093 x 0.036 m | published [starlink-standard-spec] |
| Mast | 3 m above the ridge or the snow, 5 cm thick, on the gable | our decision |
| Cabin | 8 x 6 m, dark wood, metal roof at 45°, ridge 6.6 m | our decision |
| Power | two solar panels, box with batteries | our decision |
| Trees | spruce and fir, narrow, in clumps | published [bc-srs6-essf]; height 4 to 12 m is ours |
| Glaciers | 28 % of the section, nearest 440 m from the cabin | calculated [bc-data-catalogue] |

Best view: from the south towards the north. Behind the cabin the ground falls into a valley at 1,200 m. Beyond it stands the highest mountain of the range, 3,519 m [wikipedia-mount-sir-sandford]. It lies inside the section, near its north-east corner.

## Evidence

### The place

| Question | Answer | Basis |
| --- | --- | --- |
| Heights in the section | 1,160 to 3,519 m | [terrain-tiles], [wikipedia-mount-sir-sandford] |
| Horizon at the terminal | mean 8.8°, highest 16.9° in the south-east; north 6°, east 8°, south 14°, west 12° | calculated |
| Vegetation at the cabin | Engelmann Spruce - Subalpine Fir, Very Wet Cold Parkland | [bc-data-catalogue] |
| Tree line | closed forest to about 1,800 m, open woodland to 2,030 m, clumps from 2,060 to 2,280 m, no trees above | zones from [bc-data-catalogue], heights from [terrain-tiles]; middle 80 % of each zone |
| Rock | 80 % coarse sediments, 11 % quartzite, 6 % metamorphic rock, 3 % marble and limestone | [bc-data-catalogue] |
| Snow in winter | about 1 to 4 m | [bc-srs6-essf] |
| Nearest highway | 31 km in a straight line | [bc-data-catalogue] |
| Nearest track | 2.0 km, rough, in the valley | [bc-data-catalogue] |

Season of the picture: early October, a clear day after the first light snow (our decision). On 10 October at 20:00 UTC the sun stands 31° high in the south. It is day at the ship and at the Antarctic station at the same moment.

### Isolated cabins are real here

A lodge in this range stands at 2,050 m "just below tree-line". It is reached by helicopter and has a wood stove, solar power, a generator and a satellite phone [sorcerer-lodge]. A wooden hut of an alpine club is reached by helicopter as well [acc-fairy-meadow]. Both stand outside our section. The story must not show, name or point to them.

### The sky

With satellites spread evenly in a 53° orbit at 480 km, the mountains hide 7 % of those that stand more than 10° high and none above 25° (calculated). The highest possible geostationary satellite stands 31.0° high in the south, above the mountains. A fixed dish would work here too.

### What the terminal needs

- **Electricity.** The maker states 75 to 100 W. That is 1.8 to 2.4 kWh if it runs all day. A smaller type uses 25 to 40 W [starlink-mini-spec].
- **Permission.** In Canada earth stations need an authorisation; a generic licence can cover many equal terminals [ised-satellite-licences].
- **Coverage and a subscription.** No service is named and no statement is made that one covers this place.

## Which places are beyond the reach of cables

For the last picture, without counting them and without a share of the surface:

1. The open ocean, with its ships.
2. The air above it.
3. Antarctica, in 2021 "the sole remaining continent without fiber optic communications connectivity" [antarctic-cable-workshop-2021].
4. Thinly settled mountains, forests and deserts. An estimated 312 million people, 4 % of the world population, live outside the reach of a 3G or better mobile signal (2025, [itu-coverage-2025]). This is not the number of people without internet, and it says nothing about fibre.
5. Some small islands. One with 221 people has internet by satellite [wikipedia-tristan].

"Beyond the reach of cables" is true for the places in the picture, not for every mountain, desert or island.

## What varies

Kind of terminal, place (roof, pole, ground), power supply, weather and snow, trees, price, rules of the country.

## Simplifications in the picture

- One satellite serves the cabin at a time, and the change to the next one is shown later.
- Elevations have points about 24 m apart [terrain-tiles], in Canada from [nrcan-cdem]. Rocks and small shapes are invented.
- Glacier outlines come from older maps.

## What must not be said

- That a free sky is enough, or that a home terminal works in every country.
- That the cabin is real. No name of a real cabin.
- That there is no road. A rough track runs in the valley.
- That no signal exists here. We only know that no service is reported; the data cover areas with dwellings.
- That satellites replace cables.

## Rejected

- The Alps: not checked in detail. They are much more densely settled, and the story needs a place without any reported service.
- Places farther north than about 60°: satellites in a 53° orbit stand lower there.
- Pointing to a real hut: the task forbids it.

## Open questions

- A hut of an alpine club stands near the highest mountain, a few kilometres outside the section to our knowledge. Its position was not verified.
- Size of the glaciers today.
- Power that a cabin needs in winter.

## Method

No web search was left for this topic; pages and official data services were opened directly. Coverage: distances from the cabin to the hexagons of the national data set. Map layers: public web service of British Columbia.

Not opened, and left alone: crtc.gc.ca (403), the page of the alpine club on the hut near the highest mountain (404).
