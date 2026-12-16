# Independent networks and how they connect

Checked on 2026-12-16. Values: `data/raw/connectivity/networks.json`. Source records, named in [brackets]: `data/sources/connectivity-networks.json`. Invented topology: `topology.json` in this folder. See also [Internet exchange points](../internet-exchange-points/README.md).

## Result

- **Say "tens of thousands of independent networks".** "Thousands" is true but too small by a factor of ten. The Internet Society itself writes "tens of thousands of interconnected networks" [isoc-about-internet].
- Use a **fictional topology** with the label "Illustrative networks". Do not put provider names on it.
- Say nothing about the shortest or fastest path. BGP does not look for either [rfc7311].

## How many networks

The technical unit is the autonomous system (AS).

| What is counted | Number | Date | Source |
|---|---:|---|---|
| AS visible in the IPv4 routing table, one observation point | 80,171 | 2026-12-16 | [cidr-report-2026-12-16] |
| AS seen by all RIPE route collectors | 89,078 | 2026-12-16 | [ripestat-ris-asns] |
| AS visible in the IPv6 table (mostly the same networks) | 38,442 | 2026-12-16 | [cidr-report-v6-2026-12-16] |
| AS numbers assigned by the five registries | 123,630 | 2026-12-16 | [nro-delegated-stats-2026-12-16] |
| Different holders of those numbers | 82,619 | 2026-12-16 | same file, our count |
| Only providers and carriers | 10,200 | 2021 | [pch-survey-2021] |

How to read this:

- An AS is not always a separate company. TWNIC assigned 331 AS numbers to 211 organisations [twnic-asn-list]. The number of holders (82,619) shows that "tens of thousands" holds for organisations too.
- No one sees the whole table: "there is no single authoritative view" [huston-bgp-2025]. So quote "about 80,000", with the date.
- 68,451 of the 80,171 networks appear only at the end of a path [potaroo-bgp-table-2026-12-16]. Most networks do not carry traffic for others.
- Most of these networks are not Internet service providers. They are also companies, universities and governments. Do not write "80,000 providers".

Taiwan: 479 AS numbers carry the country code TW (2026-12-16) [nro-delegated-stats-2026-12-16]. Of 480 on 2026-12-14, 305 were visible in routing [ripestat-country-asns-tw]. The code says where the number is registered, not where the network runs.

## Explanations for the panel

| Term | Text | Source |
|---|---|---|
| Internet service provider | An Internet service provider sells access to the Internet. It collects the connections of its customers and links them to other networks. | [cht-20f-2025], [pch-survey-2021] |
| Autonomous system | An autonomous system is a network, or group of networks, with one routing policy of its own. To the others it appears as one unit. | [rfc4271], [ripe-as-numbers] |
| Peering | In peering, two networks exchange traffic for each other's customers. It does not give access to the rest of the Internet. | [pch-survey-2021], [rfc9234] |
| Transit | In transit, a network pays another one to reach the rest of the Internet. | [pch-survey-2021] |
| Private interconnection | A private interconnection is a dedicated connection between two networks. | [linx-private-interconnect] |
| Internet exchange point | An Internet exchange point is a shared facility where at least three independent networks can connect and exchange traffic. | [ixf-ixp-definition] |
| BGP | With the Border Gateway Protocol, networks tell each other which destinations they can reach. | [rfc4271] |
| Why not the shortest path | Each network chooses among the paths it is offered by its own rules, such as cost and contracts. BGP compares no distances or delays between networks. | [rfc7311], [rfc4271] |

RFC 7311, section 1: "BGP does not make its path-selection decisions based on a metric; there is no such thing as an 'inter-AS metric'." RFC 4271 sets the preference "based on the locally-configured policy". "Cost and contracts" is our example for such rules; the RFCs only say "policy".

No standards body was found that defines "Internet service provider" in one sentence. The text above is ours.

## Check of sections 8.4 to 8.6

