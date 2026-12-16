# The satellites above us: catalogue, classes, positions

Retrieved 2026-12-16. Source records: `data/sources/space-catalog.json`. Counts: `data/processed/space/counts.json`.
Fit and errors: `data/processed/space/orbits.json`.

## Format and types (for the renderer)

Two files, both made by `scripts/part-07/`. They list the satellites in the same order. A satellite is known by its
place in that order (`index`) everywhere.

| File | Content | Raw | Brotli |
|---|---|---|---|
| `static/data/space/satellites.bin` | orbits, purposes, networks; all that the guided tour needs | 425 kB | 254 kB |
| `static/data/space/details.bin` | names, numbers, operators, launches, published elements; load on demand | 1,121 kB | about 460 kB |

```ts
// src/lib/space/catalog.ts
loadSky(url, signal?): Promise<Sky>              // url: asset of $app/paths with SKY_FILE
loadDetails(url, sky, signal?): Promise<Details> // refuses details of another snapshot
interface Sky { snapshot; epoch /* ms, t = 0 */; retrieved; count; window /* s */; fit; elements: Float32Array;
                groups: Uint16Array; network: Int8Array /* NETWORKS or −1 */; main: Int8Array /* PURPOSES, −1 other, −2 not known */ }
countOf(sky, 'starlink'): number                 // any of BITS, same order as GROUPS in state.ts
interface Details { facts(i); orbit(i); at(i, t); track(i, from, to, n?); ring(i, t, n?); search(text, limit?) }

// src/lib/space/interpolate.ts: all satellites, short form
STRIDE = 12                                      // three vec4 for each satellite
SATELLITE_GLSL                                   // vec3 satellite(vec4 a, vec4 b, vec4 c, float t): metres, world axes
placeAt(elements, i, t, out); placeAll(elements, t, out)

// src/lib/space/sgp4.ts: one satellite, exact
prepare(elements): Orbit; propagate(orbit, ms): State | null; momentOf; groundTrack; orbitRing; groundBelow; intoWorld; siderealTime
```

- `t` is seconds after `sky.epoch`, **2026-12-16 16:00 UTC**. It may be negative.
- The twelve numbers: axis (m), eccentricity, inclination, node from 0° E; perigee, anomaly, turning of perigee, mean
  motion; turning of node with the turning of the Earth, growth of motion, group bits, index. Radians and seconds.
- Positions are in the world of the engine: metres from the middle of the Earth, y north, x to 0° E, z to 90° W.
- The chosen satellite: `details.at` (SGP4) and its point (short form) lie up to some hundred metres apart, rarely some
  kilometres. Hide the point when the model is there.
- `details.at` and `track` give latitudes as on a map (WGS 84). The engine's Earth is a sphere. A point straight below
  the satellite towards the middle of the Earth lies up to 21 km from the place on the map.

File: `HWCS`, length of the header (32 bits, low byte first), header (JSON), columns. A column of numbers holds whole
numbers of 1 to 6 bytes, first the highest byte of all satellites, then the next. Value = offset + scale × number.

## Result

- **16,963 active satellites** with public orbital elements on 2026-12-16 (CelesTrak). **16,962 are drawn.** Left out is
  STARLINK-30193: by its own elements it had come down before the moment that is shown.
- **11,149 of the 16,963 belong to Starlink: 65.7 percent.** In the drawn set: 11,148 of 16,962, also 65.7 percent.
- The statement "about two of three working satellites" holds in both catalogues and for every reasonable population
  of working satellites (63 to 69 percent).
- All satellites can be drawn with one draw call and no work per frame on the main thread. Over 12 hours around the
  epoch the drawn places are 0.19 km from SGP4 in the middle case and 5.4 km at most.

## Share of the largest network, by definition

