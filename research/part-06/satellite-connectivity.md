# Satellites, orbits, coverage and ground stations

Checked on 2026-12-16. Values and dimension sheet: `data/raw/remote/satellites.json`. Sources, named in [brackets]: `data/sources/remote-satellites.json`. Calculations: `scripts/part-06/check_propagation.py`. See also [latency](latency.md) and [bandwidth](bandwidth.md).

## Result

- Geostationary orbit: **35,786 km** above the equator [esa-types-of-orbits]. Confirmed by our own calculation (35,786.03 km).
- **550 km and 53° is out of date as a description of real satellites.** It was the licensed shell of 2021 [fcc-21-48]. In the catalogue of 14 December 2026 no satellite of that system is on station there any more; they work near 465 to 485 km [mcdowell-constellations-2026-12-14], as a licence of January 2026 provides [fcc-26-36].
- 550 km may stay as **our chosen value**, because it lies between the altitudes in use (about 460 to 1,220 km). Say "chosen by us", not "typical of systems in service" and not "satellites fly at 550 km". With 480 km the travel time of our second aircraft changes from 12.4 to 11.8 ms, which nobody can see.
- Over the middle of the ocean one low satellite does not reach a ground station. The first aircraft is rightly connected through a geostationary one.
- All sentences of 7.7 to 7.10 and 11 can stay.

## Orbits

| | 480 km | 550 km | 630 km | 1,200 km | Geostationary |
|---|---:|---:|---:|---:|---:|
| Once around | 94.2 min | 95.6 min | 97.3 min | 109.4 min | 23 h 56 min 4 s |
| Speed, km/s | 7.62 | 7.59 | 7.54 | 7.25 | 3.07 |

Calculated; circular orbits. ESA gives about 3 km/s for the geostationary one [esa-types-of-orbits], eoPortal 109 minutes for 1,200 km [eoportal-oneweb].

Low orbits with working internet satellites on 14 December 2026 [mcdowell-constellations-2026-12-14]: near 465 km (53° and 97°), 475 km (70°), 483 km (43°), 630 km (52°) and 1,180 to 1,220 km (88°).

## What one satellite at 550 km sees

| Lowest elevation | Radius | Area | Farthest slant distance | Longest pass |
|---:|---:|---:|---:|---:|
| 10° | 1,664 km | 8.65 million km² | 1,815 km | 8.0 to 8.3 min |
| 25° | 941 km | 2.77 million km² | 1,123 km | 4.5 to 4.7 min |
| 40° | 573 km | 1.03 million km² | 812 km | 2.7 to 2.9 min |

Calculated. The three limits are those of three real systems [fcc-21-48]. APNIC gives 940 km for 25° [huston-starlink-2024]. The longer time includes the rotation of the Earth at the equator. Most passes are shorter, because the satellite does not go straight overhead. Use 25° in the simulation.

## How many satellites and stations in mid-ocean

- One satellite at 550 km joins two points at most 1,881 km apart (25° at both ends).
- The first aircraft is 2,515 km from our ground station and 2,055 km from Oahu. One low satellite is not enough there.
- Then there are two ways: one geostationary satellite, or several low satellites that pass the data on among themselves. The second way has been measured over the Pacific, up to 4,900 km from the station [asad-ullah-2025].
- The second aircraft is 990 km from the nearest coast and 1,438 km from the ground station: one satellite is enough, 32° above the horizon at the aircraft and 33° at the station.

## Handover

- A low satellite is in view for less than five minutes (25°). So the connection must change over more than ten times in an hour.
- In one large system, satellites and radio resources are assigned anew every 15 seconds [mohan-2024], [tanveer-2023], [huston-starlink-2024]. The studies disagree: Huston and Tanveer read it as a change of satellite; Mohan saw the same jumps with only one satellite in view.
- Interruptions: "brief sub-second connection disruptions" [mohan-2024]; 30 to 50 ms of extra delay and some losses [huston-starlink-2024]. All on the ground. We found no such measurement from an aircraft, only one airline's notice: "You may also notice some interruptions as your device switches between satellites" [qantas-wifi].
- May be said: "A low satellite stays in view for a few minutes, then another one takes over. Passengers may notice a short interruption." Give no duration: the sub-second value belongs to the reassignment every 15 seconds, which is not always a handover.

## Near the poles

Highest latitude at which a geostationary satellite stands above a given elevation (calculated, on its own meridian):

| Elevation | 0° | 5° | 10° | 20° |
|---|---:|---:|---:|---:|
| Latitude | 81.3° | 76.3° | 71.4° | 61.8° |

The peer-reviewed value for the horizon is 81°, with the warning that links below about 10° are "difficult or impractical" [soler-eisemann-1994]. So coastal Antarctica can still see one, low above the horizon; the inner continent cannot.

