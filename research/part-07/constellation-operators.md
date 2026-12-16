# Who operates the large satellite networks for Internet access?

Checked on 2026-12-16 and 2026-12-17. Values: `data/raw/space/operators.json`, checked by `scripts/part-07/prepare_operators.py`. Source records, named in square brackets: `data/sources/space-operators.json`. Records marked * are in other files of `data/sources/`.

## Result

| Network | Operator | Launched | In orbit | Working | On station | **On screen** | In commercial service |
|---|---|---:|---:|---:|---:|---:|---|
| Starlink | SpaceX, United States | 13,122 | 11,153 | 11,138 | 9,284 | **11,149** | Yes. Number of satellites not published |
| Eutelsat OneWeb | Eutelsat, France | 688 | 686 | 683 | 637 | **683** | Yes. Number not published |
| Amazon Leo | Amazon, United States | 474 | 428 | 428 | 384 | **427** | Not yet: preview with chosen customers |
| Qianfan | Shanghai Spacecom (Spacesail), China | 276 | 276 | 254 | 197 | **274** | No evidence found |
| Guowang | China SatNet, China | 258 | 258 | 258 | 229 | **258** | No service announced |

- *Launched* to *On station*: J. McDowell, 2026-12-14 [mcdowell-starlink-2026-12-14, mcdowell-oneweb-2026-12-14, mcdowell-leo-2026-12-14, mcdowell-qianfan-2026-12-14, mcdowell-guowang-2026-12-14]. One author, one day, one method, so the columns can be compared. He judges "working" and "on station" from the tracks. The operators do not confirm them.
- *On screen*: objects in the CelesTrak copy of 2026-12-16 that the site draws [celestrak-copy-2026-12-16]. Which satellite belongs to which network is decided in `classify_satellites.py`: the name in CelesTrak and the program in GCAT must agree. Use this number beside the dots, and name the population: "listed as active by CelesTrak".
- *In commercial service*: no operator of these five says how many satellites serve customers. The value is null. **Do not fill the gap with another column.**

**One sentence per network for the picture.** Each is derived by us from the same copy that is on screen, and the script tests it.

| Network | Sentence | Behind it |
|---|---|---|
| Starlink | About two of every three active satellites in the public catalogue belong to this network. | 11,149 of 16,963 = 65.7% |
| Eutelsat OneWeb | Twelve planes cross near the poles, each at its own height. | 1,177.8 to 1,221.7 km in steps of 4 km, 87.9° |
| Amazon Leo | Its satellites turn back at 52 degrees north and south. None passes over the poles. | All 427 at 51.9°; 386 of them at 620 to 640 km |
| Qianfan | Every satellite passes almost exactly over the poles. | All 274 at 89.0°; 228 at about 1,069 km |
| Guowang | Two sets: the larger stays within 50 degrees of the equator, the other crosses near the poles. | 198 at 50°, 60 at 86.5°; most at 1,149 or 1,168 km |
| O3b and O3b mPOWER (context) | One ring above the equator, about 8,000 kilometres up. | 30 at 8,066 km, 3 still rising |

## The networks

### Starlink