| Population | Starlink | All | Share |
|---|---:|---:|---:|
| **Active, with public elements (CelesTrak): used on the site** | 11,149 | 16,963 | **65.7 %** |
| The same, only status "operational" | 10,875 | 16,538 | 65.8 % |
| Active, with secret ones and those beyond the Earth (CelesTrak) | 11,149 | 17,691 | 63.0 % |
| Operating payloads, secret and distant ones included (GCAT, second source) | 11,139 | 17,455 | 63.8 % |
| Active, lower than 2,000 km | 11,149 | 16,169 | 69.0 % |
| Payloads around the Earth, working or not | 11,150 | 20,582 | 54.2 % |
| All catalogued objects, with rocket stages and debris | 11,150 | 35,428 | 31.5 % |

ESA gives "about 15,700" functioning satellites (2026-11-17). That is a tenth less than both catalogues. The page does not
say how it decides. Do not divide our Starlink count by ESA's total: dates and definitions differ.

"Active" is not "in service". GCAT puts 9,284 Starlink satellites at their working height and 1,869 on the way up, on the
way down or elsewhere (2026-12-14).

## What "active" means

CelesTrak: "Active is any satellite with an operational status of +, P, B, S, or X. Active status does not require power
or communications (e.g., geodetic satellites)". The codes are operational, partly operational, standby, spare, extended
mission. CelesTrak does not say on the pages we read how it decides.
In the list: 16,538 +, 394 P, 22 B, 8 X, 1 S.

- 16,961 are payloads and 2 are rocket stages with a working payload attached.
- Debris, dead satellites and empty rocket stages are not in the list.
- 728 active ones are missing from it: 670 whose elements are kept secret, 34 that are not around the Earth, 24 others.
- Docked spacecraft have an entry each. The ISS has 12, the Chinese station 5, Intelsat 10-02 with its
  service craft 2. So 16 points lie exactly on others.
- **Second source.** GCAT was made by one astronomer. 16,560 satellites are in both lists, 403 only in CelesTrak's, 895
  only in GCAT (most of them secret US satellites). Both build on the US catalogue, so they are independent in judgement,
  not in measurement. GCAT's author writes: "I only infrequently update the active/not-active status of satellites and in
  any case the status is often a guess".

## Purposes

Source: the category of each payload in GCAT. 119 satellites have two purposes, so the groups overlap. "Main" is the first
one, with broadband before communications; this column adds up to 16,963.

| Purpose | GCAT categories | Any | Main |
|---|---|---:|---:|
| Navigation | NAV | 276 | 276 |
| Weather | MET, MET-RO | 233 | 163 |
| Earth observation | IMG, IMG-R, EOSCI | 1,144 | 1,137 |
| Science | AST, SCI, GEOD, BIO, MGRAV, PLAN | 170 | 160 |
| Communications | COM | 14,274 | 1,340 |
| Broadband | the networks below, part of communications | 12,891 | 12,891 |
| Other: technology tests, signals intelligence, early warning, space stations | | | 976 |
| Not known | no entry in GCAT | | 20 |

Check against CelesTrak's groups: of 155 in "GNSS", 142 are NAV in GCAT and 13 are communications satellites that
carry a navigation payload. Of 75 in "Weather", 66 are MET, 7 EOSCI, 2 IMG. "Earth Resources" (166) and "Science" (44) are
selections, not totals.

"Navigation" holds more than GPS and its sisters: 121 of the 276 are lower than 2,000 km, for example Geesat-1
and CentiSpace. "Earth
observation" includes military imaging satellites.

## Networks for Internet access

A satellite belongs to a network when its name in CelesTrak **and** its program in GCAT say so.

