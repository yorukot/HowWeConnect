# Who and what is connected: people, machines, their traffic, and AI

Checked on 2026-12-16. Published values are in `data/raw/machines/connected.json`, source records in `data/sources/machines-connected.json`. "Our calculation" marks everything the sources do not print.

## Result

| Question | Best answer | Kind | Source |
|---|---|---|---|
| People online, 2026 | 6.3 billion, 76% of the world | Estimate | ITU, Facts and Figures 2026 |
| People offline, 2026 | 2 billion | Estimate | The same |
| Split that matters most | 93% online in high-income countries, 32% in low-income countries | Estimate | The same |
| Phones and machines on mobile networks, December 2026 | 9.04 billion mobile subscriptions and about 5.0 billion machine connections | Estimate | Ericsson |
| Connected things of all kinds, end of 2026 | 23.8 or 26.7 billion | Model | IoT Analytics, Ericsson |
| Data carried by machines with a SIM card | Belgium 2024: 0.28% of mobile data, from 40% of the SIM cards | Measured, shares are our calculation | BIPT |
| Data caused by AI apps | 0.31% of mobile data in one operator's network | Measured for one week | Ericsson |
| Use of AI tools | 32.7% of people aged 16 to 74 in the EU, 2025 | Survey | Eurostat |

**There are many machines and they send little data.** Both measurements I found say so: Belgium's regulator and Sandvine. There is no world figure for the traffic of machines, and none for the traffic of AI.

## 1. People

| ITU, 2026 | Online, million | Online, share | Offline, million (our calculation) | Share of everyone offline |
|---|---|---|---|---|
| World | 6,303.6 | 76.3% | about 1,960 | |
| High income | 1,321.5 | 93.2% | about 96 | 5% |
| Upper middle income | 2,735.8 | 88.4% | about 359 | 18% |
| Lower middle income | 1,995.1 | 67.3% | about 969 | 50% |
| Low income | 251.2 | 32.3% | about 527 | 27% |

Urban 82%, rural 63%. I prefer the income groups: the gap is wider, and ITU changed its urban and rural classification in this edition.

**Definition of "using".** A person who used the Internet in the last three months, from any place, on any device (ITU manual, indicator HH7). One use is enough. It says nothing about quality, price or skill.

**Check against the UN.** World Population Prospects 2024 projects 8,300.7 million people for mid-2026. 6,303.6 million is 75.9% of that, and 1,997 million are left. ITU's number and share imply 8,262 million. Both readings round to 76% and 2 billion. ITU does not print its population figure.

**Quality of the estimate**

- All 2026 values are nowcasts. Only 94 of 197 economies (48%) gave survey data for 2023 or later; ITU models the rest.
- Surveys rarely include children under five. ITU asks readers to treat the total "with caution".
- ITU raised its 2025 value from 6,047 to 6,068 million a year later.
- **Do not compare editions by income group.** For 2025, low-income countries were at 23% in the old edition and 29.3% in the new one, because of revisions and a new country grouping.

**Signal is not the main barrier** (our calculation). 96.6% of people live within reach of 3G or better, so at most 3.4% of the world is offline for lack of it. The other 20 or more of the 24 offline in every 100 live where there is a signal.

## 2. Devices: people's and machines'

### Is there one source with both on the same basis?

**For mobile networks, yes: Ericsson. For all devices, no current one.** Nobody publishes a current count of phones, computers, tablets and machines together. Two older tables did:

| Source | All devices | Machines | Why not used |
|---|---|---|---|
| IoT Analytics, 2020 | 21.7 billion | 11.7 billion, 54% | Six years old. The publisher has since cut 11.7 to 11.3 |
| Cisco, forecast for 2023 | 29.3 billion | 14.7 billion, 50% | Forecast made in early 2020; no later edition found |

### Mobile networks

| | Phones and other personal subscriptions | Machines | Machines, share |
|---|---|---|---|
| World, December 2026, Ericsson estimate | 9.04 billion | 5.0 billion | 36% (our calculation) |
| China, end of 2025, ministry count | 1.827 billion | 2.888 billion | 61.3% (printed by the ministry) |
| China, end of October 2026, ministry count | 1.854 billion | 3.118 billion | 63% (our calculation) |
| Germany, end of 2025, regulator count | 106.4 million | 86.1 million | 45% (our calculation) |
| Belgium, end of 2024, regulator count | 12.71 million | 8.54 million | 40% (our calculation) |

**Is the machine count already inside Ericsson's 9.04 billion?** The report does not say. Two checks show that it is not:

1. Smartphones (7,740 million) and mobile PCs, tablets and routers (360 million) leave only 940 million for everything else, including simple phones. 5.0 billion machines cannot fit.
2. Ericsson gives China 1,860 million subscriptions. The ministry counts 1,854 million phone users and 3,118 million machines.

Some old 2G machine connections may still be inside the 9.04 billion (the report mentions them on p. 4). Even if all 940 million were machines counted twice, the share would be 38% instead of 36%.

**China shapes the world figure.** Its 3.1 billion are more than half of all cellular machines. Outside China the share would be near one fifth. This mixes two sources and is only a guide.

**Subscriptions are not people.** Many people have two, some share one, and unused ones stay on the books. Data-only cards for tablets and routers are included.

### All connected things

| | Counts | End of 2025 | End of 2026 |
|---|---|---|---|
| IoT Analytics | Active devices or gateways over any technology. Without phones, computers, fixed phones, consumer tablets | 21.0 billion | 23.8 billion (forecast) |
| Ericsson | Short-range 21.3 plus wide-area 5.4. No list of devices | not read | 26.7 billion |

- Both are models. The gap of 12% is a fair sign of how uncertain they are.
- For 8.34 billion people at the end of 2026 that is 2.9 or 3.2 things each: **about three per person** (our calculation). Both sources give the same rounded answer.
- For cellular machines they agree well: 4.7 billion at the end of 2025 (IoT Analytics), about 5 billion a year later (Ericsson).
- "Connected" is wider than "on the Internet". IoT Analytics counts 5.1 billion Bluetooth devices. Many of them reach the Internet through another device or not at all (our remark).
- "Thing" is wider than "talks without a person". Smart TVs and speakers are in.

## 3. Traffic of machines

### Measured: Belgium, 2024

The only open measurement I found that sets all machine SIM cards against all others.

| BIPT, Belgium, 2024 | Machines (M2M) | Other SIM cards | Machines, share (our calculation) |
|---|---|---|---|
| SIM cards, end of year | 8.54 million | 12.71 million | 40% |
| Data in the year | 3.72 million GB | 1,318 million GB | 0.28% |
| Per card and month (our calculation) | about 36 MB | about 8.6 GB | more than 200 times less |

- **Uncertainty.** The 2025 edition cut the 2024 count of IoT connections by 7%. With the same cut the SIM share would be 38%, and the ratio per card stays above 200. That edition prints no new M2M traffic.
- **Scope.** One country, mobile networks only. Cameras, TVs and speakers on home Wi-Fi are missing.
- The regulator prints 9.7 GB a month for cards that actively use data. Our 8.6 GB spreads the data over all cards.

### World: not reported

Ericsson's table of mobile traffic for December 2026 has 173 EB a month. Smartphones (170), mobile PCs and routers (1.6) and tablets (1.4) already add up to it. IoT has no row and no remark. **That is a missing value, not a zero.**

### Sandvine: what the rows cover and miss

| Share, 2023 | Fixed, down | Fixed, up | Mobile, down | Mobile, up |
|---|---|---|---|---|
| IoT (app category) | 0.03%, 4 MB | 1%, 15 MB | 0.02%, 238 KB | 0.2%, 234 KB |
| Machine to Machine (content category) | 0.01%, 2 MB | 0.06%, 731 KB | 0.00%, 68 KB | 0.03%, 33 KB |

Volumes are per subscriber per day. Downstream is in `data/raw/traffic-mix/sandvine-gipr-2024.json`; the upstream tables (12 to 15, p. 15) were not transcribed there before.

- **Cover:** traffic of applications that the vendor recognises and files under IoT. Its examples are Nest, Alexa, EasyN cameras, Siri, Arlo and Tesla (Tables 9 and 10). Neither row is defined.
- **Not purely machines:** Siri runs mostly on phones and computers (our remark).
- **Miss:** smart TVs, game consoles, updates and backups, which fall into other rows. The report measures households and phone users, and does not say whether machines with their own SIM card are in the sample.
- **Two classifications of the same traffic.** Never add the two rows.
- **Direction matters.** On fixed networks IoT sends almost four times what it receives. Downloads alone understate it. Both directions together are about 0.12% of fixed traffic (our calculation: 19 MB of 15.7 GB).

Against that, on-demand streaming is 54% of fixed downloads: 7.9 GB a day against 4 MB.

### Other leads

Germany and Hungary count M2M cards without their traffic. Finland's regulator leaves M2M traffic out of its statistic (search result only). Cisco says only that M2M traffic "has been less" than that of phones, TVs and PCs.

## 4. AI

### Traffic

