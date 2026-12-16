# Optical links between satellites

Checked on 2026-12-16 and 2026-12-17. Values: `data/raw/space/optical.json`. Source records, named in square brackets: `data/sources/space-optical.json`. Records marked * are in `data/sources/remote-satellites.json`.

## Result

**The number is confirmed, for one generation.** "Three links at up to 200 Gbps" is true for the Starlink V2 Mini, launched since 2023. The operator says so on its technology page and in its report for 2024 [starlink-technology, starlink-progress-2024]. No one else has confirmed the rate.

| On screen | Text |
|---|---|
| **Number** | **Three lasers. Up to 200 gigabits per second each, says the operator.** |
| Label beside it | Starlink V2 Mini. Highest rate of one link, not the speed of a user. Source: operator, 2025. |
| Beside every drawn beam | You could not see this light. We draw it to explain. |
| Beside every drawn network | An example. The operator does not publish which satellites are connected. |

Never multiply to 600. See "Five numbers that are not the same".

## Who uses light between satellites

| Network | Evidence | What is known | Source |
|---|---|---|---|
| Starlink | In use. Operator's numbers; delays measured by researchers fit it | Satellites since V1.5 (2021). More than 9,000 lasers in January 2024 | [mohan-2024, advtv-lasers-2024] |
| EDRS (Europe) | In use since 2016 | Two relays in geostationary orbit, 1.8 Gbit/s, up to 45,000 km | [esa-edrs, eoportal-edrs] |
| Project Kuiper, now Amazon Leo | Shown in orbit by two prototypes | 100 Gbit/s over nearly 1,000 km in 2023. "Multiple" terminals on every satellite, number not stated | [amazon-oisl-2023] |
| Laser Starcom (China) | Shown in orbit by two satellites | 400 Gbit/s over 640 km in March 2025 | [ieee-spectrum-2025] |
| LCRD and ILLUMA-T (NASA) | Tested until 2024 | Space station to relay: 1.244 Gbit/s | [nasa-lcrd-2024] |

**Counterexamples**
- Iridium NEXT connects each satellite with four neighbours **by radio** [eoportal-iridium-next]. A link between satellites need not be a laser.
- OneWeb sends everything straight down to a gateway [eoportal-oneweb]. The source names no link between its satellites.
- The first Starlink generation had no lasers [mohan-2024].

History in two lines: first laser data link between satellites in 2001, 50 Mbit/s [esa-silex-2001]. First fast link between two low satellites in 2008, 5.6 Gbit/s over 3,700 to 4,700 km [eoportal-terrasar].

## Generations of one operator: do not mix

| | V1.5 | **V2 Mini (shown)** | V3 |
|---|---|---|---|
| Launched since | 2021 | **2023** | September 2026 |
| Lasers | yes, number not checked | **3, up to 200 Gbit/s each** | 6, 400 Gbit/s each |
| Capacity to users | 24 Gbit/s | **96 Gbit/s** | 1,000 Gbit/s down |
| Source | [mohan-2024, starlink-progress-2024] | **[starlink-technology, starlink-progress-2024]** | [starlink-v3, starlink-updates-2026-10] |

The technology page says "each Starlink satellite". That is too broad. The file names of its drawings say V2 Mini.

## Five numbers that are not the same

| What | Value for V2 Mini | Kind |
|---|---|---|
| Highest rate of one laser link | 200 Gbit/s | Claim of the operator |
| Capacity of one satellite to its users, by radio | 96 Gbit/s | Claim of the operator |
| Capacity of the network | Not treated here; see the work on capacity in this part | – |
| Speed of one user | About 200 **Mbit/s**, median at peak hours, United States, July 2025 | Claim of the operator [starlink-network-update-2025] |
| Data really carried by the lasers | 42 petabytes per day, January 2024 | Claim of the operator, second hand [advtv-lasers-2024] |

- 3 × 200 = 600 is none of these. Data that a satellite passes on comes in by one laser and leaves by another.
- 42 petabytes per day are 3.9 Tbit/s on average. Divided by 9,000 lasers: 0.4 Gbit/s each, or 0.2 percent of 200. Our calculation. It shows how far capacity is from use.
- IEEE Spectrum writes that links in use run at about 100 Gbit/s [ieee-spectrum-2025]. So "up to" must stay in the sentence.
- 200 gigabits (link) and 200 megabits (user) look alike. Never show both close together.

## Distances