| Network | Satellites | Height, middle (5 to 95 percent) | Inclinations | Check |
|---|---:|---|---|---|
| Starlink | 11,149 | 466 km (352–483) | 53°, 43°, 97°, 70° | name and program agree for all; 636 are marked DTC (direct to cell) |
| OneWeb | 683 | 1,198 km (698–1,222) | 88° | CelesTrak group: the same 683 |
| Amazon Leo (Kuiper) | 427 | 630 km (452–630) | 52° | CelesTrak group: the same 427 |
| Qianfan | 274 | 1,068 km (862–1,072) | 89° | group has 275: one is another company's test satellite in GCAT |
| Guowang (Hulianwang Digui) | 258 | 1,149 km (1,028–1,168) | 50°, 86° | group has 257: HULIANWANG DIGUI-242 (launched 2026-11-20) is missing from it |
| O3b and O3b mPOWER | 33 | 8,066 km (5,631–8,066) | 0° | three, launched 2026-09-13, are on long ellipses below that height |
| Rassvet | 52 | 508 km (316–785) | 82° | six, launched 2023 and 2024, carry no name in CelesTrak; GCAT decides |
| Geostationary, a selection | 15 | 35,787 km | 0° | by number: KA-SAT, ViaSat-1, -2, -3 (three), EchoStar 17, Inmarsat 5 (four), Sky Muster (two), Konnect (two) |

Heights are above the equator's radius, from the mean motion. The selection of geostationary satellites is not complete:
EchoStar 19 and Jupiter 3 are missing, because we found no page that says what they are for. Starshield is not public.
GCAT's list of constellations has 292 in orbit for Guowang; it also counts test satellites that our rule leaves out. Yinhe (8) stays under communications.

## Positions in the browser: what we measured

| Way | Work | Verdict |
|---|---|---|
| SGP4 for all in a worker | 36 ms for one time, 132 ms to prepare | possible, but at 100 times life speed every frame needs a new time, and 200 kB go to the graphics card each time |
| Samples and interpolation | positions and speeds every 5 minutes for 12 hours: about 30 MB (calculated) | too large to send |
| **Short form in the vertex shader** | nothing per frame; one buffer of 814 kB | chosen |

Measured in Node on one core of a busy machine. Reading `satellites.bin` takes 17 ms, once.

**The short form** is an ellipse whose plane and perigee turn at the rate that the flattening of the Earth (J2) causes, with
SGP4's ripples of the same cause, and one number for drag. Its seven numbers are fitted to SGP4 over 6 hours before and
after the epoch. Distance from SGP4, for the packed numbers, at times that the fit had not seen:

| Satellites | Middle case | 99 of 100 below | Largest |
|---|---:|---:|---:|
| period below 225 min (16,177) | 0.18 km | 0.39 km | 4.9 km |
| 225 min and more (785) | 0.58 km | 1.8 km | 5.4 km |
| all, 12 h from the epoch | 0.32 km | 3.9 km | 115 km |
| all, 24 h from the epoch | 1.1 km | 14 km | 1,288 km |

So keep `t` within ±21,600 s, or ±43,200 s for the picture only. Satellites that come down and very long ellipses have the
largest errors.

**The shader itself** was run in Chrome with a software graphics card and read back: at most 63 m from the same formula in
double precision, and within 5.6 km of SGP4 for all satellites at five times. Sine and cosine are written out in the shader,
because the standard sets no limit for the error of the built-in ones. Counted by hand, the shader
costs about 400 operations for each satellite, 7 million for a frame. **It was not timed on a real graphics card, laptop or phone.**

**SGP4 in TypeScript** (`sgp4.ts`) gives all 222 tested positions of the 33 published cases within 4 mm, and refuses the
orbits that the reference refuses. The turn to the Earth agrees with the published example within 20 m. Left out: the motion
of the pole (about 10 m) and the difference between UTC and UT1.

**How true SGP4 is.** "In general, TLE data is accurate to about a kilometer or so at epoch and it quickly degrades" (Vallado
et al. 2006). Our elements were 13.5 hours old at t = 0 in the middle case, 27 hours at the 95th percentile, 27 days at
most; 50 were older than 3 days. Satellites that use their engine are not predicted. The error of the orbit data is
therefore larger than the error of our drawing.

## Formats

