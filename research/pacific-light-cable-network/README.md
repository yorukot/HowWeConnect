# Pacific Light Cable Network (PLCN)

Checked on 2026-12-16. Values: `data/raw/ocean/pacific-light.json`. Source records with quotations, named in [brackets]: `data/sources/ocean-pacific-light.json`. The quotations in the source records were compared with the text of the documents by script, ignoring spaces.

## Result

- **Real and, as far as published, in service.** The part to Taiwan has worked since spring 2020, not since 2022. An earthquake damaged the cable in December 2025. It is not in the Taiwanese list of faults of 2026-12-15.
- **No document opened gives the length of fiber, or of cable, between Toucheng and California.** The documents only give limits: more than 10,916 km (our calculation, shortest line over the Earth) and less than 12,499 km (our calculation from two published lengths).
- **12,000 km must be called an example on the screen**, not only in the panel, because the pulse runs along the line of this cable. It lies between the two limits, so "about 60 milliseconds" is also the right size for the real cable (54.6 to 62.5 ms at 200,000 km/s).
- **24 Tbit/s is the design capacity of one fiber pair, as a minimum.** Between Taiwan and the United States exactly one pair is licensed. It belongs to Google.
- Do not show 144 Tbit/s, 120 Tbit/s or "13,000 km to the United States". These belong to a connection to Hong Kong that was never licensed.

## Name, owners, history

| Date | What | Source |
|---|---|---|
| 2016-10-13 | Google announces a cable Los Angeles to Hong Kong with Facebook, Pacific Light Data Communication (PLDC) and TE SubCom: "12,800 km of fiber", "120 Tbps", planned for 2018 | [google-plcn-2016] |
| 2017-04-21 | First application in the United States, with Hong Kong, Taiwan and the Philippines | [fcc-da-20-651] p. 1 |
| 2017-12-04 | The Chinese group Dr. Peng takes 93 percent of the parent of PLDC | [fcc-scl-00208s-2018] p. 2 |
| 2018-03-23 | PLDC announces the landing in Hong Kong, service planned for the second quarter of 2019 | [pldc-landing-2018] |
| 2020-04-08 | Permission for commercial operation between the United States and Taiwan only, extended until the license | [fcc-da-21-1128] p. 2 |
| 2020-05 | Branch to Taiwan passes the Taiwanese inspection and is put into use: 「已於2020年5月通過NCC技術審驗並啟用」 | [moda-plan-2022] p. 16 |
| 2020-06-17 | United States agencies advise against Hong Kong and PLDC | [fcc-da-20-651] p. 2 |
| 2020-08-27 | Application withdrawn; new one without Hong Kong and without PLDC | [fcc-scl-00283ns-2020] p. 2 |
| 2022-01-26 | License SCL-LIC-20200827-00038, published 2022-02-11 | [fcc-da-22-141] |
| 2025-12 | Fault in the sea northeast of Taiwan, one of six cables hit by submarine landslides after an earthquake. Repair expected for January to February 2026 at the earliest | [moda-damage-report-2025] pp. 8 and 9, [moda-press-2025-12-29] |
| 2025-12-31 | On the list of valid United States licenses | [fcc-da-26-197-licenses] |
| 2026-12-15 | Not among the seven cables with a fault | [moda-cable-faults-2026-12-15] |

**Owners (2022)** [fcc-da-22-141] p. 3. Companies of Google: Fiber Pair 2 of the trunk and the branch to Taiwan. Companies of Meta: Fiber Pair 1 and the branch to the Philippines. PLDC: Fiber Pairs 3 to 6, which "will not be operational". So "the cable of Google and Meta" is not correct; "used by Google and Meta" is. The Taiwanese plan says that Google built the branch together with Chunghwa Telecom; the FCC names only Google companies as its owners.

**Landings.** Licensed: Los Angeles (El Segundo), Toucheng, Baler. In service to Taiwan. For Baler no operator's statement of service was found: say "licensed". Hong Kong: built, then disconnected. San Fernando, Philippines: in the first plan, not in the license.

## Lengths

