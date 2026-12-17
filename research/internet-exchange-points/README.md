# Internet exchange points

Checked on 2026-12-16. Values: `data/raw/connectivity/networks.json`. Source records, named in [brackets]: `data/sources/connectivity-networks.json`.

## Result

- World: say **"about 900"**, with the date and the source, or "around a thousand". No exact number exists.
- Taiwan: do not draw a real exchange. If a panel names examples, use TPIX and TWIX, each with its operator.

## How many in the world

| Directory | Number | What is counted |
|---|---:|---|
| Packet Clearing House [pch-ixp-directory] | 911 | Exchanges marked as active, in 161 countries and territories |
| IXP Database of Euro-IX [ixpdb-2026-12-16] | 1,148 | All records, 148 country codes |
| PeeringDB [peeringdb-ix-2026-12-16] | 1,334 | All records, entered by operators. With at least one network 1,251, with at least three 1,099 |

All on 2026-12-16. The differences come from the rules: separate records for one operator's networks, old entries, very small exchanges. The definition of the Internet Exchange Federation asks for more than two independent autonomous systems [ixf-ixp-definition].

## Taiwan

| Exchange | Operator | Participants | Notes |
|---|---|---|---|
| TPIX, Taipei Internet eXchange | Chief Telecom (是方電訊) | 155 rows in its own list [tpix-members]; 167 networks in PeeringDB | Since March 2002 [tpix-site]. Chief Telecom is a consolidated subsidiary of Chunghwa Telecom [cht-20f-2025] |
| TWIX, Taiwan Internet eXchange | Chunghwa Telecom | 26 companies [cht-twix]; 24 in PeeringDB | Since November 1997 |
| STUIX | Taiwan Digital Streaming Co., according to PeeringDB | 124 in PeeringDB | Set up by community operators and students, best effort |
| FOX, Formosa Open eXchange | National Center for High-performance Computing | 23 in PeeringDB | Listed in Tainan |
| Poema IX, NRIX, ixFabric Taipei, GeekIX | small operators | 58, 38, 20, 11 in PeeringDB | Best effort or not stated |
| EBIX, Eastern Broadband Internet Exchange | Eastern Broadband, later Asia Pacific Telecom, merged with Far EasTone in December 2023 [wikipedia-apt-zh] | unknown | **Leave out.** Its address did not resolve on 2026-12-16; it is missing from both directories [wikipedia-ixp-list-ebix] |

PeeringDB numbers: 2026-12-16 [peeringdb-ix-2026-12-16]. Packet Clearing House lists four active exchanges in Taiwan: TPIX, TWIX, Poema IX and STUIX. The two large ones belong to one group of companies, so a picture of "competing exchanges" would be wrong.

## What an exchange looks like

It is equipment, not a place of control: Ethernet switches that the participants' own routers connect to [tpix-site], [cht-twix], [rfc7948]. The rules of the TWNIC committee for Taiwanese exchanges ask for an equipment room of its own with emergency power, 25 °C and less than 70 percent humidity [tpix-site].

For the model: one or two racks with switches, an optical distribution frame, and one separate cable from each participant. No big central machine. The router of each participant belongs to the participant.

## Wording

- Guided sequence: "Some meet at shared facilities called Internet exchange points." Keep.
- Panel: "An Internet exchange point is a shared facility where at least three independent networks can connect and exchange traffic. It does not sell access to the Internet, and it does not run the networks that meet there. Networks also connect privately or buy transit."

The last two sentences follow the explanatory notes of [ixf-ixp-definition]: an exchange "does not provide network access or act as a transit provider/carrier".

Update, December 17, 2026: the site words it differently. The guided sequence says "That is why many meet in one shared place: an Internet exchange point." (`internet.shared` in `src/lib/i18n/locales/en/narrative.ts`). The panel in `src/lib/i18n/locales/en/info.ts` has the first two sentences above, but not "Networks also connect privately or buy transit." The panel on peering and transit says instead: "Many networks use transit, direct connections and exchange points side by side." The panel on exchanges adds "It can be spread over several buildings" and "A member does not automatically exchange traffic with every other member."

## What must not be said

- That the Internet runs through exchanges, or that they control it.
- That all participants exchange traffic with all others.
- That an exchange is always one building. TPIX lists three facilities in PeeringDB [peeringdb-ix-2026-12-16].
- A count without source and date.

## Open questions

- The member number of TWIX carries no date.
- The present state of EBIX.

## Rejected

- IXP Database numbers for Taiwan: TPIX has 21 participants there, against 155 in its own list.
- The member list of FOX: the page loads it from an address that was not called.

Searches: the query "EBIX 遠傳 數位聯合 ..." was refused because the shared budget was used up.
