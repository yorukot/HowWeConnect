# Travel time of the signal and measured delays

Checked on 2026-12-16. Values: `data/raw/remote/latency.json`. Sources, named in [brackets]: `data/sources/remote-satellites.json`. Calculation: `scripts/part-06/check_propagation.py`, which shares no code with the site.

## Result

- Travel time there and back for our positions: **504 ms** through the geostationary satellite, **12.4 ms** through the low one. Factor 41.
- Measured on the ground, median: **673.5 ms** for geostationary services, **56 ms** for the faster of two low-orbit services [raman-2023].
- Measured in aircraft, median: **44 ms** for a provider in low orbit, **667 to 839 ms** for all others, most of them geostationary (first quarter of 2025) [ookla-inflight-2025q1].
- On the long way most of the delay is travel time. On the short way most of it is everything else.

## Calculation

    time = distance / c          c = 299,792.458 km/s exactly [bipm-metre]
    there and back = 2 x (aircraft to satellite + satellite to ground station) / c

In air light is 0.03 percent slower (n = 1.000315 [itu-p453-14]). For the whole atmosphere this is less than 0.01 ms, so the vacuum value may be used everywhere.

### Positions

| | Latitude, longitude | Height |
|---|---|---|
| First aircraft | 38.0 N, 148.0 W | 10,668 m |
| Geostationary satellite | 0, 150.0 W | 35,786 km |
| Second aircraft | 38.0 N, 135.5 W (990 km from the nearest coast) | 10,668 m |
| Low satellite | 39.0 N, 127.3 W | 550 km |
| Both ground stations | 39.0 N, 119.0 W, invented point in the western United States | 1.2 km |

### Results on the ellipsoid

| | Geostationary | Low |
|---|---:|---:|
| Aircraft to satellite | 37,332 km | 927 km |
| Elevation at the aircraft | 45.9° | 32.3° |
| Satellite to ground station | 38,204 km | 928 km |
| Elevation at the station | 34.6° | 32.9° |
| One way | 252.0 ms | 6.19 ms |
| There and back | **503.9 ms** | **12.4 ms** |
| Path there and back | 151,073 km | 3,711 km |

- On a sphere of 6,371 km, as on the globe of the site: 504.0 and 12.36 ms. The difference does not matter. Allow 0.1 ms in tests.
- Straight below the satellite (4 x altitude / c): 477.5 and 7.34 ms, factor 65. Our factor is 41, because the low path is slanted.
- Low satellite at 480 km instead: 11.8 ms.

### Checks from outside

- RFC 2488 gives 479 ms there and back straight below a geostationary satellite and 558 ms at the edge of its view [rfc-2488]. Ours lies between.
- ITU-T plans with 260 ms one way for 36,000 km and 12 ms for 400 km [itu-g114-2003]. Ours: 252 and 6.2 ms.
- Elevations agree with a published table within 0.01° [soler-eisemann-1994].

## Measurements

| Who | Where | Median | Sample |
|---|---|---|---|
| [raman-2023] | Ground, geostationary | 673.5 ms (620 to 835 between operators) | From 21.3 million M-Lab tests, January 2021 to April 2023 |
| [raman-2023] | Ground, two low-orbit services | 56 and 154 ms | Same |
| [mohan-2024], peer-reviewed | Ground, one low-orbit service | about 40 to 50 ms | 19.2 million M-Lab tests, 34 countries |
| [ookla-inflight-2025q1] | Aircraft, low orbit | 44 ms | Speed tests of passengers, Q1 2025, number not stated |
| [ookla-inflight-2025q1] | Aircraft, all other providers | 667 to 839 ms | Same |
| [asad-ullah-2025] | Aircraft over the Pacific, low orbit, relays between satellites | 62 ms to the station | 19,513 pings, one flight, 18 May 2025 |
| [asad-ullah-2025] | Aircraft over the Baltic Sea, low orbit | 23 ms to the station | 1,610 pings, one flight, 11 July 2025 |

A peer-reviewed comparison of both kinds in aircraft exists: 26 flights, 7 airlines [jang-2025]. We could read only its abstract.

Reasons for the rest: processing, queues, scheduling of radio time, the way from the ground station to the server, relays between satellites [rfc-2488], [starlink-latency-2024], [asad-ullah-2025]. In the paper on the Pacific flight, 47 ms of 86 remained unexplained at the greatest distance.

## For the race

- One clock and one slow-motion factor for both. With factor 20 the low signal is back after 0.25 s, the other after 10.1 s.
- A quarter of a second is short. Let the low signal run again and again and count: it returns **more than 40 times** before the other returns once. That is true and easy to see.
- The engine uses other positions for the low connection (ground station at 123.0 W, satellite moving): 10.9 ms at the moment of the race, factor 46 (`calculations.md`). Its distances and delays agree with our script. Show the values of the scene, "504 ms" and "11 ms", with the words "travel time only". In the panel beside them: measured about 670 and 40 to 60 ms.

## Check of the sentences

| Sentence | Verdict | Reason or change |
|---|---|---|
| 8 "On one flight, you can stream a movie." | Keep | 4K video without buffering was measured on one flight [asad-ullah-2025] |
| 8 "On another, even a message takes seconds." | Change: "On another, even a message **can take** seconds." | One answer takes about 0.7 s. A new secure connection needs about four, so about 3 s; one that is already open needs one. Name lookups alone took 755 and 985 ms on two geostationary services [raman-2023] |
| 8.1 "Some satellites orbit hundreds of kilometers above Earth." | Keep | |
| 8.1 "Others are nearly 36,000 kilometers away." | Change: "Others orbit nearly 36,000 kilometers **above it**." | 35,786 km is the height above the equator. The aircraft in the picture is 37,332 km away |
| 8.2 "Even at the speed of light, distance matters." | Keep | |
| 8.3 "Latency is the time you spend waiting for a response." | Keep | Panel: until the response begins to arrive; a large file needs more time after that |
| Table in 8.1, "approximately 1,500 km" | Change to 2,000 km if shown | Limit of low orbit [esa-types-of-orbits]. Satellites for internet: about 460 to 1,220 km |

## What must not be said

- That 504 ms or 12 ms is what a passenger experiences.
- That altitude is the length of the path.
- "65 times faster": the signal has the same speed on both ways, and our factor is 41.
- "Geostationary in aircraft: 667 to 839 ms" without "mostly": the group contains mixed providers.
- That low delay means a fast download. A tower network reached 4 Mbps, a geostationary service 50 Mbps [ookla-inflight-2025q1].

## Open questions

- Delays of [jang-2025] for both kinds in aircraft. Another route than the publisher's page is needed.
- Whether [asad-ullah-2025] passed peer review. Its abstract says 64 Mbps, its text 65.

## Rejected

- Paper on continuous 5G in aircraft (arXiv:2504.07262): simulation only.
- "Mile High WiFi", a study of 2018: the publisher refused our request, so it is not cited.

## Search

See [satellite connectivity](satellite-connectivity.md): web search was not available, pages were opened directly.
