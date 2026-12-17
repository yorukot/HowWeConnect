# The people of the world as points

Checked on 2026-12-17. Sources, named in [brackets]: `data/sources/space-people.json`, `space-traffic.json`, `machines-connected.json`, `remote-places.json`. Values: `data/raw/space/people.json`, `data/raw/space/traffic.json`. Program: `scripts/data/build_people.py`. Result: `static/data/space/people.bin`, with numbers and checks in `data/processed/space/people.json`. Reader: `src/lib/space/people.ts`. Drawing: `src/lib/engine/actors/people.ts`.

## What a point says

- One point is one million people. 8,262 points: 6,304 online, 1,958 offline. ITU rounds these to 6.3 and 2 billion [itu-ff2026-internet-use, itu-aggregates-nov-2026-people].
- A point stands at a settlement of its country. **Whether it is online or offline says nothing about that place.** It is drawn by lot from the share of the country.
- The points are not spread evenly over land. They follow the settlements.
- The year is 2026, an estimate of the ITU made before the year was over.

## Method

1. **How many in a country.** Each economy has its population of 2025 [worldbank-population]. Then each region of the ITU [itu-regions] gets the population that follows from ITU's numbers for 2026, people online divided by their share. This changes the regions by −0.6 to +1.3 percent. These totals are the anchor. Nothing below changes them.
2. **The settlements.** The list `cities500` of GeoNames, file of 2026-12-16 [geonames-cities500]. Left out: sections of settlements (PPLX), and abandoned, historical and destroyed ones (PPLQ, PPLH, PPLW, PPLCH). 196,233 entries with a population remain.
3. **Nobody twice.** The list names some cities and their parts side by side, such as New York and Brooklyn or Istanbul and its districts. An entry counts as a part if it lies within the radius of a larger one in the same country and none of its district codes contradicts that. Newark lies in another state, so it stays. The radius is that of a disc with 5,000 people per square kilometre, our choice. 3,420 entries are parts. The city counts with its own number, or with the sum of its parts if that is larger.
4. **The people in the list** stand where the list has them. If a country lists more people than it has, all its settlements shrink by the same factor.
5. **The people not in the list**, half of the world, are dealt to the same settlements. Each square of one degree gets a part that grows with the square root of its listed people times its land. The settlements in the square share that evenly. A city counts with a million at most in this step. See below why.
6. **A point for every million.** A large settlement is spread over a disc of the same 5,000 people per square kilometre, on land only. All places are put in the order of Hilbert's curve, on which neighbours stay neighbours, one economy after the other. The curve is cut into stretches of one million people. The point stands at the place nearest to the spot with the shortest way for all of them.
7. **Online or offline.** Each economy starts with its latest published share [worldbank-internet-users]. Within a region the odds of all shares are multiplied by the same factor until the region adds up to ITU's number. No share can pass 0 or 100 percent, and their order stays. Economies without a value start with the mean of their region. Then the points of an economy that are offline are chosen at equal distances along the curve, from a random start.
8. The random start has a fixed seed. The same input gives the same file, bit for bit.

Land is that of Natural Earth, 1:10 million, in cells of 1.9 km [natural-earth-10m]. 23 settlements on small islands that it does not know, with 39,000 people together, are left out.

## Why not in proportion to the size of the settlements

In many countries the list names few people: 14 percent in Ethiopia, 24 in India, 32 in the Dem. Rep. of the Congo. If everyone else were dealt in proportion, Kinshasa would get about 50 million people and Mumbai about 60. So we compared ways to deal them. We took 18 countries where the list names most people, hid a part of it, dealt the hidden people, and measured how many landed in a wrong square of 2 degrees.

| Way to deal the people not listed | Only the largest settlements left | Some provinces list villages, others only towns |
|---|---:|---:|
| In proportion to size | 23.7 % | 11.7 % |
| The same for every settlement | 20.3 % | 15.4 % |
| The one we use | 19.0 % | 9.9 % |

We tried 25 ways and took the one that did best in both tests. The same countries served to choose and to judge, so the true error may be larger. The second test matters: 750 of the 3,050 settlements of China in the list lie in Chongqing. With the same number for each, Chongqing would get 13 percent of China.

## Countries where the list and the national total are far apart

Every economy with a population has at least one settlement in the list. The national total decides in all cases.

