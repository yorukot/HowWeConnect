# IPv4: how the 4,294,967,296 addresses were shared out

Checked on 2026-12-17. The registry files are those of 16 December 2026. Tables: `data/processed/part-08/addresses/`. Source records, named in square brackets: `data/sources/part08-addresses.json`. Population: the Part 08 table `data/processed/part-08/population/country-year.csv`, year 2026 [un-wpp-2024-countries].

## Result

| On screen | Value | Source | Kind |
|---|---|---|---|
| All IPv4 addresses | **4,294,967,296** = 2³² | mathematics | calculated |
| Not for public use: private, loopback, link local, multicast, documentation, reserved | 592,709,632 (13.8%) | [iana-ipv4-special-registry], [iana-ipv4-address-space] | measured |
| Registered by the five RIRs (allocated or assigned) | 3,687,712,672 (85.9%) | five RIR files, e.g. [arin-delegated-extended-2026-12-16] | measured |
| Still free at the RIRs | 3,413,056 (0.08%) | same | measured |
| Registered to organisations in the United States | 1,607,180,192 (43.6% of registered) | [hwc-ipv4-partition-2026-12-16] | calculated |
| Registered per person, world | 0.44 | same, population 2026 | calculated |
| IANA's free pool ran out | 3 February 2011 | [nro-2011-ipv4-free-pool-depleted] | measured |
| One government department, the US Department of Defense | 300,150,784 registered, more than any country but the US and China | [rir-rdap-2026-12-17] | measured |
| One company, Amazon (two ARIN holder records) | at least 178,082,560, more than any country but the US, China and Japan | same | measured |

**The surprising question has a clear, checked answer: yes.** Today one company has more IPv4 addresses registered to it than all the organisations of 236 of the 239 economies with registered addresses, taken one at a time. See "One company and whole countries" below.

## The map