- **Published:** up to 2,600 km in the design of Amazon [amazon-oisl-2023]. Record of SpaceX: 5,400 km, until the path came down to 30 km above the ground and broke [advtv-lasers-2024].
- **Calculated:** two satellites at 480 km see each other up to 4,600 km apart, if the line stays 80 km above the ground. At 550 km: 5,000 km, as in [chaudhry-2021].
- **Not published:** the usual distance in the network.
- For the scene, 1,000 to 2,000 km is safe. The straight path then comes down to 462 or 407 km, far above the air.

## How a link is made

1. **Know where to look.** Both satellites know their own place, and that of the partner, from orbit data. Star trackers give the direction.
2. **Search.** One terminal scans in a spiral, until the other sees the light [nasa-mascot-2021].
3. **Lock.** The other one turns and answers. In the test of 2008: less than 25 s [eoportal-terrasar]. Studies use seconds to tens of seconds [chaudhry-2021].
4. **Hold.** A large joint follows slowly. A small, fast mirror follows every tremble. NASA's terminal holds to better than 4 microradian: 4 m at 1,000 km [nasa-mascot-2021].
5. **Aim ahead.** The partner moves while the light travels. The lead is at most about 100 microradian when two satellites fly against each other, and much less for neighbours in one plane. Our calculation.

**Opening.** We measured about 0.08 m in the operator's drawing (±20 percent). A terminal on the open market has the same size: CONDOR Mk3 [mynaric-condor-mk3].

**Wavelength.** Infrared: near 1,550 nm or near 1,064 nm [ccsds-141, carrasco-casado-2020]. The operator does not say which one it uses. Write "infrared" only.

**Width of the beam.** An opening of 0.08 m at 1,550 nm gives a beam about 20 m wide after 1,000 km, 40 m after 2,000 km. Our calculation for a terminal of this size.

**Why nobody sees it from the side.** We see a beam in fog because drops send some light to our eyes. In space there is almost nothing that could do that. And the eye does not see infrared. A sensor sees the light only if it stands in the beam.

**Why the head looks nearly sideways.** A partner at the same height, 2,000 km away, is 8° below the horizontal. At 1,000 km it is 4°.

## Which satellites are connected

**What studies assume.** Four links per satellite: two in its own plane, forward and back, and two to neighbouring planes [chaudhry-2021]. Links in a plane last. Links between planes that cross last for minutes only.

**What fits three lasers.** The grid of four cannot be built with the V2 Mini. Two links in the plane and one to a neighbour plane is a fair example. It is our choice, not a source.

**What is not known**
- Which satellites are connected at a moment, and for how long.
- Which way the data of a user takes. The satellites do not answer a traceroute, so outsiders cannot count the links [mohan-2024].
- When the operator goes through space and when straight to a gateway.
- How many lasers are switched on.

**What can be shown as evidence.** Reunion Island: the users reach gateways that are too far away for one satellite, and the measured delay fits a path over several [mohan-2024]. Similar over the Pacific [asad-ullah-2025*]. Both are conclusions from delays. Nobody saw the links.

**Gateways stay necessary.** A laser link only moves the point where data comes down. Starlink named more than 100 gateway sites in the United States alone in July 2025 [starlink-network-update-2025].

## What must not be said

- "Every satellite has lasers."
- "200 gigabits per second" without "up to" and "says the operator".
- "600 gigabits per satellite", or 200 gigabits as the speed of a user.
- "13,000 links". The report says "bidirectional laser links" on page 30 and "lasers" on page 32. Two lasers make one link.
- "Each satellite is connected to four neighbours", when this model is shown.
- Any real route or real partner. Any line between real satellites needs the word "example".
- That light in space always means less delay. The path, the steps up and down and the gateway decide.

## Rejected

- **"200 Gbps" as a measured value.** Only the operator states it.
- **5.6 Tbit/s peak and "petabit mesh".** Capacity of the network with no definition.
- **V3 as the model.** It is new, few are in orbit, and its sizes are not in our sources.
- **TBIRD, 200 Gbit/s.** A real measurement, but from a satellite to the ground [nasa-tbird-2023].

## Open questions

- Does Amazon Leo use its lasers for customers? Not checked.
- The standard of the Space Development Agency was not read: its site answered twice with an error.
- Two well-known studies (Handley 2018, Bhattacherjee 2019) could not be opened. They are not cited.

Search queries: "Starlink V2 Mini satellite three optical inter-satellite links 200 Gbps", "SpaceX FCC filing Gen2 Starlink satellite dimensions", "Starlink V2 Mini satellite on-orbit image WorldView-3", "Starlink V2 Mini spacecraft layout two solar arrays". Then the shared search budget was used up, and we went on from known addresses and from links in the sources.
