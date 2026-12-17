# Internet traffic in 2026

Checked on 2026-12-16 for the claim "In 2026 global Internet traffic is estimated to reach 9.2 zettabytes".

## Result

The claim holds, with one correction to how it is attributed. **ITU does not publish the 9.2 ZB total.** It publishes two estimates, and 9.2 ZB is our sum:

| World, full year 2026 | In the report | ITU workbook |
|---|---|---|
| Fixed broadband | 7.5 ZB | 7,508.8 EB |
| Mobile broadband | 1.7 ZB | 1,732.8 EB |
| Sum (our calculation) | 9.2 ZB | 9,241.6 EB |

Suggested wording: "ITU estimates that fixed and mobile broadband users will generate 7.5 ZB and 1.7 ZB of Internet traffic in 2026, about 9.2 ZB in total (our sum)."

The figures cover a full year. The report does not say so in words, but the workbook's annual traffic per subscription (4,312.9 GB fixed, 199.1 GB mobile) divided by 12 gives the report's monthly figures (359 GB and 16.6 GB).

## Definition

ITU counts open Internet traffic of fixed-broadband and mobile-broadband (3G or later) subscribers, download plus upload, measured at the end-user access point.

- **Included:** Phones and other devices on Wi-Fi count as fixed traffic. The mobile indicator explicitly covers residential and business use; the fixed one does not say.
- **Excluded:** wholesale traffic, walled gardens, IPTV and cable TV, and 2G data.
- **Outside the definition (our reading):** traffic that never reaches an end-user access point, such as data centre to data centre, CDN cache fill and private backbones. Leased lines are not mentioned in the traffic definitions.

The indicators are i135tfb (fixed) and i136mwi (mobile, within the country). The 2026 Handbook appeared on ITU's hub on 2026-12-16; the 2020 edition, in force when the data were collected, has the same definition in substance.

## Uncertainty

**The estimate may move by more than its rounding suggests.** ITU's first estimate for 2025 was cut a year later:

| World, EB | 2024 fixed | 2024 mobile | 2025 fixed | 2025 mobile |
|---|---|---|---|---|
| 2024 edition | 5,965.8 | 1,278.7 | | |
| 2025 edition | 6,246.7 | 1,295.4 | 7,327.3 | 1,502.4 |
| 2026 edition | 5,956.1 | 1,301.4 | 6,606.4 | 1,487.1 |

The 2025 total fell from 8,829.7 to 8,093.5 EB (-8.3%; fixed alone -9.8%). Do not compare 9.2 ZB with the 8.8 ZB implied by the 2025 edition; the like-for-like 2025 value is 8.1 ZB.

- **Nowcast:** the report came out on 2026-11-03. Values for 2026 extrapolate quarterly data where countries publish it, and are modelled elsewhere from subscriptions and Ookla download speeds.
- **Reporting:** 157 of 197 economies (80%) gave official fixed traffic data for 2023 or later, and 164 (83%) gave mobile data. ITU fills the gaps from public sources and models. Official figures "often include estimates".
- **No error range:** ITU gives none, and says its traffic models predict less well than those for other indicators.
- **Possible double counting (our inference, not stated by ITU):** traffic between two end users is seen at both access points. Fixed wireless access over 4G or 5G fits the wording of both indicators.

## Cross-checks

None of these measures the same thing as ITU.

| Source | Figure | Why it differs |
|---|---|---|
| Ericsson, Nov 2026 | 229 EB/month in Q3 2026 with fixed wireless access; about 170 EB/month without it at the forecast's starting point (373 / 2.2) | Covers all mobile network data, and reports a late-year monthly rate. ITU's mobile figure averages 144 EB/month over 2026. |
| Sandvine, 2024 | 33 EB/day, about 12 ZB/year | Multiplies average use in its customers' networks by all subscriptions. Its mobile part (11 EB/day, 4 ZB/year) is about three times ITU's 2024 value. |
| Cisco, 2018 | 4.8 ZB in 2022 (forecast) | Counts all IP traffic and predates the pandemic. ITU now gives 5.35 ZB for 2022. |
| TeleGeography, 2026 | 2,259 Tbit/s international bandwidth | Link capacity across borders, not traffic. Filled all year it would carry 8.9 ZB; the closeness to 9.2 ZB is a coincidence. |

We use ITU because its estimate starts from national statistics. Sandvine's 2024 figure is higher than ITU's for 2026, so treat 9.2 ZB as one defined measure, not the only possible total.

## Derived rates

Run `python3 scripts/data/verify_traffic.py`. Units are decimal (1 ZB = 10^21 bytes, as in the ITU Handbook) and 2026 has 31,536,000 seconds.

