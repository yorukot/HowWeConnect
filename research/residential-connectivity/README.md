# How a home in Taiwan is connected

Checked on 2026-12-16. Values and dimensions are in `data/raw/connectivity/home.json`, source records in `data/sources/connectivity-home.json` (the ids in brackets). "Our calculation" marks what the sources do not print.

Related: [Ethernet and Wi-Fi](../ethernet-and-wifi/README.md) for the terms, plugs, cables and routers. [Fibre access](../fiber-access/README.md) for the way from the street to the flat and for the terminal.

## Result

1. **The arrangement in the story is a documented one.** A manual that Chunghwa Telecom publishes for its customers shows it: terminal, Ethernet cable, Wi-Fi router, Ethernet cable, PC; laptop and phone on Wi-Fi [cht-wx3400-manual].
2. **Almost two thirds of fixed broadband accounts in Taiwan are FTTx**: 63.9% in October 2026 (our calculation from the regulator's counts). FTTx is not the same as fibre to the home.
3. **Terminal and router can be two devices or one.** Both exist in Taiwan, sometimes in the same flat.
4. **Where the devices stand is our assumption.** No source gives the usual place in a Taiwanese flat.

## Kinds of line

National Communications Commission (NCC), dataset 7164, row 115/10 (October 2026) [ncc-broadband-accounts]. Homes and businesses together.

| Kind | Accounts | Share (our calculation) |
|---|---|---|
| FTTx | 4,773,033 | 63.9% |
| Cable modem | 2,503,325 | 33.5% |
| ADSL | 195,019 | 2.6% |
| Leased line | 1,224 | 0.02% |
| All fixed accounts | 7,472,601 | |

A year earlier, FTTx had 63.3%. The share is nearly stable because cable modems grow too.

**Why FTTx is not fibre to the home.** The file does not define the word. Chunghwa Telecom had 3.93 million FTTx subscribers at the end of 2025 [cht-annual-report-2025]. Its service runs on fibre to a street cabinet, a community, a building or a home, and then on Ethernet or VDSL, which uses copper [cht-hinet-light]. I found no current split for Taiwan.

**"Fibre" in advertising is wider still.** The cable operator Kbro sells "fibre Internet" over a mix of fibre and coaxial cable, and fibre to the home as a second product [kbro-fibre-offer].

**A different measure.** In TWNIC's survey of 2026, 74.56% of respondents aged 18 or older said that they can use fixed broadband at home [twnic-2026]. That counts people, not lines. Do not combine it with the table.

## One device or two

| Arrangement | Evidence in Taiwan |
|---|---|
| Two devices | Chunghwa Telecom: the first Wi-Fi access point must be wired to the modem [cht-hinet-faq]. Its guide for customers draws both [cht-home-guide] |
| One device | Kbro: the modem has Wi-Fi built in [kbro-wifi-modem] |
| Both at once | The terminal in Chunghwa Telecom's guide has lamps for 2.4G and 5G, so it has Wi-Fi itself, and a second device stands beside it [cht-home-guide] |

How many homes have which arrangement is not published.

## Arrangement for the scene

| Item | Choice | Basis |
|---|---|---|
| Order | Fibre, terminal, Ethernet cable, router, Ethernet cable, computer | Source [cht-wx3400-manual] |
| Ports | Terminal LAN (yellow) to router WAN (blue); router LAN (yellow) to computer | Source [cht-wx3400-manual] |
| Router | High, central, near open doors, 5 to 10 cm free behind the vents | Source [cht-wg620443-manual] |
| Terminal | On a low cabinet near the entrance or in the living room, beside a power socket | Assumption |
| Fibre | White flat cable from the in-flat wiring box or the wall, in wide bends | Box: source [building-rule-2021]. Route: assumption |
| Cable to the desk | Along the skirting, up behind the desk, 5 to 10 m | Assumption |

Terminal and router each need a power adapter and a socket. Without them the scene is wrong.

## Devices on the desk

Width × depth × height in mm. The sizes come from data sheets; the models stay generic.

| Object | Size | Source |
|---|---|---|
| Laptop, 14 inch | 315.9 × 223.7 × 17.7 or 312.6 × 221.2 × 15.5 | [lenovo-thinkpad-t14-gen5], [apple-macbook-pro-14] |
| Phone, 6.1 inch | 71.6 × 147.6 × 7.8 (width × height × thickness) | [apple-iphone-16] |
| Monitor, 27 inch, with stand | 611.9 × 204.5 × 389.3 to 544.3 | [lenovo-thinkvision-t27i-30] |
| Monitor, visible area | 597.9 × 336.3 | [lenovo-thinkvision-t27i-30] |
| Desktop computer, tower | 145 × 294 × 340 | [lenovo-neo-50t-gen4] |
| Desktop computer, small form factor | 100 × 308 × 274.8 | [lenovo-neo-50s-gen4] |
| Keyboard | 450 × 155 × 23.5 or 458 × 170 × 20 | [logitech-k120], [cherry-kc-1000] |
| Mouse | 62 × 109 × 37 or 60 × 99 × 39 | [cherry-mc-1000], [logitech-m185] |
| Desk height | 720 recommended for offices in Japan; 750 for the desk below | [joifa-desk-height], [ikea-micke] |
| Small home desk | 1050 × 500 × 750 | [ikea-micke] |

A depth of 500 leaves about 295 in front of the monitor stand. I suggest 600 to 700 for the scene (our choice; no standard for depth opened).

**Wall sockets.** Types A and B, as in North America. The blades are 12.7 mm apart [wikipedia-nema]. The size of the wall plate is **not confirmed**: 120 × 70 mm comes from the assignment, and I found no open source.

## Rejected

- "Two thirds of homes have fibre": the count is of accounts, includes businesses, and includes lines that end on copper.
- 69.9% fixed broadband penetration in 2024, on Wikipedia's page about the Internet in Taiwan: secondary, and the population is not stated.
- FTTC 88.67% and FTTB 16.20% coverage in the study for the NCC: values of 2006 [ncc-fibre-loop-study-2013].
- Pictures in Chunghwa Telecom's guide as a template for a model: drawings of an unnamed device.

## What must not be said

- That most homes in Taiwan have fibre to the home. The evidence covers FTTx only.
- That every connection uses a terminal, or that terminal and router are always separate.
- That Wi-Fi is the Internet.
- That the flat shows a real installation or a real address.

## Open questions

- Current split of FTTx into FTTH and FTTB.
- Usual place of the terminal. The NCC's technical specification for buildings may say where the in-flat wiring box goes.
- Size of the wall plate, and size of the terminals that operators install.

## Method

- **Search was mostly unavailable.** The shared budget was used up. Of six queries, one ran: "SC/APC simplex connector outline drawing dimensions mm housing 9.0 x 7.4 length boot 3.0 mm cable IEC 61754-4 datasheet pdf". Everything else was opened by address or through the official catalogue of open data.
- **Refused and left alone:** the NCC's website and the OECD (challenge pages), fccid.io documents, Panasonic, Würth Elektronik, 3M, Hirose.
- **NCC file:** address in the catalogue at https://data.gov.tw/dataset/7164. The server asks for cookies, so the file is requested twice with the same cookie store.
- No copies are kept in the archive. Downloads stay in `.work/part-04/home/`.