- **Ericsson, November 2026:** 29 generative AI apps made 0.31% of mobile data traffic in one operator's network, up from about 0.06% 18 months earlier. Data of one week, operator and country not named. Ericsson warns that the growth "should not be assumed to apply across all service providers". AI inside search, social networks or office software is not counted. Uploads are 30% of AI traffic, against about 10% of all mobile traffic.
- **AppLogic, 2026:** AI traffic grew 90% on fixed and 80% on mobile networks, without a base or a period. Not usable. See `research/part-02/classifications.md`.
- **Nothing solid exists** for AI's share of world traffic, for fixed networks, or for traffic between data centres. ITU's 9.2 ZB does not cover the last one at all, as it counts traffic at the end user.

### People

- **Eurostat, 2025:** 32.7% of people aged 16 to 74 in the EU used generative AI tools in the last three months; 34.8% of Internet users. Official survey, about 330,000 people. **The only figure I would show.**
- **OpenAI, end of July 2025:** more than 700 million weekly users of ChatGPT's consumer plans. The method is stated: accounts, plus browsers of people who are not logged in. The authors expect this to exceed the number of people.
- **OpenAI, 27 February 2026:** more than 900 million weekly users. No method. Not used. I did not look for a later claim.
- **Microsoft, AI User Share:** published method, based on its own telemetry. Its report page showed no values to the tools I used, so nothing is recorded.
- **No world survey** of AI use was found. Company counts cannot be added, because people use several assistants.

## 5. Three facts that work as pictures

1. **100 people: 76 online, 24 offline (ITU, 2026).** One source, one denominator, whole numbers, and the same result with the UN population. A second step can place the 24: about 12 live in lower-middle-income countries, 7 in low-income, 4 in upper-middle-income and 1 in high-income ones (our calculation, largest remainder).
2. **100 connections on the world's mobile networks: 64 phones and other personal subscriptions, 36 machines (Ericsson, December 2026).** One source, one date, one kind of network. The sum is ours. The printed values give 35.6. Ericsson expects machines to "surpass" 5 billion, so 36 is the right whole number. Measured counts in China, Germany and Belgium show that shares of 40 to 60% are real.
3. **Belgium: 100 SIM cards, 40 in machines; 1,000 drives of mobile data, 3 from machines (BIPT, 2024).** One regulator, one year, both parts measured. Use 1,000 drives: in a group of 100 the machines would fill less than a third of one drive. Name the country.

Facts 2 and 3 belong to different populations. Return to neutral objects between them, as Part 02 does.

Reserve: "about three connected things for every person on Earth", if it is labelled as a model.

## What must not be said

- "Most devices on the Internet are machines", with a current percentage. No current source has both on one basis.
- "Machines are 0.28% of Internet traffic", or the same for 0.03%. One is Belgium's mobile networks, the other a vendor's list of smart home apps.
- "Machines" as "bots". These are meters, cars, cameras and TVs. Automated web requests come from servers and are a different topic (`data/raw/machines/bots.json`).
- "9 billion phones" or "9 billion people". They are subscriptions.
- "2 billion people have no access". They did not use the Internet; most live where there is a signal.
- "AI is 0.31% of Internet traffic", or "a third of the world uses AI".
- Any product of these shares with 9.2 ZB.

## Calculations

| Result | Formula |
|---|---|
| Offline, by group | online ÷ share − online, with ITU's one-decimal values. Groups add up to 1,951 million |
| Offline, UN population | 8,300.7 − 6,303.6 = 1,997 million |
| Machines on mobile networks, world | 5.0 ÷ (9.04 + 5.0) = 35.6%. Rounding: 35.4 to 35.9 |
| China, October 2026 | 3.118 ÷ (3.118 + 1.854) = 62.7% |
| Germany | 86.1 ÷ (86.1 + 106.4) = 44.7% |
| Belgium, cards | 8.54 ÷ (8.54 + 12.71) = 40.2% |
| Belgium, data | 3.72 ÷ (3.72 + 1,318) = 0.281% |
| Belgium, per card | 3.72 ÷ 8.54 ÷ 12 = 0.0363 GB; 1,318 ÷ 12.71 ÷ 12 = 8.64 GB; ratio 238. With average instead of year-end cards about 220 |
| Outside China | (5.0 − 3.1) ÷ (5.0 − 3.1 + 9.04 − 1.86) = 21% |
| Things per person | 23.8 ÷ 8.335 = 2.86; 26.7 ÷ 8.335 = 3.20 |

## Rejected or not reachable

| Source | Reason |
|---|---|
| GSMA (Mobile Economy, State of Mobile Internet Connectivity) | HTTP 403 |
| Nokia Global Network Traffic Report, OECD broadband statistics, Ofcom data | HTTP 403 |
| PTS (Nordic and Baltic M2M statistics) | Blocks automated access |
| Statista, Analysys Mason, Transforma Insights | Paid, or copies of others |
| Full IoT Analytics report | Sold; only the open article was read |