| Published | What it measures | What it does not measure |
|---|---|---|
| about 11,806 km | Main trunk: Los Angeles to **Branching Unit 2**, where the branch to the **Philippines** leaves [fcc-da-22-141] p. 3 | The system. The way to Taiwan |
| about 693 km | Branch: landing station in Toucheng to Branching Unit 1 on the trunk | The way to Taiwan |
| about 678 km | Branch: landing station in Baler to Branching Unit 2 | |
| about 12,971 km | Original connection Hong Kong to Los Angeles, "PoP – PoP", so with parts on land [pldc-site] | Anything in service today |
| 12,800 km | The same connection in the plan of 2016 [google-plcn-2016] | Anything in service today |

"About 13,000 km" in most descriptions is the original connection to Hong Kong. The three licensed sections together make 13,177 km (our sum), which also rounds to 13,000. That is a coincidence. Only the second meaning fits today: "about 13,000 km of cable in all its sections".

```
California ------------- trunk 11,806 km ------------- BU 1 ---- ? ---- BU 2 - - (Hong Kong, cut off)
                                                        |                 |
                                                     693 km            678 km
                                                     Toucheng           Baler
```

- "Two branching units off the Main Trunk, Branching Unit 1 and Branching Unit 2, connect PLCN's Main Trunk to Taiwan and the Philippines, respectively." Branching Unit 2 is "the operational endpoint" [fcc-da-22-141] p. 3.
- Branching Unit 1 therefore lies somewhere before the end of the 11,806 km. Its place and its distance are in none of the documents opened.
- 11,806 + 693 = 12,499 km is an **upper limit**: it contains the piece of trunk between the two units. For Baler the same addition is right: 12,484 km.
- The lengths are lengths of cable, "approximately". The documents do not speak of fiber length and do not say how much lies on land.
- For comparison of size: TPU, another cable between Taiwan and California, has 12,500 km + 320 km = 12,820 km, and there the addition is allowed [fcc-da-25-179-tpu] p. 2. So 12,000 km is a fair example for the whole ocean.

## Capacity

Exact words of the license, p. 3: "two operating fiber pairs between the United States and Branching Unit 2, Fiber Pair 1 and Fiber Pair 2, with **a design capacity of a minimum of 24 Terra bits per second (Tbps) per fiber pair**. Four other fiber pairs in the Main Trunk will not be operational." The application of 2020 adds "using current technology" [fcc-scl-00283ns-2020] p. 2.

| Section | Pairs built | Pairs that may operate | Design capacity of one pair |
|---|---:|---:|---|
| Main trunk | 6 | 2 | at least 24 Tbit/s |
| Branch to Taiwan | 2 | 2, on one pair of the trunk | about 24 Tbit/s (2020: at least) |
| Branch to the Philippines | 2 | 2, on one pair of the trunk | about 24 Tbit/s (2020: at least) |

- **Where the figure comes from:** 240 wavelengths of 100 Gbit/s each on one pair, in two bands (C and L) [pldc-landing-2018], [pldc-site]. 240 x 100 Gbit/s = 24 Tbit/s.
- **Definition.** In 2025 the FCC defined design capacity as "the maximum theoretical capacity on the submarine cable regardless of equipment currently used" and, apart from it, available capacity as "all of the capacity (both lit and unlit capacity) based on equipment currently used" [fcc-25-49-definitions] pp. 95 and 96. The PLCN figure is older and is a minimum with the technology of 2020. It is neither the equipped nor the used capacity.
- **Later figures:** none found for the cable of today.
- **Lit pairs:** Fiber Pair 2, United States to Taiwan, in commercial operation since 2020 (Google). Fiber Pair 1 (Meta): licensed, service not confirmed. Pairs 3 to 6: not operated. Who uses how much is not published.
- **Direction.** The PLCN documents do not say "in each direction". The panel should leave this to the general source on fiber pairs (transmission capacity report).

Arithmetic for one pair: 24 / 8 = 3 TB a second, 180 TB a minute, 10.8 PB an hour, 259.2 PB a day.

## Terms

| Term | Meaning | For the visitor |
|---|---|---|
| Landing station | Building, usually near the landing point, with the equipment of the cable and of the networks on land [itu-t-g972-2024] 1007 | Yes, on the screen |
| Fiber pair | Two fibers that work together | Yes, with the capacity |
| Main trunk, branch | The common cable and the cables that leave it. Words of the FCC for PLCN | Panel only |
| Branching unit | Device on the seabed that joins more than two sections [itu-t-g972-2024] 1022 | Panel only |
| Beach manhole | "Concrete vault at the top of the beach landing point used to accommodate the beach joint" [icpc-glossary] | Panel only. Not a word of the PLCN documents |
| Segment S1.1.1, S2 and so on | Numbers of the application | No |

