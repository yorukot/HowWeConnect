# How much of the Internet travels through space?

Checked on 2026-12-16 and 2026-12-17. Values: `data/raw/space/traffic.json`. Source records, named in square brackets: `data/sources/space-traffic.json`. Records marked * are in other files of `data/sources/`.

## Result

**We found no published answer.** No source gives a measured volume of data through satellites, neither for the world nor for Starlink, by far the largest network. So there is no defensible share of global traffic.

**But one worldwide count exists, with a clear scope.** Cloudflare counted where the web requests to its network came from. In 2026, 0.525 percent of its IPv4 requests came from Starlink [cf-yir2026-ipv4-networks].

| On screen | Text |
|---|---|
| Question | How much of the Internet actually travels through space? |
| Limit | We can count satellites more easily than we can count the data they carry. |
| **Number** | **Out of every 1,000 web requests that reached Cloudflare in 2026, about 5 came from Starlink.** |
| Label beside it | Requests, not bytes. Counted by one large network, IPv4 only. Source: Cloudflare Radar. |
| Both networks | Each of them also came back down to the ground and went on by cable. |

Calculation: 0.525 / 100 × 1,000 = 5.25. Write "about 5". Do not write "0.5 percent of the Internet".

**The picture.** 1,000 points of light, 5 of them start from satellites. Then all 1,000, also the 5, run through the ground. This shows the size and the link between both networks in one move. The other 995 must not be labelled "cable": many start on mobile networks.

**Where they begin is invented.** Each of the 995 begins at a point where people are online ([people.md](people.md)) and runs to the nearest city that it reaches with at most 150 km over water, or to another one at most 1.4 times as far, and never farther than 3,500 km; the 6 percent of the points in view without such a way, most of them on islands, are left out. The size of the disc at a city therefore follows from this rule (`scripts/part-07/place_requests.py`) and says nothing about its traffic, so the name "Illustrative places" stands in the picture with it.

**Why this number is the best one**

- It was counted by somebody who is not a satellite operator.
- One source, one year, one unit above and below the line.
- The data file is open, with a definition and a licence (CC BY-NC 4.0: name the source, no commercial use).

## How large is the uncertainty?

Three other measures count other things. None is traffic.

| Measure, 2026 | Starlink | Kind | Source |
|---|---:|---|---|
| Requests at Cloudflare, IPv4 | 0.5% | Observed | [cf-yir2026-ipv4-networks] |
| People behind the network | about 1% | Estimate from advertisements | [apnic-aspop-2026-12-14] |
| Subscriptions, against all fixed broadband | 0.8% | Operator's count against ITU estimate | [spacex-10q-2026q3], [itu-aggregates-nov-2026-regions] |

They agree on the size: less than about 1 in 100. That supports the picture. It does not turn any of them into a share of traffic. A test of the APNIC data found that shares of users match shares of traffic closely in only 36.5 percent of countries [salamatian-2024].

**What can shift the Cloudflare number**

- *Bots.* The file does not leave them out, and cloud companies lead the list. Among people the share is probably higher.
- *IPv6* is missing. We do not know in which direction that works.
- *Bytes.* A request can be small or large. Large video services that do not use Cloudflare are not seen.
- *Other satellites* are missing. In the APNIC table, all other operators that we know by name have less than 0.05 percent together.

**Calculations**

- People: 47,846,455 / 4,584,151,725 = 1.04 percent. The printed column gives 1.15, but it adds up to 109.6 instead of 100. APNIC states an uncertainty of about 20 percent per network [apnic-method-2024]. It is larger where few advertisements are shown, and Yemen, Sudan, Myanmar and Niger are a large part of this sum.
- Subscriptions: 13.6 million (30 September 2026) / 1,741.0 million (2026) = 0.78 percent. Starlink also counts lines for travel, and leaves out contracts for aircraft, ships and governments.

## Growth

