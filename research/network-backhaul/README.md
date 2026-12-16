# Network backhaul: what connects a base station to the rest of the network

Retrieved 16 December 2026. Values: `data/raw/connectivity/cellular.json`. Sources: `data/sources/connectivity-cellular.json` (ids in brackets). The site itself: `research/cellular-connectivity/README.md`.

## Result

| Topic | Wording |
| --- | --- |
| Segments | Only the part between phone and antenna is radio access. Behind it is the transport network. Fronthaul joins the radio units to the baseband. Backhaul joins the site to the operator's core network. |
| Media | Many base stations are connected by optical fibre. Others use a microwave radio link to the next site. |
| Figures | Ericsson expects microwave to carry 49 percent and fibre 51 percent of mobile backhaul in 2030, in the world without North East Asia. For North East Asia it expects about 6 percent microwave. (Ericsson, October 2025) |
| Taiwan | No figure for Taiwan alone was found. Ericsson's text treats Taiwan within its North East Asia region. |

The story may show fibre below the rooftop site. The panel must say that this is one common way, and that microwave is another.

## Evidence

### Terms

ITU-T report GSTR-TN5G, section 5 [itu-t-gstr-tn5g]: fronthaul is the network between the remote radio unit and the distributed unit. Midhaul is the network between distributed and central unit. Backhaul is the network between central unit and core network. Where both units stand together, "RRU to gNB is fronthaul and gNB to 5G CN is backhaul". This is the case in our model, so midhaul can be left out.

In the drawing, fronthaul is the fibre from the cabinet up to the radio units. Backhaul is the fibre from the cabinet down to the street.

### Shares

Ericsson Microwave Outlook, October 2025 [ericsson-mwo-2025]. Share of mobile backhaul by medium:

| Region | Microwave 2025 | Microwave 2030 |
| --- | --- | --- |
| World without North East Asia | 52 | 49 (printed in the text) |
| China and North East Asia | 6 | 5 in the chart, "approximately 6 percent" in the text |
| North America | 13 | 15 |
| South East Asia and Oceania | 36 | 32 |
| Western Europe | 43 | 41 |
| South, Central and Latin America | 52 | 47 |
| Eastern Europe and Central Asia | 61 | 58 |
| Middle East | 63 | 58 |
| India | 65 | 60 |
| Africa | 76 | 71 |

In percent. All values except those marked as text are read from the charts by us, within one point. For 2025, the world chart shows fibre at about 47 and copper at about 1.

Limits of this source:

- Ericsson sells microwave equipment.
- It does not publish the method, or say whether it counts sites or links.
- The world figure leaves out North East Asia (footnote 2), a region with much fibre.
- The text says that 75 percent of live 5G networks use microwave. That is a share of networks, not of sites.

The 2026 edition (October 2026) does not mention fibre, so the 2025 edition is the latest found.

### Taiwan

The same article says: "In the Taiwanese market, recent regulatory changes that lower microwave spectrum fees have incentivized selective microwave deployments". The reasons given are coverage, flexibility and spare routes. One photograph from Hsinchu shows a small dish among the antennas. Neither gives a share.

### How a microwave link works

It needs "a clear line of sight between the two ends of the link" [uk-code-wireless-2022, paragraph 26]. The same code says that 5G needs more fibre for backhaul (paragraph 66).

## Rejected

- **GSMA and ABI Research, February 2021** [gsma-abi-2021]. It counts links of macro and small cells and gives microwave around 65 percent on one page and around 60 percent on another. About 3 million of 9.7 million links used fibre in 2021, 31 percent by our calculation. It is older and contradicts itself, so it serves only as background.
- **"Half of the world's base stations use fibre."** The source excludes North East Asia and does not say that it counts base stations.

## What must not be said

- That every base station is connected by fibre.
- The 49 and 51 percent without "outside North East Asia".
- A share for Taiwan.
- That microwave is used at 75 percent of sites.
- That the drawn route of the fibre is a real one.

## Open questions

- Share of fibre at base stations in Taiwan. The operators or the NCC may know it.
- What Ericsson counts: sites, links or connections.

## Search

Both queries were refused because the shared search budget was used up. The reports were then opened directly on the publishers' sites.

- `Ericsson Microwave Outlook 2025 share of backhaul microwave fiber percent of sites 2030`
- `台灣 行動網路 基地臺 光纖 後端傳輸 backhaul 比例 微波`