| Average over 2026 | 9.2 ZB | 9,241.6 EB |
|---|---|---|
| TB/s | 291.73 | 293.05 |
| GB/s | 291,730.09 | 293,049.21 |
| 1 TB drives filled per second | 291.73 | 293.05 |
| 128 GB drives filled per second | 2,279.14 | 2,289.45 |

Rounding alone allows 9.1 to 9.3 ZB, or 289 to 295 TB/s. On the site, write "about 290 TB per second" or "about 2,300 drives of 128 GB per second". These are yearly averages; peak traffic is higher.

## Licence

The report PDF is CC BY-NC-SA 3.0 IGO. The web chapter and landing page instead say all rights reserved, so cite and quote the PDF. The workbook has no licence statement, so it is cited but not stored here.

- **Placement:** the report asks that it be "appropriately cited", and the licence asks for credit "reasonable to the medium or means". Neither requires a particular place. An information panel is acceptable if it can be opened from where the number appears. A short visible "Source: ITU" beside the number is safer, and is needed in screenshots, videos and share images, where the panel is missing.
- **Panel contents:** ITU, the title and year, the link, the licence link, and a note that the total and per-second rates are our calculations.
- **Limits:** non-commercial use only. An adapted ITU chart or text must carry the same licence. No ITU logo, and no hint of endorsement.
- **Numbers alone:** facts are generally not protected by copyright, so these limits mainly affect ITU's text and charts. This is our reading, not legal advice.

Suggested credit: "ITU, Measuring digital development: Facts and Figures 2026, CC BY-NC-SA 3.0 IGO. Total and rates calculated by How We Connect."

## Sources

Selected sources, locators and the raw values are in `data/sources/internet-traffic.json`, with one exception: the 2026 edition's values for 2024 (5,956.1 and 1,301.4 EB, in the table under [Uncertainty](#uncertainty)) are in no file of the repository and were not rechecked against the workbook. The site does not use them. Short quotes are in `extracts/`. No raw files are stored; these SHA-256 hashes identify the copies read:

- Report PDF: `e3f548de662a22abc5a1d18c36be4d7391c9830a4d97ed87e5c24e5b473c4e88`
- Handbook 2026 PDF: `f03371fd73d535444d9ee563bf3d7e05fabf59e2a492eb05f5759d88e8100ec1`
- Workbook, Nov 2026: `f9a4f91991981105f05f536873ca6b6519a19b3bf57a92ffc4061bdc1dc5e0c7`
- Workbook, Nov 2025: `fd9070eb39b133bd600afa97d088c98ecb07bb730c9861675295c99174d0759a`
- Workbook, Nov 2024: `1944e872a038a2bdc6068546cfd7b584bf856b135c88d388b9bd313011834c07`

Seen only in search results, and not used:

- Ericsson: end-2025 levels of 146 and 203 EB/month, without and with fixed wireless access.
- Nokia, Global Network Traffic Report 2026: 3,789 EB/month by 2035.
- DE-CIX: 79 EB exchanged at its Internet exchanges in 2025.
- AT&T: one exabyte a day on its network.

Read but not used: Progressive Policy Institute, August 2026 (7.94 ZB in 2025), a secondary source.

Search queries, all on 2026-12-16:

- ITU Facts and Figures 2026 Internet traffic fixed broadband 7.5 ZB mobile broadband 1.7 ZB
- ITU Handbook for the Collection of Administrative Data on Telecommunications/ICT "fixed-broadband Internet traffic" i135tfb definition "end users" download upload wholesale IPTV excluded
- ITU "Handbook for the collection of administrative data on telecommunications/ICT" 2026 edition pdf Internet traffic indicator definition
- ITU hub publication "Handbook for the collection of administrative data on telecommunications/ICT, 2026 edition"
- ITU "Facts and Figures 2026" Creative Commons licence CC BY-NC-SA 3.0 IGO "Suggested citation" Measuring digital development
- Ericsson Mobility Report November 2026 global mobile network data traffic EB per month total 2026
- TeleGeography 2026 global internet geography international internet traffic average Tbps bandwidth growth
- Cisco Visual Networking Index 2017–2022 global IP traffic zettabytes 4.8 ZB 2022 annual managed IP consumer business definition
- AppLogic Networks Sandvine Global Internet Phenomena Report 2025 OR 2026 total global internet traffic exabytes per day zettabytes estimate

## Not checked

- ITU's interactive charts (Tableau); the workbook was used instead.
- The full Ericsson PDF, which refused scripted download, and its methodology.
- The share of 2026 traffic volume that rests on modelled countries; ITU does not publish it.