Starlink's requests at Cloudflare, worldwide [cf-yir-starlink-growth]: more than 3 times in 2023, 3.3 times in 2024, 2.3 times in 2025. Chained: 3 × 3.3 × 2.3 = 22.8.

> "Between the start of 2023 and the end of 2025, Cloudflare saw requests from Starlink grow more than twentyfold."

The factors come from one network and are each measured within one year. For 2026 we found no worldwide factor. In 114 countries and territories Starlink is now one of the five largest networks, up from 84 in January; in 14 it is the largest [cf-yir2026-starlink].

Subscribers, in million lines, end of period: 2.3 (2023), 4.4 (2024), 8.9 (2025), 13.6 (September 2026) [spacex-s1a-2026], [spacex-10q-2026q3].

## What exists, and what does not

| Wanted | Found | Verdict |
|---|---|---|
| Volume worldwide | Nothing. The ITU counts satellite customers at a fixed place inside fixed broadband, and publishes no value for them alone [itu-handbook-2026-satellite] | Missing |
| Volume of Starlink | Nothing in the prospectus, two quarterly reports and the progress report of 75 pages | Missing |
| Peak throughput | Nothing official | Missing |
| Data on the laser links | "over 42 PB per day", January 2024, a talk by an engineer, second-hand [hackaday-laser-2024] | Old, and another thing: traffic between satellites |
| Capacity | "over 700 Tbps of cumulative downlink capacity", March 2026 [spacex-s1a-2026] | Claim of the operator. Not traffic |
| Subscribers | 13.6 million lines | Good, with its scope |
| Data per subscriber | No measured average found | Missing |
| International links by satellite, United States | FCC, 2000 to 2015, see below | Good, old |
| International links by satellite, Kenya | 0.332 of 19,432 Gbps in use, April to June 2026: 0.002 percent [kenya-satellite-q4-2026] | Good, one country |
| Cables, capacity | 1,524 Tbps switched on for cables of the United States, end of 2025 [fcc-capacity-2025*] | Good, not traffic |
| Cables, traffic | Nothing public, see `research/cable-traffic-measurements/` | Missing |

Kenya shows why the question has no single answer. By satellite go 0.002 percent of the international bandwidth, 1.0 percent of the fixed subscriptions, and Starlink has 2.9 percent of the requests in Cloudflare's count. All three are right.

## The sentence "more than 99 percent"

### What the data say

Only one public series compares both. US carriers reported to the FCC which circuits to other countries were in service. One circuit is 64 kbps.

| 31 December | Cable | Satellite | Satellite, of both | Source |
|---|---:|---:|---:|---|
| 2000 | 1,333,024 | 92,716 | 6.5% | [fcc-csr-2003] |
| 2001 | 1,724,367 | 82,080 | 4.5% | [fcc-csr-2003] |
| 2002 | 2,157,358 | 80,309 | 3.6% | [fcc-csr-2003] |
| 2003 | 3,055,950 | 50,095 | 1.6% | [fcc-csr-2003] |
| 2010 | 21,154,844 | 8,398 | 0.04% | [fcc-csr-2013] |
| 2013 | 37,673,619 | 7,144 | 0.02% | [fcc-csr-2013] |
| 2015 | 90,654 Gbps | 5.5 Gbps | 0.006% | [fcc-capacity-2015] |

- The last column is our calculation. For 2007 the FCC prints 86.9 percent cable, 12.9 land and 0.2 satellite [fcc-csr-2007].
- These are circuits in service, not traffic, and one country.
- Up to 2013, satellite companies that sold directly to users are missing. The FCC warns of this in a footnote. The report for 2015 includes them, and the share was still 0.006 percent: 85,535 × 64 kbps = 5.47 Gbps.
- Measured against *all* international circuits, cables had 86 percent in 2013, not 99. The other 14 percent went over land to North and Central America.
- Satellite operators no longer report [tg-myth-99*]. A search result of the FCC's own page gives 2017 as the year of the change; we could not open that page. So the series ends before the first Starlink satellites of 2019.