A 53° orbit at 550 km serves up to 61.5° (25°) or 71.5° (5°). One licence draws the line at 62° of latitude and allows 5° beyond it [fcc-22-91]. Another system says that its service starts at 56° [fcc-20-102]. The poles need near-polar orbits: 86.4° at 780 km [eoportal-iridium-next], 87.9° at 1,200 km and 97° at 465 km [mcdowell-constellations-2026-12-14].

## Construction

Dimension sheet: `model` in `satellites.json`.

- **Geostationary:** box body (real ones: 2.7 x 3.2 x 4.3 m without wings [eoportal-tdrs]; 8.0 x 3.2 x 3.1 m folded for launch [wikipedia-echostar-xvii]). Two wings with four panels each span 40 m [eoportal-alphasat] and 44 m [wikipedia-intelsat-29e]. Four reflectors in two pairs [wikipedia-ka-sat]. Our model: 2.6 x 5.2 x 3.0 m, span 40 m, reflectors 2.6 m (the last one is our choice).
- **Low:** flat panel of 4.1 x 2.7 m [teslarati-gen2-2022]; two wings of 12.8 x 4.1 m each, which follows from the printed area of 104.96 m² [mallama-2023-gen2-mini]. User antennas on the bottom face, dishes for gateways and laser terminals on the edge [spacex-brightness-2022]. Thickness not found: 0.25 m is our choice.
- **Ground station, geostationary:** gateways with antennas of 11 to 13 m, linked by fibre [eoportal-alphasat]. NASA's in New Mexico has 18.3 m [nasa-near-space-network]. Our model: 11 m, fixed, facing south-west at 34.6°.
- **Ground station, low:** about eight to ten small antennas. One plan in France: nine of 2.86 m on 400 m² [dcd-ground-stations-france-2022]. Another system: ten or more of 2.4 m [eoportal-oneweb].

## Check of the sentences

| Sentence | Verdict | Remark |
|---|---|---|
| 7.7 "So we look up." | Keep | Not every aircraft uses satellites; step `towers` has just shown that |
| 7.8 "The satellite relays your data toward a ground station." | Keep | "toward" is right: with relays the next stop may be another satellite |
| 7.9 "From here, your data travels through the same internet we explored earlier." | Keep | Panel: first through the fibre of the operator, then into the internet |
| 7.10 whole connection | No sentence | Geometry is sound: satellite 45.9° above the horizon at the aircraft, 34.6° at the station. Label the satellite and the station "representative" |
| 11.1 "Your aircraft is moving." | Keep | |
| 11.1 "The satellite is moving, too." | Keep | A geostationary satellite moves as well, with the rotation of the Earth. Show a low one here |
| 11.2 "But how many satellites does it take to connect the world?" | Keep | Give no number. One geostationary satellite sees 34 percent of the Earth above 10° |

## What must not be said

- That internet satellites fly at 550 km, or that 550 km is typical today.
- That a handover is seamless, or that an aircraft changes its satellite every 15 seconds.
- That geostationary satellites do not reach Antarctica. They do not reach the region around the pole.
- That the satellite at 150° W or the ground station is a real one.
- That a low satellite always passes data straight to the ground, or always through other satellites.
- Numbers of satellites, names of operators (Part 07 and the rules of this part).

## Open questions

- Decision for the main agent: keep 550 km as our own value, or use 480 km at 53°, which is licensed and near the measured 463 to 471 km. Both work with the same positions; numbers for both are in `latency.json`.
- The engine allows 15° at ground stations (`calculations.md`). The only limit we found for gateways outside the polar regions is 25° [fcc-21-48]. After the handover its station sees the satellite at 22.3°. Use 25° and move the station or the second satellite, or keep 15° as an assumption of the illustration.
- Diameter of reflectors, thickness of a flat satellite and the dish inside a small cover were not found in an open source.
- The two figures of the French plan come from a trade journal; the filing was not opened.

## Rejected

- Wikipedia's list of altitudes for the largest low-orbit system: marked as out of date there.
- Pages of makers and launch companies with data sheets of satellites: no longer online (404 or 410).

## Search

Web search was refused, because the shared budget was used up. Refused queries: "FCC filing Starlink second generation satellite dimensions ..."; "geostationary communications satellite dimensions stowed height solar array span ..."; "satellite gateway earth station antenna diameter Ka-band ..."; "in-flight connectivity measurement study LEO GEO aircraft latency ...". Pages were opened directly. These refused automated requests (403): ACM Digital Library, EUDL, Ofcom, fcc.report, General Dynamics, and several airlines. ACM and one airline were each asked a second time for another page before the refusal was noticed; nothing more was sent to them.