## What can be said about a landing

General, true for most cables, with nothing about the real place:

> Near the coast the cable has steel armor and is commonly buried in the seabed. At the top of the beach it is joined to a cable on land, usually in a concrete chamber. From there the land cable runs to the landing station.

Evidence: burial "commonly" from the coast to about 1,000 to 1,500 m of water [icpc-unep-2009] PDF p. 25; tidal zones crossed with a plough, in narrow trenches or in drilled conduits, PDF pp. 35 and 37; armor at the shore end and beach manhole [icpc-glossary]; joint between submarine and land cable [itu-t-g972-2024] 1006; wet and dry segment [fcc-25-49-definitions] note 257. The station need not stand at the beach: the same order speaks of equipment further inland.

For the picture: no cable lying open on the sand. A plain cover at the top of the beach is enough. Nothing is published about how PLCN itself crosses the beach. The FCC keeps exact positions near the shore "withheld from public inspection" [fcc-25-49-definitions] p. 159. This supports our rule: the town and no more.

## Check of the specification

### Step 01

| Specification | Verdict | Wording or change |
|---|---|---|
| "The answer lies beneath the ocean." | Correct | Keep |
| Labels "Pacific Light Cable Network", "PLCN" | Correct | Keep |
| Labels Taipei, Toucheng, Los Angeles | Correct. The FCC itself writes "Los Angeles (El Segundo)" | Keep. The cable line starts in Toucheng; Taipei is a city, not a landing |
| One line from Taiwan to the United States | A simplification | Keep. Panel: the branch to the Philippines and the branching units are left out |
| "Our journey continues in Toucheng, on Taiwan's northeastern coast." | Correct | Keep |
| 7.1: "a total project length of approximately 13,000 kilometers" | Outdated meaning | Do not show. If needed: "about 13,000 km of cable in all its sections" |
| 7.1: trunk 11,806 km, branch 693 km, do not add | Correct, but the trunk ends at the unit for the **Philippines** | Never put 11,806 km at the line to Taiwan |

### Step 03

| Specification | Verdict | Wording or change |
|---|---|---|
| 8.3.3: the fiber just inspected "extends across an entire ocean" | Correct as an idea | Panel: it is made of many lengths with amplifiers between them. The opened cable is a documented type, not the cable of PLCN, whose construction we did not find published |
| 8.3.4: "Use the verified optical path length where available" | Not available | Use the example |
| "Across 12,000 kilometers of fiber, light needs about 60 milliseconds each way." | Correct, but on this line it reads as the length of PLCN | Change: **"Take 12,000 kilometers of fiber as an example. Light crosses it in about 60 milliseconds."** Beside the line: **"Example: 12,000 km of fiber"** |
| "But how much data can travel through a cable at once?" | Good question, but the figure that follows is for one pair | Keep, and answer with the pair |
| "Multiple signals can travel through the same fiber at the same time." | Correct. PLCN was planned with 240 wavelengths on a pair | Keep. Panel: we draw a few of them |
| Several fiber pairs are revealed | With PLCN: six built, two may be used, one of them to Taiwan | Show pairs as a general idea, or six with two lit. Never multiply 24 by six |
| "24 Tbps per fiber pair." | Correct as design capacity, "a minimum" | "**At least 24 terabits per second on each pair of fibers**", label "design capacity" |
| "At 24 terabits per second, that's enough capacity to transfer three terabytes every second." | Arithmetic correct, subject missing | "**At that rate, one pair of fibers could carry three terabytes every second.**" |
| "Enough to fill three 1 TB drives every second." | Correct as a theoretical comparison | Keep |

Text for the panel: "The exact length of the fiber between Toucheng and California is not in the public documents that we read. They describe a trunk of about 11,806 km, which ends where the branch to the Philippines leaves it, and a branch of about 693 km to Taiwan, which leaves the trunk earlier. Together they set a limit of about 12,500 km. The shortest line over the Earth is about 10,900 km. Our 12,000 km is a round example between the two."

## What must not be said