### How the sentence travelled

| Year | Wording | Scope | Source |
|---|---|---|---|
| 2009 | "well over 95 per cent" | International communications | [unep-icpc-2009*] |
| 2010 | Satellites "only 1 percent", "as of 2006" | International traffic | [wikipedia-cable-2010] |
| 2011 | More than 95 percent | Transoceanic voice and data | [icpc-2011] |
| 2016 or before | "99 percent" | All transoceanic data traffic | [newsweek-99] |
| 2023 | "over 99%", "we can confirm that this is true" | Intercontinental data traffic | [tg-myth-99*] |
| 2025 | "over 99%", cites a book of 2017 | Intercontinental data | [icpc-biodiversity-2025-share] |
| 2025 | "are estimated to carry 99%" | Intercontinental Internet traffic | [fcc-25-49*] |
| 2026 | "over 99 per cent", no source | Intercontinental data traffic | [itu-iab-2026*] |
| 2026 | 99 percent | *All* Internet traffic of the world | [itu-backgrounder*] |

**Who said it first: not found.** None of these sources names a measurement. The only data that anybody points to are those of the FCC: TeleGeography looked for the origin in 2023 and arrived at its own FAQ, which quotes the FCC. On the way four things changed: the United States became the world, capacity became traffic, "cable or satellite" became "everything", and "between continents" sometimes fell away.

**The 0.37 percent in that FAQ does not fit 2013.** The FCC's report for 2013 gives 0.02 percent. The value probably comes from a report of about 2004, between the 1 percent of 2003 and the 0.2 percent of 2007. That is our inference. The note "data for 2013" in [tg-myth-99*] and in `research/worldwide-cable-statistics/README.md` should be corrected.

### What may be said today

> "Nearly all data between continents travels through submarine cables."

It is safe without a number. If a number is needed, use the one that was counted:

> "In 2000, of every 1,000 circuits that linked the United States with other countries by cable or satellite, 65 went by satellite. In 2013 it was fewer than 1."

Label: "Circuits in service, reported by US carriers. Source: FCC."

## Comparisons that must not be made

| Not this | Because |
|---|---|
| 42 PB per day ÷ ITU's traffic (0.2 percent for 2024) | Traffic between satellites against traffic at the user. One byte may count on several links. Other years |
| 700 Tbps ÷ capacity of cables, or ÷ international bandwidth (2,259 Tbps) | Capacity to users, also over empty oceans, against links between countries. The ITU says that capacity of low satellites "is not to be summed to international bandwidth" |
| 700 Tbps × one year = 2.8 ZB, "30 percent of the Internet" | Filled day and night, over oceans too. Impossible |
| Subscribers × an assumed use | Gives 0.15 to 1.5 percent of ITU's 9.2 ZB for 100 to 1,000 GB per line and month. Every row is an assumption |
| 585 EB per day as traffic | SpaceX quotes it in its prospectus. It is data *generated* worldwide, not data sent |
| 13.6 million lines ÷ 6.3 billion people online | Lines are not people |
| Share of requests in one country against the world's share | Cloudflare uses other denominators: human requests of selected networks, against all IPv4 requests |

## One message, both networks

Satellite and cable are not two parts of one whole. They are two sections of one path.

> "A single message can travel through both."

> Panel: "A satellite link is usually the first part of a journey. The signal comes down at a ground station, enters the fiber network, and may then cross an ocean in a cable. If we counted this message for both, we would count it twice. So the shares of satellites and cables do not add up to 100 percent."

Support: the ITU calls low satellites "mostly an access network or last-mile connectivity solution" [itu-handbook-2026-satellite]. Starlink can also carry data far through its laser links before it comes down [spacex-s1a-2026]. How often is not published.

## People offline (scene 16)