| Specification | Verdict | Wording or change |
|---|---|---|
| "Your Internet service provider connects you to a much larger network." | Correct | Keep |
| 8.4.2: fixed and mobile access do not always share network, owner or equipment | Correct | Keep. See [ISP architecture](../isp-architecture/README.md) |
| 8.4.3: "Fiber distribution frames" | Name | "Optical distribution frame" |
| "No single company operates the entire Internet." | Correct. "There is no central direction, or a controller" [isoc-critical-properties-2020] | Keep |
| "Instead, thousands of independent networks connect to one another." | Too small | "Instead, **tens of thousands** of independent networks connect to one another." |
| 8.5.2: "independent Internet service providers" as the parts of the Internet | Too narrow | Show at least one content or business network |
| "Networks can exchange traffic directly." with the label "Peering" | Correct | Keep. The panel must say that peering also happens at exchanges. So the next step is a second way to peer, not an alternative to peering |
| "Some meet at shared facilities called Internet exchange points." | Correct | Keep. "Others meet" would be wrong: many networks do both |
| "Networks share information about which destinations they can reach." | Correct | Keep |
| 8.5.5: networks "coordinate to transport data" | Loose | "Each network decides for itself which path to use." |
| 8.5.5: one path becomes prominent | Fine if the chosen path is not the shortest | `several-paths` in the topology does this |
| "Together, they form the Internet." | Correct | Keep |
| "High-capacity fiber networks carry data between cities." | Correct | Keep |
| 8.6.2: "physical separation between continents" | Taiwan is an island; its coast is no edge of a continent | Show only land and ocean, no such sentence |
| "But there's still an ocean to cross." | True for the destination shown, Los Angeles. Not true for all data: some content is served from inside Taiwan, for example from 20 domestic sites of Chunghwa Telecom's delivery network [cht-20f-2025] | Keep, but show the marker for Los Angeles **before** this sentence. Put the exception into the panel |

## Real names or a fictional topology

Recommendation: fictional, with "Network A" to "Network F".

- Who exchanges traffic with whom is mostly not public. Of 15.1 million peering agreements in a survey, 99.998 percent were not formal written contracts [pch-survey-2021].
- Membership of an exchange proves nothing: "New TPIX member will not automatically peer all of the TPIX members" [tpix-site].
- A name next to a line reads as a statement about a route or a contract.
- Names may appear in the panel as plain facts with a source, for example that HiNet, the service of Chunghwa Telecom, is the largest provider in Taiwan with 52.2 percent of subscribers (end of 2025) [cht-20f-2025].

## The proposal in `topology.json`

Six invented networks, 28 nodes, 30 links, one exchange with five participants, two private interconnections, one transit relation. Network C has no direct connection to A, B, E and F; it reaches them through its transit provider D. A script checked that every link joins existing nodes, that links between networks stay inside one city, that each network hangs together, and that every network can reach every other without a peer carrying traffic between two of its peers.

City positions: Natural Earth, public domain [natural-earth-places]. The offsets only separate marks on the map.

## What must not be said

- "Thousands of providers" or "80,000 companies".
- That BGP finds the best, shortest or fastest route.
- That peering is always free. Chunghwa Telecom publishes a price for private peering with HiNet: 23 New Taiwan dollars per Mbit/s from 1 April 2026 [cht-twix]. Most agreements do have equal terms: 99.9996 percent in the survey [pch-survey-2021]. "Paid peering" exists elsewhere too [pch-survey-2016].
- That peering or an exchange makes a connection faster. It can, but it need not.
- Anything about the interconnections of a named provider.

## Open questions

- The difference between 80,171 and 89,078 is not explained by the sources. Several collectors and IPv6 are likely reasons.
- How many organisations are visible in routing was not counted.

## Rejected

- Wikipedia's sentence that peering is always settlement-free: the Taiwanese price list contradicts it.
- OECD, Cloudflare and Britannica pages: refused automated access, not used.
- The number 10,200 as the number of networks: it covers only providers and carriers, in 2021.

## How to repeat the counts

- Registry file: rows with `asn` in column 3 and `assigned` in column 7; add column 5; holders are different pairs of columns 1 and 8. The file must contain 118,020 AS records, as its summary line says.
- TWNIC: rows of the table with `AS` and a number; organisations are the different names in column 3.

Web searches: "Cisco 8812 OR ASR 9922 ..." and others were refused because the shared budget was used up. Pages were opened directly.