- **Less than a quarter of the people listed** (percent): Papua New Guinea 7, Burundi 9, Ethiopia 14, Niger 14, Malawi 14, South Sudan 14, Chad 17, Solomon Islands 17, Yemen 17, Uganda 19, Madagascar 20, Sri Lanka 20, Rwanda 20, Nepal 20, Grenada 20, Bangladesh 20, Afghanistan 21, Sudan 21, Eswatini 22, Laos 23, Eritrea 24, Sierra Leone 24, Equatorial Guinea 24, India 24, Mozambique 24, Vanuatu 25. Here most of the picture comes from step 5.
- **More people listed than the country has** (percent, above 110): Hong Kong 139, Romania 126, North Macedonia 123, Belgium 120, Finland 116, Kosovo 112, and small ones: Cayman Islands 613, Palau 216, Marshall Islands 199, Northern Mariana Islands 168, San Marino 147, Aruba 144, Saint Martin 137, Antigua and Barbuda 127, American Samoa 120, Curaçao 119, Macao 119, Nauru 114. Likely reasons: parts that step 3 did not find, and numbers for whole districts. All settlements shrink.
- **No national total at the World Bank:** Taiwan, Western Sahara and seven small territories. They count with the sum of their settlements. Taiwan so gets 24.5 million, which is a sum of the list and not an official number.
- 55 economies, most with less than half a million people, have no point: 8 million people together. They are counted with a neighbour.

The numbers of every economy are in `data/processed/space/people.json`.

## Regions

| Region of the ITU | Online, million | Offline, million | Points online / offline | Factor of the odds |
|---|---:|---:|---:|---:|
| Africa | 524.5 | 736 | 524 / 736 | 1.47 |
| Americas | 919.6 | 134 | 920 / 134 | 1.10 |
| Arab States | 371.4 | 129 | 371 / 129 | 1.85 |
| Asia-Pacific | 3,587.8 | 886 | 3,588 / 886 | 1.32 |
| CIS | 232.0 | 18 | 232 / 18 | 1.84 |
| Europe | 640.7 | 51 | 641 / 51 | 1.23 |
| Other economies | 27.6 | 4 | 28 / 4 | 1.10 |

Offline by region is our calculation from number and share. "Other economies" is what ITU's world has more than its six regions: 31.6 million people. That fits the economies its list does not name, above all Taiwan, Puerto Rico and Kosovo.

## How old the shares are

97 percent of the world's people live in economies whose latest value is for 2024 or 2025. The rest, with more than one million people each: Myanmar 2020, Sudan 2017, Yemen 2019, Dem. People's Rep. of Korea 2004 (0 percent), Syria 2018, South Sudan 2019, Turkmenistan 2016, Eritrea 2020, Kosovo 2018, Timor-Leste 2021. Taiwan has no value at the World Bank and starts with the mean of "Other economies". The year of every economy is in `data/raw/space/people.json`.

## Checks

In `tests/unit/space-people.test.ts` and `scripts/validation/validate.py`:

- ITU's totals for the world and all six regions, and the World Bank's share of the ten largest countries to 0.15 percentage points.
- Every economy has its number of points to within one (0.93 at most).
- Africa, the Americas, Oceania, and Europe with Asia, found by the place of the points alone, have their share of the world to 0.4 percentage points.
- No point in the sea. Six stand on islands that the coarser map of the globe does not show.
- Within 50 km of Istanbul, Kinshasa, Karachi, Lagos, Moscow and São Paulo there are about as many points as the city has millions.
- Many points at the Ganges, in the delta of the Nile and on Java. Hardly any in the Sahara, in Amazonia and in inner Australia.

## Limits

- **The countryside looks emptier than it is.** People outside of the listed settlements are placed at them.
- The populations in the list are of different years, and the list does not say which. Some are for a city, some for its whole district.
- Between the provinces of a country many people stand in the wrong one, above all where the list is short. The test above says 10 to 19 percent. So the picture is good for the world and for a country as a whole, not for a province.
- The shares of single countries after step 7 are ours, not published numbers. They must not be shown or quoted.
- The factor of the Arab States is large because the values for Sudan, Yemen and Syria are old, and the others of the region are raised with them.
- Within a country everybody has the same chance to be offline. In truth fewer people are online in the countryside: 82 percent in cities and 63 percent outside of them [itu-ff2026-internet-use]. The picture does not show this.
- Surveys rarely ask children under five, and ITU gives no error range.

## A finer picture later

A grid of population would replace steps 2 to 5. On 2026-12-17 none could be had by a program, and we did not go around any barrier: GHSL of the European Commission was closed for maintenance, the file server of WorldPop broke the connection, Kontur at the Humanitarian Data Exchange and HYDE 3.3 of Utrecht University answered with a check for robots, and NASA Earth Observations had been closed in September 2026. HYDE 3.3 is CC BY 4.0 and can be opened in a browser: <https://public.yoda.uu.nl/geo/UU01/AEZZIT.html>. The program reads no grids now. Its function `places` is where people per cell would come in.

## Never say

- "Each ring is a place without Internet." It is a million people who are offline somewhere in that country.
- "This point is a town." A point stands for a million people around it.
- Any percentage of a country from this file.