- **The number has not changed since Part 03.** The newest edition is Facts and Figures 2026, of 3 November 2026: 6.3 billion people online, 76 percent; "2 billion people remain offline" [itu-ff2026-regions]. Part 03 uses the same workbook: 76.3 and 23.7 percent.
- 23.7 percent are 1.96 billion by the ITU's own population figure, and 2.00 billion by that of the UN. So **"two billion"** is exact enough. "Billions" holds only after rounding. Better: **"So why are two billion people still offline?"**
- **Regional values exist and may be used.** The report prints them on page 2 under CC BY-NC-SA 3.0 IGO: name the ITU, no commercial use, no logo. The workbook has one decimal and no licence text.

| ITU region, 2026 | Online | Offline, million (ours) | Share of everyone offline (ours) |
|---|---:|---:|---:|
| Asia-Pacific | 80.2% | 886 | 45% |
| Africa | 41.6% | 736 | 38% |
| Americas | 87.3% | 134 | 7% |
| Arab States | 74.2% | 129 | 7% |
| Europe | 92.6% | 51 | 3% |
| CIS | 92.7% | 18 | 1% |

Offline = online / share − online. The regions add up to 1,954 million. They are regions of the ITU, not continents: "Arab States" includes North Africa. A region's share says nothing about a single country or town, and the panel must say so.

## Rejected

- "Satellites carry about 1 percent" in blogs and market reports: no source, or a share of subscriptions.
- Forecasts that Starlink will carry half, or 90 percent, of the Internet: plans of the operator.
- Wikipedia's "less than 5%, to an estimate of even 0.5% of global data transmission": two books with other scopes.

## What must not be said

- "0.5 percent of Internet traffic" or "of the Internet". It is requests, at Cloudflare, over IPv4.
- "Satellites carry …" for a number that counts Starlink only.
- "1 percent by satellite, 99 percent by cable", or any two shares that add up to 100.
- "99 percent of Internet traffic". Much traffic never leaves its country.
- "700 terabits per second" with the words traffic, carries or speed.

## Open questions

- Who printed "99 percent" first, and on which data the "1 percent" of 2006 rests.
- The share of Starlink without bots and with IPv6. Cloudflare has the data.
- Viasat, Hughes, SES and Eutelsat: we did not read their reports one by one. A text search in the filings at the SEC found no volume.
- The last day of Cloudflare's IPv4 file. Another file of the page ends on 1 December 2026.
- The FCC reports for 2004 to 2006, 2008 and 2009. A search result gave 0.3 percent for 2005; we did not open that page.

## Retrieval

**Refused, and left at once:** the FCC website (403), ACCC in Australia (403), CRTC in Canada (403), the US Senate committee (403), TechSpot and Ciena (403). Their documents are not used. PCMag could not be opened with our tool. Ofcom and the OECD had refused earlier parts, so we did not ask again.

**A limit that we broke:** we asked the interface of Wikipedia for old versions of one article, eight times and then once more to find an edit. It answered "too many requests" (429). We stopped. The date of the edit is therefore known only to lie between December 2008 and December 2010.

**To be judged by the owner:** the FCC website refused the page that lists the circuit reports. We then read five reports on the FCC's document server, `docs.fcc.gov`, which serves them openly and which Part 05 used too. The addresses came from search results and from the FCC's own references.

Nothing behind a form was opened. TeleGeography was read on its public pages only.

**Searches** (the shared budget ran out several times): SpaceX S-1 Starlink network traffic exabytes; satellite share of global Internet traffic 2026; Starlink 2025 progress report petabytes; FCC circuit status report satellite percent 2013; the same for 2004 to 2009; Commerce Commission New Zealand satellite data usage; Starlink average monthly data usage measured; APNIC "How Big is that Network"; submarine cables 99 percent origin; undersea cables 1 percent satellite 2006; ROGUCCI study 99 percent; Burnett testimony 95 percent; Burnett and Carter 2017. Refused for lack of budget: Cloudflare 2026 Starlink, Starlink exabytes 2026, Ofcom Connected Nations 2025, cable cuts 2006 to 2008, FCC 2005.