- That PLCN is 12,000, 12,499, 12,500, 11,806 or 13,000 km long between Taiwan and California.
- That PLCN carries 144, 120 or 48 Tbit/s, or that it carries 24 Tbit/s now.
- That it went into service in 2022, or that it connects Hong Kong.
- That it belongs to Google and Meta alone.
- That the visitor's data, or Taiwan's traffic to the United States, uses it. On the way to Taiwan the pair belongs to Google, for its own network or for bulk sale [fcc-da-22-141] p. 4.
- That it has been repaired: we only know that it is no longer listed.
- Anything about the stations in Toucheng and El Segundo beyond the town: address, owner's rooms, equipment, access.

## Corrections to what the project already had

- `data/raw/cables/east-asia-pacific.json`: `lengthKm` 11806 is the main trunk, not the system (sections together: 13,177 km). `readyForService` "2022" is the license; service to Taiwan began in 2020. The note "licensed and lit" is proven for Taiwan only. The point for Toucheng has the precision "station": the rule for Part 05 is the town. `data/processed/cables-merged.json` carries the same values.
- `.work/part-05/ARCHITECTURE.md` names the course `pacific-light-cable-network-plcn`; in `src/lib/data/network.json` the id is `pacific-light-cable-network`.

These files were not changed.

Update, December 17, 2026: the cable files have since been corrected. In `data/raw/cables/east-asia-pacific.json` and `data/processed/cables-merged.json`, the record has `lengthKm` 13177, `readyForService` "2020" and Toucheng with the precision "town". Its note gives the sum (11,806 km of main trunk, 693 km to Taiwan, 678 km to the Philippines), says that service to Taiwan began in 2020 and that 2022 is the year of the US license, and no longer says "licensed and lit". `.work/part-05/ARCHITECTURE.md` still names the course `pacific-light-cable-network-plcn`; the id in `src/lib/data/network.json` is still `pacific-light-cable-network`.

## Rejected

- Wikipedia, English ("6 fiber pairs … 144Tbps for the entire cable system", "approximately 13000 kilometers") and Chinese ("planned"): state of the first project.
- The sum 12,499 km as a length: see above.
- A place for Branching Unit 1 taken from a map: no public document gives it.
- Statements that only appear in search results, for example that a station in Baler began construction in August 2025: the pages were not opened.
- TeleGeography's page on PLCN: not opened. The figures above come from the regulator.

## Open questions

- Distance between the two branching units. It would give the length to Taiwan. The notice SCL-00204S of 2017-11-01 describes the parts of Segment S1; its text on the FCC server was not found.
- When the repair of 2026 ended.
- Whether Fiber Pair 1 to Baler carries traffic.
- Who owns Fiber Pairs 3 to 6 today.
- What equipment is in use, so the equipped capacity.

## Access and queries

Opened on 2026-12-16: `docs.fcc.gov`, `justice.gov` (one file), `itu.int`, `iscpc.org`, `cloud.google.com`, `pldcglobal.com`, `en.wikipedia.org`. To find the notice of 2017, 31 neighboring document numbers on `docs.fcc.gov` were tried. Pages of the Taiwanese ministry were read in the copies that the cable inventory had retrieved the same day.

Refused and left alone: `fcc.report`, `licensing.fcc.gov` and `www.fcc.gov` (so the exhibits of the applications could not be read), `submarinenetworks.com`, `dict.gov.ph`, `ecfr.gov`. The session's own permission check stopped two batches that contained pages of TeleGeography; nothing from them was used.

Web searches that ran:
- `Pacific Light Cable Network PLCN FCC application SCL-LIC-20170421-00012 "Branching Unit" Taiwan branch kilometers main trunk length design capacity fiber pair`
- `"PLCN" submarine cable FCC public notice SCL-00204S November 1 2017 "Pacific Light" Segment S1 "Branching Unit" kilometers …`
- `Baler Aurora cable landing station Pacific Light Cable Network Luzon Bypass Infrastructure BCDA DICT Meta operational …`
- `FCC public notice January 22 2018 SCL-00208S PLCN "Segment S1" … docs.fcc.gov`

Searches on the repair in 2026 and on the Taiwanese inspection of 2020 were refused because the shared budget was used up.

Shortest line: Vincenty on WGS 84 from 24.86° N, 121.83° E (Toucheng) to 33.919° N, 118.416° W (El Segundo), town points chosen by us.