**Curve.** The 2³² addresses lie on a Hilbert curve of order 16, a 65,536 × 65,536 grid. Address number *d* (the address as an unsigned 32-bit integer) sits at `d2xy(65536, d)`, the classic iterative form (Warren, *Hacker's Delight*; Wikipedia "Hilbert curve"). Address 0.0.0.0 is at (0, 0); 255.255.255.255 at (65535, 0). The script checks these properties, and the site can test against `hilbert-test-vectors.json`:

- Each /8 is a 4,096 × 4,096 square. The /8 number *k* sits at `d2xy(16, k)` × 4,096.
- Each /16 is a 256 × 256 square at `d2xy(256, i)` × 256.
- A prefix of even length *p* is a square of side 2^((32−p)/2). An odd length gives a 2:1 rectangle.
- Neighbouring addresses are neighbouring cells. `xy2d` inverts `d2xy` exactly.

So no address needs to be stored: any address, and any prefix, has its place by arithmetic.

**Tables for drawing.**

| File | Content | Size |
|---|---|---|
| `ipv4-grid16.json` | 65,536 cells, one per /16: main category, registry, country, year, share registered (in 1/256). For the distant view. | 0.99 MB, 38 KB gzip |
| `ipv4-ranges.csv` | 206,040 rows `start,size,category,registry,country,status,date`, in address order, covering every address once | 11.3 MB, 1.6 MB gzip |
| `ipv4-special.json` | the 27 special-purpose prefixes with RFC, flags and nesting | 12 KB |
| `ipv4-slash8.json` | the 256 /8s: IANA designation, date, status, and what the RIRs now report inside each | 79 KB |
| `ipv4-countries.csv` | registered IPv4 by country of registration, with population and per person | 24 KB |
| `ipv4-holders.json` | the 50 largest holder records, the 36 famous /8s, RDAP checks, transfers | 174 KB |

The ranges are not all prefixes: 3,497 RIR records have sizes that are not powers of two. Split into aligned blocks, the 206,040 rows give 237,732 blocks. A browser can do this split on the fly (at most 62 blocks per range).

**How every address gets exactly one row** (`scripts/part-08/prepare_ipv4.py`):

1. A special-purpose entry of IANA, if any. Where entries nest, the most specific one names the address: 0.0.0.0/32 inside 0.0.0.0/8, the 192.0.0.x entries inside 192.0.0.0/24, 192.88.99.2/32 inside 192.88.99.0/24, 255.255.255.255/32 inside 240.0.0.0/4.
2. Else multicast (224/4) or future use (240/4), from IANA's /8 table.
3. Else the RIR record. Eight ranges (26,880 addresses) appear in two RIR files with the same date in both, which looks like inter-RIR transfers in progress. The NRO combined file names one registry for each; that one is kept.
4. Else IANA-held: three /24s that IANA recovered but cannot share among five RIRs (160.20.241.0/24, 160.20.245.0/24, 192.47.28.0/24).

Four special-purpose /24s are also in RIR files: the two AS112 blocks (registered by ARIN) and TEST-NET-2 and -3 (marked reserved by APNIC). The special entry wins, as in the NRO combined file. The list is in `ipv4-summary.json` (`check.specialRangesAlsoInRirFiles`).

**The check.** The rows start at 0, follow each other without gap or overlap, and end at 2³² = 4,294,967,296. No address is left unaccounted. The script stops with an error otherwise. The NRO's own combined file also covers 2³² exactly, with 272,690 records [nro-delegated-stats-2026-12-16]. Our registered totals per RIR match it within 2,048 addresses; the files were made a few hours apart.

## What the addresses are for (Scene 12.3)

| Category | Addresses | Share of 2³² | Group in the scene |
|---|---:|---:|---|
| Registered by an RIR | 3,687,712,672 | 85.86% | public unicast |
| Multicast 224.0.0.0/4 | 268,435,456 | 6.25% | multicast |
| Future use 240.0.0.0/4 (former class E) | 268,435,455 | 6.25% | other reserved |
| Limited broadcast 255.255.255.255 | 1 | | other reserved |
| Private use 10/8, 172.16/12, 192.168/16 (RFC 1918) | 17,891,328 | 0.42% | private |
| "This network" 0.0.0.0/8 | 16,777,216 | 0.39% | other reserved |
| Loopback 127.0.0.0/8 | 16,777,216 | 0.39% | loopback |
| Held by RIRs, reserved | 11,131,168 | 0.26% | public unicast, not delegated |
| Shared address space 100.64.0.0/10 (carrier-grade NAT, RFC 6598) | 4,194,304 | 0.10% | other reserved |
| Held by RIRs, available | 3,413,056 | 0.08% | public unicast, free |
| Benchmarking 198.18.0.0/15 | 131,072 | | documentation and testing |
| Link local 169.254.0.0/16 | 65,536 | | link local |
| Global services (AS112, AMT, former 6to4 relay) | 1,024 | | other reserved |
| Documentation TEST-NET-1, -2, -3 | 768 | | documentation and testing |
| Held by IANA | 768 | | public unicast, free |
| IETF protocol assignments 192.0.0.0/24 | 256 | | other reserved |

Total not for public unicast: 592,709,632, 13.80 percent. Every value is a sum of exact prefixes.

## How the space was given out (Scene 12.4)

**IANA's /8 table** [iana-ipv4-address-space] is the clean historical layer. It gives each /8 a date from 1981 to 2011:

- 92 /8s are "LEGACY": given out before the RIRs existed. 17 still carry the name of an early holder (Apple Computer Inc., Ford Motor Company, AT&T Bell Laboratories, PSINet, Daimler AG, and 12 US defence units); the other 75 say "Administered by" an RIR.
- 129 /8s went to the RIRs: APNIC 45, ARIN 36, RIPE NCC 35, LACNIC 9, AFRINIC 4.
- 35 are reserved: 16 multicast, 16 future use, 0/8, 10/8, 127/8.
- The last /8s: 39/8 and 106/8 to APNIC in January 2011, then one each in February 2011: 102/8 AFRINIC, 103/8 APNIC, 104/8 ARIN, 179/8 LACNIC, 185/8 RIPE NCC.

**What the RIRs hold now** (registered = allocated + assigned, 16 December 2026):

| RIR | Registered | Available | Reserved |
|---|---:|---:|---:|
| ARIN (North America) | 1,644,917,248 | 0 | 4,775,936 |
| APNIC (Asia Pacific) | 889,098,176 | 2,850,624 | 836,096 |
| RIPE NCC (Europe, Middle East, Central Asia) | 856,990,688 | 2,560 | 869,152 |
| LACNIC (Latin America, Caribbean) | 180,550,912 | 1,792 | 113,408 |
| AFRINIC (Africa) | 116,155,648 | 558,080 | 4,536,576 |

**Dates inside the RIR records are not a clean history.** The format says the date is when the allocation or assignment was made. For a transferred range it can be the transfer date: Amazon's 3.0.0.0/9 shows 2017-12-20, though GE received the /8 in 1994. So the "allocation date" layer should use IANA's /8 dates for history, and the record date only as "date of the current registration". Sum of registered addresses by year of the current record: about 125 to 194 million a year from 1990 to 1993, 160 to 230 million a year from 2005 to 2011, then 93.9 million in 2012 and 22.6 to 34 million a year since 2020 (`ipv4-ranges.csv`).

**Words to keep apart** (SPEC §5, Agent F):

| Term | Meaning here | Value we have |
|---|---|---|
| Allocated | an RIR gave a block to an ISP or LIR to hand on | per RIR, except ARIN, which calls every delegation "allocated" |
| Assigned | an RIR gave a block to an end user | per RIR, same exception; so we do not split allocated and assigned between countries |
| Registered | allocated + assigned, the comparable sum | 3,687,712,672 |
| Reserved | held back by IANA/IETF or an RIR | 592,709,632 + 11,131,168 |
| Advertised (announced) | reachable in the global routing table (BGP) | about 3,106 million, January 2026, one routing view [huston-ip-addresses-2025]: 84 percent of registered |
| Geolocated | where a commercial database places an address | not used. No open, licensed source was checked |
| Used by people | no source counts this | missing |

## An uneven distribution (Scene 12.5)

**By country of registration** (`ipv4-countries.csv`). The country is that of the registered holder, not where the addresses are used.

| Economy | Registered | Rank | Per person (2026) |
|---|---:|---:|---:|
| United States | 1,607,180,192 | 1 | 4.60 |
| China | 342,984,960 | 2 | 0.24 |
| Japan | 188,719,424 | 3 | 1.54 |
| United Kingdom | 138,979,840 | 4 | 1.99 |
| Germany | 126,449,472 | 5 | 1.51 |
| South Korea | 112,499,520 | 6 | 2.18 |
| India | 42,049,280 | 14 | 0.028 |
| Taiwan | 35,744,000 | 15 | 1.55 |
| Singapore | 29,485,888 | 18 | 4.99 |
| Viet Nam | 16,505,344 | 28 | 0.16 |
| Pakistan | 5,622,784 | 56 | 0.022 |
| Nigeria | 3,216,384 | 63 | 0.013 |
| Ethiopia | 371,200 | 125 | 0.0027 |

World: 0.44 registered addresses per person. Among economies with over a million people, Singapore (4.99) and the United States (4.60) have most per person; the Central African Republic, Eritrea and North Korea (0.00004) have least.

**Do not map Seychelles and Mauritius per person.** 9,036,032 addresses are registered in the Seychelles (73.6 per person), and one holder record has 70 percent of them. Mauritius has 3,698,944 (2.9 per person). Such numbers say where a company is registered, not that the people there have more addresses. Mark them, or leave per person out for very small economies.

Five codes have no population: EU (RIPE NCC's code for holders in several countries), Åland, British Indian Ocean Territory, Antarctica, Norfolk Island. They stay in the table without a per-person value.

### One company and whole countries

**Method.** Each RIR file gives every record an "opaque-id". The format says: "All records in the file with the same opaque-id are registered to the same resource holder." We summed the IPv4 of every holder record. The file does not name the holder, so we looked up records of the 50 largest in the RIR's RDAP service, without an account: the largest record, every record of a full /8, and one to eight records at random (`scripts/part-08/check_holders.py`). A holder is named only if all samples agree. The country totals come from the same files and the same day. So both sides are "registered" and nothing else.

| Holder (registrant in RDAP) | Registered IPv4 | Countries with less | Checked |
|---|---:|---:|---|
| US Department of Defense: DoD Network Information Center, Army (Headquarters USAISC), Navy and Marine Corps network centres, one ARIN holder record | 300,150,784 | 237 of 239; only the US and China have more | 13 full /8s one by one (218,103,808), plus 8 random records |
| Amazon: Amazon.com, Inc. (AMAZO-4) and Amazon Technologies Inc. (AT-88-Z, AMAZON-4), two ARIN holder records | 178,082,560 | 236; only the US, China and Japan have more | largest record and 8 random records of each |
| AT&T Enterprises (12.0.0.0/8 and more) | 107,344,896 | 233 | largest and 8 random |
| Verizon Business | 103,814,656 | 233 | 2 records |
| Comcast | 70,055,424 | 231 | 2 records |
| Microsoft (ARIN record only) | 45,692,416 | 227 | 2 records |
| Ford Motor Company (19.0.0.0/8 and more) | 17,059,328 | 213 | largest and 8 random |
| Apple Inc. (17.0.0.0/8 and three /24s) | 16,777,984 | 212 | all 4 records |

The Amazon value is a lower bound. Other Amazon handles (for example AMAZO-47 in 35/8) and its RIPE NCC and APNIC holdings are not added. DoD is a government department, not a company; Amazon is the company example.

**Comparisons that hold, with this wording:**

- "Amazon has more IPv4 addresses registered to it than all the organisations in the United Kingdom together." (178.1 million against 139.0 million.)
- "Amazon's addresses outnumber everything AFRINIC has registered for the whole of Africa." (178.1 million against 116.2 million, both RIR registrations.)
- "Apple's one block, 17.0.0.0/8, is larger than all the addresses registered in Viet Nam, a country of 102 million people." (16,777,984 against 16,505,344. Narrow, 1.6 percent; true for the files of 16 December 2026.)
- "Apple's block alone is larger than all the addresses registered in Pakistan, Nigeria, Bangladesh and Ethiopia together." (11,312,192; 818 million people in 2026.)
- "212 economies, home to 3.2 billion people, each have fewer registered IPv4 addresses than Apple."

**What they do not say.** Registration is not use. Amazon's addresses serve customers in many countries. People in Nigeria also reach the Internet through addresses registered elsewhere, and many share one address through carrier-grade NAT. The US total contains the DoD's and Amazon's own addresses.

### What happened to the famous early blocks

From RDAP and the ARIN and RIPE NCC transfer logs [rir-transfer-logs-2026-12-17]. Full detail in `ipv4-holders.json`, `legacySlash8`.

| /8 | Earlier holder (IANA table or transfer log) | Today (RDAP, 17 December 2026) |
|---|---|---|
| 17/8 | Apple Computer | Apple Inc., whole /8, no transfer |
| 19/8 | Ford Motor Company | Ford, whole /8 |
| 12/8 | AT&T Bell Laboratories | AT&T Enterprises (from AT&T Services by merger, 2025) |
| 25/8 | (RIPE NCC legacy) | UK Ministry of Defence, whole /8 |
| 53/8 | Daimler AG | Mercedes-Benz Group AG, whole /8 |
| 6, 7, 11, 21, 22, 26, 28, 29, 30, 33, 55, 214, 215 | US Department of Defense units | still DoD, each whole |
| 38/8 | PSINet | Cogent, whole /8 (merger recorded 2025) |
| 3/8 | General Electric | Amazon Technologies, whole /8, four transfers 2017–2018 |
| 18/8 | MIT | Amazon 14.7 million (2017–2019), MIT keeps 2.1 million |
| 44/8 | Amateur radio (ARDC) | ARDC 12.6 million; 44.192.0.0/10 to Amazon in 2019 |
| 52/8 | DuPont | Amazon and Microsoft (2015–2016) |
| 54/8 | Merck | mostly Amazon (2011–2023) |
| 56/8 | US Postal Service | Amazon 13.8 million (2022–2025); USPS keeps 3.0 million |
| 34/8 | Halliburton | Google 12.6 million, Amazon 4.2 million |
| 35/8 | Merit Network | Amazon, Google, Merit and others |
| 20/8 | Computer Sciences Corp. | Microsoft 15.8 million (2017) |
| 15/8, 16/8 | Hewlett-Packard | split between HP Inc., HP Enterprise and Amazon (16/8: HPE to Amazon 2019–2024) |
| 13/8 | Xerox | Amazon, Xerox, Microsoft and others |
| 40/8 | Eli Lilly | Eli Lilly 6.5 million, Microsoft, Amazon |
| 48/8 | Prudential | Prudential 6.6 million, Microsoft (RIPE NCC), CoreWeave |
| 9/8 | IBM | IBM 10.1 million, Microsoft, others |

So a historical holder must not be shown as today's holder without this check.

## Running out (Scene 12.6)

| Date | Event | Source |
|---|---|---|
| 3 Feb 2011 | IANA's free pool is empty; the last five /8s go one to each RIR | [nro-2011-ipv4-free-pool-depleted] |
| 15 Apr 2011 | APNIC reaches its final /8; at most a /22 per member | [apnic-2011-final-8] |
| 14 Sep 2012 | RIPE NCC starts on its last /8; one /22 per LIR | [ripencc-2012-last-8] |
| 10 Jun 2014 | LACNIC reaches its last /10; "IPv4 can now be considered exhausted" | [lacnic-2014-last-10] |
| 24 Sep 2015 | ARIN issues the last addresses of its free pool | [arin-2015-free-pool-zero] |
| Feb 2017 | LACNIC's final phase begins | [lacnic-2020-last-block] |
| 31 Mar 2017 | AFRINIC exhaustion phase 1 | [afrinic-ipv4-exhaustion-page] |
| 25 Nov 2019 | RIPE NCC makes its final /22 allocation; waiting list | [ripencc-2019-run-out] |
| 13 Jan 2020 | AFRINIC exhaustion phase 2 (still current) | [afrinic-ipv4-exhaustion-page] |
| 19 Aug 2020 | LACNIC reserves its last block; waiting list | [lacnic-2020-last-block] |

Keep IANA's exhaustion (2011) apart from each RIR's. "Last /8" policies rationed addresses; they did not mean zero. On 16 December 2026 the RIRs still list 3,413,056 addresses as available, 84 percent of them at APNIC and 16 percent at AFRINIC. Space now moves mainly by transfer: 33.4 million addresses in 2025, at a mean of about USD 22 per address early in 2026 [huston-ip-addresses-2025].

**Why the network keeps working.** Many devices share one public address through NAT. The private ranges (RFC 1918, 17.9 million addresses) are reused in every home; the shared space 100.64.0.0/10 (4.2 million) is reused inside every carrier-grade NAT. The home of Part 04 can show this.

## Limits

- Registration, not use: no source counts addresses in use. About 16 percent of registered space is not even advertised in BGP.
- The RIR country is the holder's registration country. A map of it is not a map of devices.
- Holder records group what an RIR registers to one holder. One company can have several (Amazon) and one record can combine several handles of one body (DoD). APNIC records under a National Internet Registry are not organisations; we did not name them.
- RDAP answers are a sample: 21 of 2,259 DoD records and 9 of each Amazon record were checked one by one; the rest rely on the RIR's own grouping.
- Population 2026 is a UN projection.

## The narrative must not claim

- "Amazon owns 178 million addresses." Say "has registered" or "holds", as the registries do: they record holders, not owners.
- That a country's total is what its people use, or where its devices are.
- That Apple or the DoD "use" their whole /8s. Registration says nothing about use.
- That IPv4 is "used up" everywhere on one date.
- That historical holders (GE, MIT, DuPont, Merck, USPS) still hold their /8s.

## Reproduce

```
.venv/bin/python scripts/part-08/fetch_addresses.py            # downloads to .work (once)
.venv/bin/python -I scripts/part-08/prepare_ipv4.py            # tables and the 2^32 check (10 s)
.venv/bin/python -I scripts/part-08/check_holders.py --top 50  # RDAP checks, cached; --offline to rebuild
.venv/bin/python -I scripts/part-08/check_addresses.py         # second check of the shipped files only
```

`check_addresses.py` reads only the shipped tables. It checks the 2³² coverage again, 18 known addresses (10.1.2.3 private, 255.255.255.255 broadcast, 17.1.2.3 ARIN US ...), that every IANA special-purpose prefix is labelled special, that category, country and /16 grid totals agree, and the Hilbert test vectors against a separate recursive implementation. All passed on 2026-12-17.

Raw IANA registries (CC0) are copied to `data/raw/part-08/addresses/`. The RIR, NRO and transfer files (1 to 57 MB) stay in `.work/part-08/addresses/download/`, each with a `fetched.json` (URL, time, SHA-256).

## Licences

- IANA registries: CC0 1.0. Shipped raw.
- APNIC, LACNIC, AFRINIC statistics: "freely available for download and use", with no liability.
- RIPE NCC: its copyright statement allows "public non-commercial", "research", "educational or demonstration" use, if the material is "not modified" and is identified as RIPE NCC's. We ship derived facts (merged ranges, sums) with attribution, not the file. A commercial use of the site would need another look.
- ARIN statistics: no terms found. ARIN RDAP and Whois: terms of use for research; we ship only a few holder names and network handles as facts, not the answers.
- NRO combined file: no licence; used only as a check.
