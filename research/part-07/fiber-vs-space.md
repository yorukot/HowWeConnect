# Fiber against space: can the longer way take less time?

Checked on 2026-12-16 and 17. Facts, choices and results: `data/raw/space/propagation.json`. Sources, named in [brackets]: `data/sources/space-propagation.json`, or the file that `sourcesElsewhere` names there. Model: `src/lib/space/route.ts`, `race.ts`. Second calculation without shared code: `scripts/part-07/calculate_propagation.py`.

## Result

**Yes. For light alone, between Taipei and Los Angeles, the way over low satellites is longer and takes less time.** All values are calculated, one way. Nothing is measured.

| | Length | Time | Range |
|---|---:|---:|---|
| Cable under the Pacific, 12,000 km as an example, and 82 km on land | 12,082 km | **59.0 ms** | 53.7 to 61.5 ms, because the real length is not published |
| Over satellites at 550 km, middle moment of one orbit | 12,579 km | **42.0 ms** | 40.9 to 46.6 ms (12,275 to 13,977 km) while the satellites move |
| Difference | 497 km longer | **17.1 ms sooner** | 7 to 21 ms |

- **The winner does not depend on our example.** A fiber along the shortest line over the Earth, which nobody can lay, would need 53.3 ms. The slowest moment through space needs 46.6 ms.
- **It does depend on the distance.** Below about 1,070 km no satellite at 550 km can win, however many there are. London to Paris: 1.7 to 2.5 ms in glass, 4.1 ms through space.
- **It is the race of light only.** What equipment adds is of the same size as the lead (see "What is left out").

## Speed of light in glass, and how Parts 05 and 07 agree

A signal moves with the *group* index: speed = 299,792.458 km/s (exact, [nist-speed-of-light]) / group index. The refractive index of 1.444 belongs to the phase and must not be used.

| Fiber, maker's data sheet | Group index at 1550 nm | Speed |
|---|---:|---:|
| TeraWave SCUBA 110, 125, 150, for long submarine cables [lightera-scuba-125] | **1.465** | **204,636 km/s** |
| AllWave Ocean [lightera-allwave-ocean], AllWave for land [lightera-allwave-zwp] | 1.468 | 204,218 km/s |
| TrueWave XL Ocean [lightera-truewave-xl-ocean], the highest found | 1.471 | 203,802 km/s |

We calculate with 1.465. It is the value of modern deep-sea fiber, the one Part 05 already has in its records, and the kindest to the cable. With 1.471 the cable would need 0.24 ms more. Which fiber lies in the Pacific Light cable is not published. All data sheets are from one maker: corning.com refused automated requests in Part 05 and was not asked again.

**The two parts say the same thing.** "About 200,000 km/s" is 204,636 rounded to one digit, as "about 300,000" is 299,792. The ITU plans with the same round figure: 5 microseconds for each kilometer [itu-g114-2003]. Part 05's "about 60 milliseconds" for 12,000 km is 58.6 ms, and 59.0 ms with the land at both ends.

What to write:
- As an introduction: "about 200,000" beside "about 300,000 kilometers per second". Both rounded alike.
- Beside the results, or wherever "299,792" stands: **"204,600 km/s"**. Then 12,082 / 204.6 gives the 59 ms that the visitor sees; with 200,000 it would give 60.
- Never "200,000" next to "299,792".
- Panel: "In 'Beneath the ocean' we rounded the speed of light in glass to 200,000 kilometers per second. Here the difference between two times matters, so we use the value from the data sheet of a submarine fiber: 204,600."

## The way through glass

| Piece | Length | Basis |
|---|---:|---|
| Taipei to Toucheng | 50 km | 33 km over the ground x 1.5 |
| Under the Pacific | 12,000 km | example of Part 05, see below |
| El Segundo to Los Angeles | 32 km | 21 km over the ground x 1.5 |

