# Part 06: calculations

Distances, elevations, delays, satellites in reach, shared capacity. Calculated on 2026-12-16 by the code in `src/lib/remote/`, from positions that we chose. None of these numbers is a measurement, and none is a promise of a provider.

## Result

| Connection | Moment | Place to satellite | Satellite to ground station | Elevation at the place | Elevation at the ground station | One way | There and back |
|---|---|---|---|---|---|---|---|
| First aircraft, satellite at 35,786 km | 0 s | 37,341.5 km | 38,209.6 km | 45.9° | 34.6° | 252.0 ms | **504.0 ms** |
| Ship, same satellite | 0 s | 37,346.6 km | 38,209.6 km | 45.9° | 34.6° | 252.0 ms | 504.1 ms |
| Second aircraft, satellite at 480 km, the moment of the race | 0 s | 725.9 km | 740.8 km | 37.8° | 37.9° | 4.9 ms | **9.8 ms** |
| Second aircraft, just before the handover | 256.3 s | 856.5 km | 608.1 km | 30.1° | 50.5° | 4.9 ms | 9.8 ms |
| Second aircraft, just after it | 256.3 s | 613.3 km | 816.9 km | 48.2° | 33.1° | 4.8 ms | 9.5 ms |
| Second aircraft, end of the last step | 316 s | 845.5 km | 664.2 km | 30.6° | 44.3° | 5.0 ms | 10.1 ms |
| House in the mountains, satellite at 480 km | 0 s | 537.6 km | 856.3 km | 61.7° | 31.0° | 4.6 ms | 9.3 ms |
| Station in the ice, two satellites at 490 km | 0 s | 571.0 km | 699.3 km, and 4,240.3 km between the two | 57.8° | 42.3° | 18.4 ms | 36.8 ms |

- The long way takes 51 times as long as the short one. The heights alone differ by a factor of 75.
- Straight up and down four times would take 477.5 ms and 6.4 ms. That is only a check of the order of magnitude and is not shown.
- Moments are seconds on the clock of the low satellites. Their distances change all the time, so a delay of a low satellite is always that of one moment.

## Formulas

| Quantity | Formula | Code |
|---|---|---|
| Place on the globe | latitude, longitude and height on a sphere of 6,371 km | `places.ts` |
| Position of a vehicle | great circle: start · cos(v t / R) + direction · sin(v t / R) | `positionOf` |
| Position of a satellite | circle of radius r, angle √(GM / r³) · t, then turned back by the turning of the Earth | `satelliteAt` |
| Distance | length of the straight line between two positions | `roundTrip` |
| Elevation | sin e = (line to the satellite · direction upwards) / length of the line | `elevationOf` |
| Delay | sum of the lengths of all legs / 299,792.458 km/s | `roundTrip` |
| Race | metres travelled = c · clock / 30, the same for both signals | `race` |
| Share of a passenger | 200 Mbps / active passengers | `shareOf` |

## Inputs

| Input | Value | Kind |
|---|---|---|
| Speed of light | 299,792,458 m/s | exact, definition of the metre |
| GM of the Earth | 3.986004418 · 10¹⁴ m³/s² | WGS 84 |
| Turning of the Earth against the stars | 7.2921159 · 10⁻⁵ rad/s | one turn in a sidereal day of 86,164.09 s |
| Radius of the Earth | 6,371 km, as in the rest of the site | NASA fact sheet, `earth.radius` |
| High satellite | 0°, 150° W, 35,786 km | chosen place, height from ESA (`orbit.geo`) |
| First aircraft | 38.05° N, 148.42° W, 10,668 m, 250 m/s towards Los Angeles | chosen |
| Ship | 38° N, 148° W, 9 m/s towards Los Angeles, 2,035 km from the nearest coast at 51.95° N, 131.05° W (Natural Earth) | chosen |
| Second aircraft | 38° N, 135.5° W, 10,668 m, 250 m/s, 992 km from the coast (Natural Earth) | chosen |
| House | 51.5978° N, 117.9525° W, 2,073 m | chosen by research C, `homes.json` |
| Station | 77.6° S, 155° W, 270 m | chosen by research C, `antarctica.json` |
| Ground station of the high satellite | 39° N, 119° W | chosen, no real site |
| Ground stations of the low satellites | 39° N, 123.2° W; 47° N, 117.5° W; 46° S, 169.5° E | chosen, no real sites |
| Low satellites | 480 km and 53°, 72 planes of 22; 490 km and 97.4°, 15 planes of 20 | chosen, illustration |
| Lowest elevation in use | 25° at both ends | chosen; one real system advertises 25° (`elevation-limits` in `satellites.json`) |
| Handover between satellites | when another one is 3° better, or the old one falls below 25° | assumption |
| Reach of a tower | 90 km, typical value within 70 to 150 km | planning assumption for Europe, ECC Report 233 (`atg-cell` in `aircraft.json`) |
| Towers | three, 30 m high, 150 and 155 km apart | height and spacing from research A, places chosen |
| Handover between towers | when another one is 15 km nearer | assumption |

The numbers of planes and satellites must not be shown or quoted. They describe no system.

## Who serves

