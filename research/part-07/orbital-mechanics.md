# Orbits: heights, speeds, frames of reference

Checked on 2026-12-16 and 17. Sources, named in [brackets]: `data/sources/space-mechanics.json`. Values: `data/raw/space/mechanics.json`. Library: `src/lib/space/{orbit,frames,visibility}.ts`. Second calculation: `scripts/part-07/calculate_coverage.py`.

## Result

| Object | Height to show | Counts from | Distance from the middle of the Earth | One turn | Speed | Evidence |
|---|---|---|---:|---:|---:|---|
| Passenger aircraft | about 11 km | sea level | | | | Part 01, `airliner.altitude` |
| International Space Station | **about 420 km** | equator (417 km), mean sphere (424 km) | 6,795 km | 92.9 min | 7.66 km/s | [own-heights-2026-12-16]; range 370 to 460 km [nasa-iss-reference] |
| Starlink, typical | **about 470 km**, most between 460 and 485 km | equator (465.5 km, median of 11,149) | 6,844 km | 93.9 min | 7.63 km/s | [own-heights-2026-12-16], [mcdowell-constellations-2026-12-14] |
| OneWeb | about 1,200 km | equator (1,197.8 km, median of 683) | 7,576 km | 109.4 min | 7.25 km/s | same two |
| GPS | about 20,200 km | not stated | 26,560 km | 11 h 58 min | 3.87 km/s | [gps-gov-space-segment], [navipedia-gps-space-segment] |
| Geostationary | 35,786 km | equator | 42,164 km | 23 h 56 min 4 s | 3.07 km/s | [esa-types-of-orbits]; ours 35,786.0 km |
| Moon | no height: **384,400 km from the middle of the Earth** | | 384,400 km | 27.3 days | | [nssdca-moon-fact-sheet]; mean 363,300 to 405,500 km |

**The 550 km of the specification is out of date.** The shells at 547 to 550 km have no satellite on station any more [mcdowell-constellations-2026-12-14]. Of 11,149 tracked Starlink objects on 2026-12-16, 9,240 fly between 450 and 490 km, 944 between 340 and 370 km, and 32 above 520 km. `orbit.starlink` in `src/lib/data/facts.json` still says 550 km; it is not ours to change.

| Largest groups of Starlink, 2026-12-14 | Height | On station |
|---|---:|---:|
| 53° | 462.7 km | 3,433 |
| 43° | 483.0 km | 3,147 |
| 97.3° | 465.5 km | 1,293 |
| 70° | 474.5 km | 492 |

## Height and distance are two things

- Height counts from a surface. Which one makes 7 km of difference: 6,378 km at the equator, 6,371 km for the mean sphere that the site draws. The definition itself says "above a specified reference surface" [cfr-47-2-1].
- The heights of J. McDowell agree with ours to 0.1 km if both count from the equatorial radius. His page does not state it.
- In the engine use `radius` for positions. A height label may be rounded to 10 km; then the choice of the surface does not show.
- For the Moon write "from the middle of the Earth". From surface to surface it is about 376,300 km.
- At true scale with the Moon at the edge of the picture, 470 km are 0.12% of the way. The radius of the Earth is 1.7% of it.

## Definitions

| Term | Meaning | Source |
|---|---|---|
| Low Earth orbit | up to 2,000 km | [esa-types-of-orbits] |
| Medium Earth orbit | everything between low and geostationary | [esa-types-of-orbits] |
| Geosynchronous | one turn takes as long as one turn of the Earth | [cfr-47-2-1], words of the Radio Regulations |
| Geostationary | geosynchronous **and** a circle **and** above the equator **and** in the direction of the turning | same |
| Inclination | angle between orbit and equator, 0° to 180°; above 90° against the turning of the Earth | same |
| Node | where the satellite crosses the equator on its way north | |
| Walker pattern i: t/p/f | t satellites in p planes of inclination i, evenly spaced; f says how far a plane is ahead of its neighbour | [wikipedia-satellite-constellation] |