## Retrieval

Downloads are in `.work/part-03/connected/` and are not stored in the archive. Download with `curl -L -o <file> <url>`; addresses are in the source records. SHA-256:

- ITU report 2026: `e3f548de662a22abc5a1d18c36be4d7391c9830a4d97ed87e5c24e5b473c4e88`
- ITU workbook, Nov 2026: `f9a4f91991981105f05f536873ca6b6519a19b3bf57a92ffc4061bdc1dc5e0c7`
- ITU workbook, Nov 2025: `fd9070eb39b133bd600afa97d088c98ecb07bb730c9861675295c99174d0759a`
- ITU household manual 2020: `7b30c0209b094f673a6d76e91ecdb6b013b1f33ccac143c3c244d619bde5eeb7`
- ITU handbook 2026: `f03371fd73d535444d9ee563bf3d7e05fabf59e2a492eb05f5759d88e8100ec1`
- UN population file: `286ac36bb1415e2e1ade03acfef0a29f0e4c087e2f78e38c48f50c5df89082bc`
- Ericsson Mobility Report, Nov 2026: `09259b5afa647da8e853bebd8de516db10833d8111b6f364d9a0bdb4a9fcb5de`
- BIPT 2024 (French): `a1966094ad3a793d5c962c14173181ac6b3c12394b0bb08f96033849c2c6c290`
- BIPT 2025 (Dutch): `64f400b4d53506b41977327c6ce16723f7de6c6b1c2cb330d59eb09d33136b41`
- Bundesnetzagentur report 2025: `7bb114b903f44d264720de3ead4a4cbe645301761a225345568fd8c1f9d9fe6e`
- Bundesnetzagentur workbook: `08cad2f3bc1d0d88650a459121e3f5b7471d6dc1e60f181d54453551c22bab43`
- Sandvine 2024: `57008c67ab6df118664d41df024fa90b25c4678a4f33a125b18348490ddedcf3`
- ChatGPT paper: `520987fffd87b88ce3866ef9139f90f1a270cf522c1bd96f6f52745feb457a6e`
- Eurostat response: `3cc947a92231789cd7765f2c031992fb88f9957979c24d9a105b5176286df3a8`

**Ericsson.** The server answers `curl` with HTTP 403 but served the PDF to the research tool's page reader. No header was changed. The IoT table stands only on the web page. I read it through the same tool twice, with the same values.

**China.** The ministry's site answers with HTTP 403. The 2025 communiqué and the October 2026 release were read in reprints, the 2024 communiqué on the government's own site.

Page images were checked for BIPT pp. 42, 50 and 51 and Sandvine pp. 13 and 15. Other PDF values come from the text layer.

Search queries, all on 2026-12-16:

- ITU Facts and Figures 2026 individuals using the Internet billion percent offline income group
- Ericsson Mobility Report November 2026 IoT connections forecast short-range IoT wide-area cellular IoT smartphones billion table
- Ericsson Mobility Report November 2026 key figures table "smartphone subscriptions" "mobile PC, tablet" million 2025 2026 2032 worldwide
- UN World Population Prospects 2026 revision world population 2026 billion released July 2026
- IoT Analytics State of IoT 2026 number of connected IoT devices billion 2025 2026 forecast 2030 definition excludes smartphones PCs
- 工信部 2026年 通信业经济运行情况 蜂窝物联网终端用户 亿户 移动电话用户 占移动网终端连接数 比重
- regulator statistics M2M SIM cards data traffic volume share of mobile data traffic "M2M" petabytes annual report telecommunications market 2025
- BIPT statistical report electronic communications market 2025 M2M SIM cards mobile data traffic M2M share of total mobile data GB
- ANCOM OR Traficom OR Nkom OR UKE OR ANACOM report M2M data traffic volume "M2M" SIM cards mobile data traffic PB compared handset traffic 2025 statistics
- 工业和信息化部 2025年通信业统计公报 移动物联网终端用户 占移动网终端连接数比重 移动电话用户 亿户 物联网 流量

## Not checked

- **Searches cut short.** The shared search budget ran out twice. Searches on AI users, on Microsoft's report and on Ericsson's AI traffic did not run; known addresses were opened directly instead. Newer AI figures may exist.
- Other regulators that measure M2M traffic. Belgium was found by search, not by a survey of all regulators.
- Ericsson's interactive Mobility Visualizer.
- Licence of the UN population file. No statement was seen.
- BIPT's terms allow free use with the source but also say "strictly personal". Ask BIPT before reusing more than figures.