- A satellite is as good as its elevation at the end that sees it lower. A place uses the best one, if that is at least 25°, and keeps it until the rule for a handover applies. With two satellites each end chooses its own.
- The constellation is turned so that at second 0 one satellite stands above 39° N, 129.5° W and one above 79.6° S, 147° W. Everything else follows.
- The satellites of one group never come closer to each other than 71 km (53°) and 104 km (near the poles). This is calculated exactly, not looked up at moments.
- Last step: seconds 196 to 316, played 10 times faster than life, 12 s on screen. One handover at second 256.3, after 6.0 s on screen. Around it both satellites stand above 30° at both ends. The new one stays above 30° for the aircraft until the step ends.
- Up to second 316 the house changes satellites at seconds 13, 32, 116, 209, 246 and 278, the station at 104, 183, 242 and 273. Neither has a gap.
- **The station is not always connected in this model.** The first gap begins at second 384. Over a day it has a connection 77% of the time. The gaps belong to the illustration and say nothing about a real system, but no sentence may claim permanent cover.
- The high satellite stands only 3.7° above the horizon of the station.
- A satellite above the station sees no ground station outside Antarctica. The signal goes on to a second satellite. Their line stays at least 100 km above the surface.

## Aircraft over land

| Event | After | Way of the aircraft |
|---|---|---|
| First to second tower | 217 s | 54 km |
| Second to third tower | 827 s | 207 km |
| Coast | 1,248 s | 312 km |
| Last tower out of reach | 1,461 s | 365 km, 53 km beyond the coast |

Geometry alone would allow 388 km from this height to a tower of 30 m. The reach of 90 km is the typical value of a planning assumption for Europe (70 to 150 km), no general value. The scene draws it as a circle around each tower, and a circle should show what is typical, not what is possible at best. That the last tower is lost there is our decision.

## Shared capacity

| Active passengers | Each receives | Units of data for each | Time between two units |
|---|---|---|---|
| 1 | 200 Mbps | 40 per second | 0.025 s |
| 10 | 20 Mbps | 4 per second | 0.25 s |
| 50 | 4 Mbps | 0.8 per second | 1.25 s |
| 100 | 2 Mbps | 0.4 per second | 2.5 s |
| 200 | 1 Mbps | 0.2 per second | 5 s |

The line carries 40 units of 5 megabits a second in every state. All units move at the same speed on screen. The tests count every unit: what has entered is either on its way or has arrived, also while the number of passengers changes.

Assumptions: every active passenger always wants more than there is, and all get the same. Real networks divide capacity by demand, plan and traffic management.

## Not included in the delay

- The way from the ground station to the server and back. The line on the globe is 555 km long and drawn freely.
- Processing in the aircraft, the satellite, the ground station and the server.
- Waiting for a turn to send, queues, repeated transmissions, protocols that ask several times.
- Wi-Fi and cables on board.
- The air. It adds about 2.3 m to a way straight up (our estimate from a refractivity of 315 · 10⁻⁶ at sea level), some nanoseconds.
- Movement during the race. In 0.5 s the aircraft flies 126 m. The low satellite moves 75 m until its own signal is back.

A measured delay is therefore longer, for low satellites by a multiple.

## Checks

- `tests/unit/remote-*.test.ts` compare the code with results by spherical trigonometry that are written out in the tests.
- `scripts/part-06/check_propagation.py` was written independently. The tests hand it our positions with `--route`; neither the script nor its stored results were changed. There and back:

| Way | Our result | Script, sphere | Script, ellipsoid | Difference from the ellipsoid |
|---|---|---|---|---|
| First aircraft | 504.023 ms | 504.023 ms | 503.948 ms | +0.015% |
| Ship | 504.057 ms | 504.057 ms | 503.982 ms | +0.015% |
| Second aircraft, race | 9.785 ms | 9.785 ms | 9.798 ms | **−0.13%** |
| Second aircraft, end of the last step | 10.071 ms | 10.071 ms | 10.081 ms | −0.09% |
| House | 9.299 ms | 9.299 ms | 9.302 ms | −0.03% |

On a sphere both agree to 0.0005%. One way differs from the ellipsoid by more than 0.1%, because the Earth of this site is a sphere. WGS 84 is the reference. The error is 0.013 ms and cannot be seen. The way over two satellites is not covered by the script.

`--check` on `data/raw/remote/latency.json` passes, but that file and `latency.md` hold an older example: a satellite at 550 km above 39° N, 127.3° W and a ground station at 39° N, 119° W, 12.4 ms, factor 41. With 480 km the same example gives 11.8 ms. The site calculates 9.8 ms and factor 51. Only these may be shown.

## Simplifications

- Orbits are circles. The flattening of the Earth, air drag and corrections of the orbit are left out.
- The height of the high satellite counts from a sphere of 6,371 km instead of the equator, so it stands 7 km too low, 0.02% of its distance. It is held in place.
- The satellites near the poles fly at 490 km instead of 480 km, so that the two groups never cross at one height.
- Aircraft fly level, at constant speed, along a great circle.
- Ground stations stand at sea level in the calculation.

## Open

- Antennas of ship, house, station and ground stations are placeholders in `ANTENNAS` (`paths.ts`) until the layout files exist. They move delays by less than a microsecond.