A geosynchronous orbit with 10° of inclination swings between 10° north and 10° south once a day. `synchronous(lon, 10)` shows it, `synchronous(lon)` stands still.

## Formulas

| Quantity | Formula | Code |
|---|---|---|
| Speed | v = √(μ / r) | `speedOf` |
| One turn | T = 2π √(r³ / μ) | `periodOf` |
| Position among the stars | r (p cos u + q sin u), u = u₀ + t √(μ / r³) | `inertialAt` |
| Position over the ground | the same, turned back by ω t around the axis | `positionAt`, `positionsAt` |
| Geostationary radius | ∛(μ / ω²) = 42,164.2 km | `GEO_RADIUS` |

μ = 3.986004418 · 10¹⁴ m³/s² [iers-useful-constants]. ω = 7.2921159 · 10⁻⁵ rad/s, one turn in a sidereal day of 86,164.09 s. The nominal value of the IERS, 7.2921151 · 10⁻⁵, is against the stars instead of the equinox; the difference is 4 m over the ground in a day.

## Two pictures of one motion

- The world of the engine turns with the Earth. Nothing on the ground ever moves in it, and the sky turns by −ω t (`skyTurn`), in both pictures.
- The picture with a turning Earth is made by the camera: it turns with the sky. `cameraTurn(keys, t, anchor)` gives its angle.
- For the change, the **speed** of this turn fades to zero, not its angle. An angle that fades would swing the camera back over everything it has gone round so far. The function is the exact integral of a soft step, so it has no jump, has the same value whenever it is asked, and runs backwards.
- `anchor` is the moment at which the camera stands exactly where the step has put it, usually the end of the change.
- After the change the stars move and the ground does not. That is right: so it looks from the ground.

```ts
const keys = comeToRest(1200, 3000);            // simulated seconds
const angle = cameraTurn(keys, clock, 3000);    // 0 from second 3000 on
turnPoint(focus, angle); turnQuaternion(quat, angle);
```

`siderealAngle(unix)` gives the direction of Greenwich for positions from SGP4. It agrees with the short formula of the US Naval Observatory to 0.2 s of time [usno-gast].

## Check of the sentences of the specification

| Sentence | Verdict |
|---|---|
| 10.2 table: station "approximately 400 km" | Change to about 420 km |
| 10.2 table: Starlink "approximately 550 km" | **Change to about 470 km**, with the date |
| 10.2 table: OneWeb, GPS, geostationary, Moon | Keep |
| 10.5 "This satellite is moving." "But from the ground, it appears to stand still." | Keep. 3.07 km/s among the stars |

## Simplifications

- Circles around the middle of a sphere. The flattening of the Earth turns real planes by about 5° a day at 480 km and 53°; drag and corrections are left out too. For minutes to hours this does not show.
- One sphere of 6,371 km. The real surface is up to 14 km lower or 7 km higher.
- These orbits are a model and must not be mixed with positions from the catalogue without saying so.

## What must not be said

- "Starlink orbits at 550 km" as a statement about today.
- "The Moon is 384,400 km above the surface."
- "Geosynchronous satellites stand still." Only geostationary ones do, and only as seen from the ground.
- "Geostationary satellites do not move."
- That satellites of the model are real ones.

## Open

- The heights from elements are means over an orbit. The mean motion in these files belongs to the SGP4 model, which can shift a height by up to some 3 km.
- SpaceX's own page on its network gave no text to a plain request, so no height is quoted from the operator.

## Search

One search on the spectrum rules and one on capacity worked. A search for the height of the space station was refused, because the shared budget was used up; pages were opened directly after that. The archive with Walker's report of 1970 (apps.dtic.mil) answered 403 and was not asked again. `life.itu.int`, `unoosa.org` and an index page of planet4589.org answered 404.