**The sea.** No document gives the length between Toucheng and California. 11,806 km is the trunk, which ends where the branch to the *Philippines* leaves it. Limits: 10,916 km (shortest line over the Earth) and 12,499 km (trunk + branch of 693 km, which counts one piece too much) [fcc-da-22-141]. Another cable, TPU, has 12,820 km between Taiwan and California [fcc-da-25-179-tpu]. So 12,000 km is a fair size.

**The land.** Not published for this cable either. ITU-T G.826 says what to assume when a length is unknown: the distance times 1.5 below 1,000 km, times 1.25 from 1,200 km on, 1,500 km in between [itu-t-g826-2002]. Fiber routes on a map of the United States are 1.2 times the shortest line for one conduit and 1.32 times for a way over several (medians) [bozkurt-2018]. The choice moves the result by less than 0.2 ms.

Four lengths that must not be confused: shortest line over the ground (Taipei to Los Angeles 10,906 km on the sphere, 10,925 km on WGS 84); published sections of cable; the line that is drawn, which gives only the picture; and the fiber, which is 0.05 to 0.4 percent longer than its cable (at most 0.2 ms, left out).

## The way through space

**Geometry from a license, not from the sky.** One shell of FCC 21-48 (2021): 1,584 satellites at 550 km, 53°, 72 planes of 22, used from 25° above the horizon [fcc-21-48]. Other authors simulate the same shell [hypatia-2020-page]. It is a model in the shape of that license. Today's satellites stand elsewhere, and the operator is lowering many of them [space-com-starlink-lowering].

**Phasing.** The license does not say how far the planes are ahead of each other, and Handley found the same gap. As he did, we take the value that keeps the satellites farthest apart: step 65 of 72, 71 km. Part 06 uses the same step.

**Links.** Four for each satellite: ahead and behind in its plane, and the nearest one in each neighboring plane. Several studies assume this ("+Grid") [bhattacherjee-2019-page], [chaudhry-2021], [handley-2018]. They never change partners. A link counts only if its line stays 100 km above the ground. Satellites on crossing paths have no link with each other: they are in reach for a short time only. Handley gives them a fifth one.

**Route.** Quickest chain by delay (Dijkstra), with a terminal on the ground in each city. In the chosen moment: 24 satellites, 29° above the horizon in Taipei and 26° in Los Angeles, links of 172 to 1,970 km. It climbs to 53° north: three long steps along one plane, then twenty short ones from plane to plane.

**No lucky moment.** `DEPARTURE` (t = 3560 s) is the moment whose delay is the middle one of 286 moments in one orbit. Over a whole day: 40.9 to 46.7 ms.

### What changes the result

| Assumption | Least | Middle | Most (ms) |
|---|---:|---:|---:|
| **Licensed shell, 550 km** | 40.9 | **42.0** | 46.6 |
| The same at 340 km (no way at 0.4 percent of the moments) | 39.4 | 41.8 | 56.9 |
| at 480 km | 40.4 | 41.8 | 46.8 |
| at 800 km | 42.7 | 43.0 | 44.0 |
| at 1,200 km | 45.0 | 45.8 | 46.8 |
| Used from 10° / only from 40° above the horizon (no way at 6 percent) | 40.1 / 41.7 | 40.4 / 43.8 | 41.3 / 59.5 |
| All 72 phasings, 23 moments each | 40.3 | 41.0 to 44.5 | 46.4 |
| 56 planes of 120 at 480 km, the upper limit of the license of 2026 (`fcc-26-36`) | 40.4 | 40.5 | 40.6 |
| The constellation of this part that explains coverage (22 planes of 28, 480 km) | 40.7 | 43.3 | 46.1 |
| Cities on the ellipsoid instead of the sphere | 41.2 | 42.0 | 46.7 |

Lower satellites do not make the way much quicker on average; with few satellites they make it less even. Only at the two extremes (340 km, or 40°) do the worst moments come near the time of the cable.

**Small effects left out:** the satellites move 320 m while the signal is on its way (about a microsecond); air slows light by about 2.3 m of extra way straight up, 11 m for both ends at 25° (0.04 microseconds, our estimate).

### Checks