- **Size.** "over 11,100 Starlink broadband and mobile satellites in Low-Earth Orbit", 2026-09-30 [spacex-10q-2026q3*]. This agrees with both catalogues.
- **On station and not on station.** Of the 11,138 working satellites, 9,284 are in an operational shell. The rest rise, drift, or come down. Some of them may still give service.
- **Height.** 9,106 of the 11,149 fly between 460 and 486 km. The shells are at 43°, 53.2°, 70° and 97.3° [mcdowell-conlist-2026-12-14]. The old height of 550 km is nearly empty: 14 satellites on station at 540 to 572 km.
- **Two systems in one name.** 636 satellites in orbit speak to mobile phones, at about 353 and 359 km. SpaceX counts them apart from broadband.
- **Permission.** 4,408 (first generation, from McDowell's list) and 15,000 (second generation [fcc-26-36*]). The FCC put off a decision on 14,988 more. These are upper limits, not satellites.
- **For whom.** Homes, companies, aircraft, ships, governments. 174 countries, territories and other markets.

### Eutelsat OneWeb

- **Size.** "more than 600" in orbit [eutelsat-renewal-2026-12-07].
- **For whom.** Companies, governments, telephone operators, ships and aircraft, "unlike consumer-focused satellite services" [eutelsat-oneweb-page].
- **Planned.** 669 new satellites, which "progressively replace those reaching the end of their operational lives" [eutelsat-renewal-2026-10-02]. **They are a renewal. Do not add them.** The first 32 flew on 2026-12-07 and are still rising (580 to 610 km on 2026-12-16).
- **Permission.** British licence. Access to the US market was granted in 2017 for 720 satellites in 18 planes [fcc-17-77]. It was built with 12 planes.

### Amazon Leo

- **Name.** Project Kuiper until 2025-11-13 [amazon-leo-name-2025-11-13]. CelesTrak still writes KUIPER.
- **Size.** "over 400 satellites in orbit today" [amazon-leo-blue-origin-2026-12-03]. The missions that Amazon lists add up to 432, plus 40 lost, plus 2 prototypes = 474, the same as McDowell [amazon-leo-updates-2026-12-09].
- **Service.** "testing the service with employees and with select enterprise customers as part of a private preview" [amazon-leo-uzbekistan-2026-09-22]. On 2026-12-03: "preparing to roll out initial service in the coming weeks". **Check again before the part is finished.** An Australian radio telescope detected no signals from these satellites, "consistent with it not yet being operational" [csiro-sniffles-2026], accepted in May 2026.
- **Permission and plan.** First generation 3,236, now 3,232 [fcc-20-102*, ars-fcc-waiver-2026-06-08]. The half-way date of July 2026 was waived; all are due by 2029-07-30. About 4,500 more were approved on 2026-02-10 [cnbc-leo-4500-2026-02-10]. We read reports about both decisions, not the orders.
- **Height.** Planned 590, 610 and 630 km [amazon-leo-faq]. So far only 630 km.

### Qianfan (Thousand Sails)

- **Operator.** 上海垣信卫星科技, in English Shanghai Spacecom Satellite Technology (SSST) or Spacesail [spacenews-measat-2025-02-07].
- **Size.** No present number of the operator. 22 satellites failed and are sinking, 16 of them from the second launch of October 2024.
- **Plan.** 1,296 in the first stage, 648 of them by the end of 2025 [spacenews-qianfan-2024-08-06]. That goal was not reached. The last launch we found was on 2026-11-03 [xinhua-qianfan-2026-11-03]. A filing with the ITU for 36 planes of 36 satellites probably belongs to this network [spacenews-g60-2023-12-29]. More than 15,000 in the end, says the operator [xinhua-telebras-2024-11-21].
- **Service.** In 2024 the operator planned commercial service in Brazil for 2026. We found no report that it began. This is missing evidence, not evidence of no service.

### Guowang

- **Name.** Officially 卫星互联网, "Satellite Internet". Catalogues write HULIANWANG DIGUI. "Guowang" (national network) is the usual name in English.
- **Operator.** China SatNet, founded by the government in 2021. It has no website [ars-guowang-2025-08-20].
- **Plan.** 12,992, filed with the ITU in 2020 [spacenews-guowang-2021]. A filing reserves frequencies. It is not a building plan.
- **Permission.** The ministry says that it gave radio licences in batches, without a number [miit-satellite-internet-2026-11-20].
- **Service.** Officials have not "signaled any intention to market the services to consumers" (August 2025).
- **Signals.** The same radio telescope detected signals from these satellites [csiro-sniffles-2026]. That shows transmitters, not customers.

### Higher orbits, only for comparison

| Network | Satellites | Height | Service |
|---|---|---|---|
| O3b and O3b mPOWER, SES | 20 + 13 [ses-meo-page]. Numbers 11 to 13 were launched on 2026-09-13 [wikipedia-o3b-mpower-2026] | 8,066 km, over the equator | Telephone operators, governments, cruise ships |
| ViaSat-3, Viasat | 3 [viasat-3-page] | 35,786 km | Airlines, ships, governments, broadband customers. F3 serves Asia and the Pacific |
| JUPITER 1, 2, 3, Hughes | 3 [hughes-jupiter-page] | 35,786 km | Homes and companies, the Americas only |

These rows show what height does. SES names the satellites needed for service worldwide: three at 36,000 km, six in medium orbits, thousands in low ones [ses-meo-page]. The last word is a sales argument: OneWeb says that it does it with about 600.

## Why the counts differ

| Network | Counts | Reason |
|---|---|---|
| Starlink | 11,149 on screen, 11,150 in orbit (CelesTrak) | One satellite is marked as not working: catalogue number 57705 |
| Starlink | 11,149 counted, 11,148 drawn | For one satellite (57414) no position can be calculated: `leftOut` in `data/processed/space/orbits.json` |
| Starlink | 11,153 in orbit (McDowell) against 11,150 | Not traced. The lists are two days apart |
| Starlink | 13,122 launched against 13,052 ever catalogued | 20 of the 70 are the V3 satellites that failed to reach orbit. The other 50 are not explained |
| Starlink | 13,122 against 13,182 in another table of McDowell | 58 dummies and 2 other objects |
| OneWeb | 683 against 686 | Three satellites failed. Both sources agree |
| Amazon Leo | 427 against 428 | KUIPER-00158: not working for CelesTrak, working for McDowell |
| Amazon Leo | 474 launched against 434 catalogued | 40 satellites were lost on 2026-11-15 and got no number |
| **Qianfan** | **274 on screen against 254 working** | CelesTrak still lists the 22 failed satellites as active. McDowell's 276 and 254 each hold 2 test satellites that we leave out (DTC and EUHT): 274 - 22 + 2 = 254 |
| Qianfan | 274 against 275 in the CelesTrak group | The group holds one of the two test satellites (EUHT, 100709) |
| Guowang | 258 against 257 in the CelesTrak group | One satellite (101417, launched 2026-11-20) is in the list "active", but not in the group |
| Guowang | 258 against 297 launched | The larger number has the test satellites, and 4 that failed to reach orbit |

So **"active" is not "working"**. For Qianfan the difference is 8 percent.

**Share of Starlink.** 65.7 percent holds for active satellites with public orbits. Other populations give 31 to 69 percent; agent A lists them in `data/processed/space/counts.json`. Never write the share without the population.

## Links between satellites

| Network | In orbit today | Best evidence |
|---|---|---|
| Starlink | **Yes, in use** | Operator: "over 23,000 inter-satellite lasers", 2026-03-31 [spacex-s1a-2026*]. Independent: delays measured in an aircraft fit a path through relays between satellites [asad-ullah-2025*] |
| OneWeb, first generation | **No** | "bent pipe" in a paper with authors from OneWeb [oneweb-bmw-2020]; also [wikipedia-oneweb-2026] |
| OneWeb, 32 new satellites | Unknown | Eutelsat says nothing about it |
| Amazon Leo | Announced for every satellite, not confirmed | 100 Gbps over 1,000 km between two prototypes in 2023, with the plan to equip all [amazon-oisl-2023-12-14]. Use by the present satellites: no evidence |
| Qianfan | Unknown | No statement found |
| Guowang | Unknown | Reports only say that the satellites "can carry" laser terminals |

A picture of light from satellite to satellite is therefore safe for Starlink only. The scene needs no name: "Some networks pass data from satellite to satellite."

## Taiwan

| Network | What is known |
|---|---|
| OneWeb | Sold to companies and the government through Chunghwa Telecom. Agreement 2023 [cht-oneweb-2023-11-22], permission 2025-06-03 [tvbs-oneweb-licence-2025-06], income in 2025 [cht-annual-report-2025-satellite] |
| SES O3b | Chunghwa Telecom holds a licence that includes medium Earth orbit, with SES [cht-annual-report-2025-satellite] |
| Starlink | Not available. The map of SpaceX showed Taiwan as "Coming soon", without a date, on 2026-12-17 [starlink-map-2026-12-17]. Reports of 2023 and 2024 also say that it is not sold there [wikipedia-starlink-taiwan] |
| Amazon Leo, Qianfan, Guowang | No statement found |
| Government | A test programme with 700 terminals planned by the end of 2024, for emergencies. No operator with Chinese owners is admitted [moda-ngso-programme] |

**Satellites above Taiwan do not mean service in Taiwan.** If the scene shows tracks or footprints over the island, say so in the panel.

## Rejected

- "Over 6,750 satellites", "about 550 km" (`starlink.com/technology`): the page of the operator is out of date.
- "About 9,000 Starlink satellites" beside 11,149: the first number is of March 2026 and leaves out the mobile satellites.
- "More than 24,000 lasers" (end of 2025) and "over 23,000" (2026-03-31): both from SpaceX, and they do not fit. We use the filing. Reason not known.
- "Each Starlink satellite has 3 lasers": the report says it only for the type V2 Mini [starlink-progress-2025*].
- Height of OneWeb planes "each 4 km above its neighbour": wrong. The twelve heights are 4 km apart, but neighbouring planes differ by 4 to 24 km.
- `spacesail.com`: not the operator of Qianfan.
- Guowang as a military network: a judgement of others. The operator says nothing.

## What must not be said

- "X satellites in service" for any of the five networks.
- A planned, authorized or filed number beside satellites in orbit without the word for it.
- "Amazon Leo is available", "Qianfan is available", "Guowang is available".
- "Starlink is available in Taiwan", or a connection in Taiwan drawn as a Starlink connection.
- "Third largest network" for Amazon Leo. It is the claim of the operator and depends on what is counted.
- That the number of satellites shows the number of users or the amount of traffic.
- That a filing with the ITU is a permission.

**Often confused:** launched and in orbit; in orbit and working; active and in service; permission and plan; satellites for homes and satellites for phones; line of sight and service.

## Open questions

1. Will Amazon Leo start service before this part is finished? One look at [amazon-leo-updates-2026-12-09] answers it.
2. When Starlink will start in Taiwan. "Coming soon" has no date, and we could not open the site of the regulator.
3. Starlink V3: 52 in orbit, none on station. McDowell's table says 26.5°, the CelesTrak copy about 31°. Not explained, so no V3 shell in our data.
4. Links between the new OneWeb, Qianfan and Guowang satellites.
5. The FCC orders on Amazon Leo of 2026 were not read. The number 4,500 is rounded; McDowell lists 4,504.

## How we searched

Pages opened one by one, listed in the source records. Searches that gave results: "Starlink number of customers satellites December 2026"; "SpaceX prospectus S-1"; "Chunghwa Telecom OneWeb Amazon Leo Taiwan". Further searches were refused because the budget was used up: start of service of Amazon Leo; commercial use of Qianfan (also in Chinese); tests of Guowang; FCC order on the second generation of Amazon Leo. arXiv was searched for OneWeb with "inter-satellite links", "bent-pipe", "measurement" and "latency".

Refused, and not tried again: `sec.gov`, `ncc.gov.tw`, `taiwannews.com.tw` (403), `cnsa.gov.cn` (connection closed). The filings of SpaceX were read in the copies that agent F had already stored. Some SpaceNews articles show only their first lines without an account; only those lines were used.