The US catalogue ran out of five-digit numbers on 2026-07-11. New objects have numbers from 100000, and "GP data will not be
available for them using the TLE format" (CelesTrak). 1,202 of our satellites have such a number. We use the fields of the
Orbit Mean-Elements Message (CCSDS 502.0-B-3) as CSV, as CelesTrak asks of its users.

## Licences: what may lie where

| Data | Terms | Repository | Site |
|---|---|---|---|
| Orbital elements, names, designators, launch dates | US Space Command: "express blanket approval for transfer/redistribution of basic SSA data [...] conditioned on appropriate citation" (TLE, OMM, SATCAT, decay data) | yes | yes, with credit |
| GCAT | CC BY 4.0 | yes | yes, with credit |
| CelesTrak's own additions: status codes, groups | no terms stated | no; only our counts | only counts |
| Positions, fitted orbits | ours, from the above | yes | yes |

Credits to show:

- Orbital data: CelesTrak (celestrak.org), from data of the US Space Force (Space-Track.org), 2026-12-16.
- Classes, programs, operators: data from GCAT (J. McDowell, planet4589.org/space/gcat), CC BY 4.0, changed.

`sgp4.ts` is a port of MIT-licensed code. The licence text must go into `static/licenses.txt`; it is at
`.venv/lib/python3.11/site-packages/sgp4-2.27.dist-info/licenses/LICENSE`.

## What must not be said

- "Live", "now", "real time". Say: calculated for 16 December 2026 from CelesTrak's list of that day.
- "Starlink operates 11,149 satellites in service". Say: "belong to", "active in the catalogue".
- "All satellites". About 4 percent of the active ones have no public orbit.
- That the purposes split the population without overlap.
- That every point is at a separate place, or drawn to scale.

## Refreshing

```
python3 -I scripts/part-07/fetch_catalog.py --refresh     # at most once in two hours; stops at the first refusal
python3 -I scripts/part-07/classify_satellites.py         # stops when a network's names and numbers no longer fit
OMP_NUM_THREADS=4 .venv/bin/python -I scripts/part-07/prepare_orbits.py
pnpm exec vitest run tests/unit/space-catalog.test.ts
```

The third script needs `uv pip install -p .venv sgp4`. It sets t = 0 to the full hour after the download;
`--epoch 2026-12-16T20:00:00Z` chooses another moment. After a refresh, read the membership checks in `counts.json`: new
names or programs show up there. SATCAT and the groups lie in `.work/part-07/a/raw/`, outside the repository, so the classes
of this snapshot cannot be rebuilt from the repository alone. The finished classes are kept in `classes.json.xz`.

## Rejected

- **Space-Track**: needs an account. Only its public documentation was read.
- **UCS Satellite Database**: "as of 2025 is no longer actively updated" (GCAT).
- **UNOOSA register**: the address we tried answered 404. Not tried again and not used.
- **CelesTrak's supplemental data** (orbits from operators): more exact for Starlink, but a second kind of data with its own
  epochs. Not needed for the picture.

## Open questions

- CelesTrak states no terms for status codes and groups. A short question to its author would settle it.
- Operators in `details.bin` are GCAT's names ("SpaceX (Seattle)"). For the networks use the names of agent B.
- 35 satellites have no operator and 20 no category.

## Work notes

Each file was fetched once, with the client name `internet-research/1.0`. The six Wikipedia addresses, ESA and UNOOSA were
opened with the WebFetch tool, which sends its own client name and returns a summary: figures and quotations from these
pages were not compared with the raw text. No service refused. One web search was tried ("CelesTrak
redistribution of GP data permission terms Space-Track user agreement ...") and refused, because the shared budget was used up. Two addresses answered 404
(UNOOSA, Wikipedia on EchoStar XIX) and were not repeated. Pages read: CelesTrak (usage policy, GP formats, elements, SATCAT and
its format, status and boxscore, two papers, one column), GCAT (index, columns, constellation list), Space-Track
documentation, ESA statistics, five Wikipedia articles.