- Two programs without shared code agree to 0.001 ms. A search by brute force finds the same route.
- With the settings of the simulator Hypatia our route model gives 86.2 to 118.4 ms for Paris to Luanda and back in its 200 s. Its authors show **85 and 117 ms** [hypatia-2020-page].
- With the constellation of Handley's paper we get his 55 ms for fiber between New York and London and back, and 50.9 to 55.3 ms over satellites. He reports "significantly less" than fiber, with a fifth link between crossing satellites that we do not have. Ours is the more careful model.

## Where is the break-even?

**A limit without any model of a network.** The best that can happen is one satellite exactly half way. Below this distance glass wins for certain:

| Height | against fiber along the shortest line | against fiber 1.5 times as long |
|---:|---:|---:|
| 340 km | 650 km | 350 km |
| 550 km | **1,070 km** | 570 km |
| 1,150 km | 2,340 km | 1,200 km |

Above it the satellites decide. Between the 50 cities of our globe (a trial count at 40 moments, not stored) the way through space usually beats even the shortest fiber from about 1,500 km on in the direction in which the satellites fly, and later or not at all from north to south, where the links zigzag. Handley's "greater than about 3000 km" is for 1,150 km height.

**Second example: London to Paris**, 343 km. Glass 1.7 ms (shortest) to 2.5 ms (planned), space 4.1 ms (3.9 to 4.4). "The faster medium still has to travel farther." Between them lies Taipei to Singapore, 3,256 km: 17.4 ms through space, 15.9 and 19.9 ms in glass. There the answer depends on the cable.

## Peer-reviewed comparisons

| Study | Assumptions | Finding |
|---|---|---|
| Handley 2018 [handley-2018], read | 1,600 satellites at 1,150 km, five laser links, shortest path, no queues | "lower latency communications than any possible terrestrial optical fiber network" beyond "about 3000 km". New York to London and back: 55 ms along an ideal fiber, 76 ms on the real Internet |
| Handley 2019 [handley-2019-abstract], abstract only | relays on the ground instead of lasers | "can still beat optical fiber networks for latency" |
| Bhattacherjee and Singla 2019 [bhattacherjee-2019-page], page of the authors | 1,600 satellites at 550 km | +Grid ways are 1.25 times the shortest line on average. Ours: 1.15 |
| Hypatia 2020 [hypatia-2020-page], page and code | the same shell as ours | Paris to Luanda changes between 85 and 117 ms. An ideal fiber would need 64 ms, so space does not win there |
| Mohan and others 2024 [mohan-2024-reunion], read, **measured** | probes and speed tests, 2021 to 2023 | On Réunion satellites are about 60 ms quicker than the fiber, because that goes a detour of 10,000 km. Where land networks are good, they are slower |

## What is left out

1. **The satellites.** 24 of them pass the signal on. If each held it for 0.71 ms, the lead would be gone. What they really need is not published.
2. **Radio.** Between terminal, satellite and ground station 30 to 40 ms there and back are measured at best [mohan-2024-reunion]. Light needs about 7 ms for that. So equipment and scheduling add roughly 11 to 16 ms one way (our estimate): nearly the whole lead.
3. **Ground stations.** We put a terminal in each city. If the signal came down elsewhere, every 100 km of fiber would cost 0.5 ms.
4. **The cable too:** amplifiers, equipment at both ends, routers of 2 to 10 ms each in a planning example [itu-t-y1541-2011].
5. Queues, weather, protocols, the way to a server.

**Measured today:** 133 ms from Taipei to Los Angeles and back (median of 318 hourly averages, 2 to 16 December 2026) [wondernetwork-taipei-los-angeles]. Light alone would need 118 ms for our example. The real way comes close to what physics allows; which cable it takes is unknown. **We have no measurement of a connection between these cities over lasers in space**, and could not search for one.

## Wording

Safe on the screen:

- "Light travels more slowly through glass than through empty space."
- "Can a longer journey take less time?"
- Beside the cable: **"about 12,100 km · 59 ms"**, with "example: 12,000 km under the sea". Beside the satellites: **"about 12,600 km · 42 ms"**. Between them: **"17 ms"**.
- "A longer path can still be faster." True here at every moment, against the example length.
- For London and Paris: "The faster medium still has to travel farther."
- "That's the physics." "The real Internet has more to consider."
- Label of the route: "Illustrative route. Calculated, not observed."

Panel: "Both times are calculated for light alone. The real length of the cable is not published; it lies between 10,916 and 12,499 km, which gives 54 to 61 ms. The satellites follow a licensed pattern, but nobody outside the company knows which satellite passes data to which. While they move, the way through space takes 41 to 47 ms. Every satellite, every router and every queue adds time that we do not show."

If there is no way in the laboratory (`missing`): `start` / `end`: "No satellite of this model stands high enough above Reykjavík. Its orbits turn back at 53° north." `between`: "At this moment no chain of links joins the two places."

## What must not be said

- That satellite Internet is faster than fiber, or that this is a ping.
- That the Pacific Light cable is 12,000 or 12,082 km long, or takes 59 ms.
- That a company sends data this way, or sells service in Taiwan. We checked neither.
- "Always faster through space", or "faster beyond 1,070 km". That is only the distance below which it never is.
- That lower satellites always win by more.
- That the two ways are drawn to the length that is calculated. The line of the cable is generalized.

## How to use the model

```ts
const network = networkOf(LICENSED);
const { path, missing } = throughSpace(network, TAIPEI, LOS_ANGELES, DEPARTURE);
const paths = { glass: pacificCable(), space: path! };
const { glass, space, elapsed } = raceAt(paths, clock);     // clock: seconds on screen since the start
const { length, delay, difference, first } = resultOf(paths);
```

- `SLOWED` = 200 for both: 11.8 s in all, the second signal arrives 3.4 s after the first. Part 05 used 100 for one pulse.
- `Signal.position` is on the sphere (cable) or on the straight line between satellites, in metres. `segment` and `share` light the part already covered. `Segment.point(share)` draws any piece.
- Work the route out once, before the race: about 2 ms. During the race let the satellites stand or move at 1/200 of life; keep the route.
- If 24 satellites crowd the picture, use `networkOf(TEACHING)` at its t = 4620: 8 satellites, even links of 1,589 to 1,635 km, 12,994 km, 43.3 ms, close to the middle moment of that constellation. The numbers on the screen then change: "about 13,000 km · 43 ms" and "16 ms" between the two. Its indices are those of `SATELLITES`. The label must then not name the license.
- Laboratory: `PLACES` (50 cities), `fiberBetween` (the cable of the story between Taipei and Los Angeles, otherwise an `ideal` fiber that must be drawn differently from cables and called "idealized fiber"), `idealFiber(a, b, 'shortest')` as the limit no fiber can beat, `overTime` for the range (200 moments take about 0.4 s), any height through `{ ...LICENSED, altitude }`, sensibly 340 to 1,200 km.

## Weak points and open questions

- The length of the real cable, the links and routes of the real network, and the delay inside a satellite are not published.
- All group indices come from one maker.
- `TEACHING` belongs to `constellation.ts`. If its numbers change, the stored result `teaching` has to be calculated again.
- The papers of CoNEXT 2019, IMC 2020 and HotNets 2019 were not read in full.

## Access and queries

No web search ran: the shared budget was used up, and the two queries were refused ("effective group index of refraction 1550 nm submarine optical fiber data sheet ...", "Handley Delay is Not an Option ..."). Opened directly: itu.int, docs.fcc.gov, lightera.com, arxiv.org, physics.nist.gov, satnetwork.github.io, leosatsim.github.io, raw.githubusercontent.com (Hypatia), wondernetwork.com, api.openalex.org (by DOI), discovery.ucl.ac.uk (one paper).

Refused and left alone: the search page of discovery.ucl.ac.uk (403; after that nothing more was asked of that server, so the open copy of Handley 2019 was not fetched), dl.acm.org (403). Not reachable: nrg.cs.ucl.ac.uk (no answer). No copy of a document is kept in the repository.
