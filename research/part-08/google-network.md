# Google's network: AS15169 and the rest

Checked on 2026-12-17. Source records, named in square brackets: `data/sources/part08-topology.json`. Data: `data/processed/part-08/topology/google.json`, made by `scripts/part-08/prepare_as_topology.py`. The whole graph: [as-topology.md](as-topology.md).

## Result

**AS15169 is Google's main network. Use it as the starting point.**

- The registry says so. ARIN registers AS15169, name `GOOGLE`, to Google LLC (handle GOGL), Mountain View. Registered on 2000-03-30, last changed 2012-02-24, status active [arin-rdap-as15169].
- Google says so. Its peering site links its PeeringDB record. That record is AS15169, "Google LLC", also known as "Google, YouTube", type Content, peering policy Selective [peeringdb-net-433], [google-peering-infrastructure].
- CAIDA's organisation file agrees: AS15169 → GOGL-ARIN, Google LLC, US [caida-as2org-20261201].

The label in the scene can be:

    Google
    AS15169

**But AS15169 is not all of Google.** One company can hold many AS numbers. Do not write or imply that every Google service runs over AS15169 (SPEC §22).

| Evidence | AS numbers | Notes |
|---|---|---|
| Google names them itself (its PeeringDB organisation) | 15169, 19527 (Google Cloud), 36040, 43515 (both YouTube), 16550 (Google Private Cloud), 139070 (Google Cloud Korea), 139190 (Google Cloud Indonesia), 396982 (Google Cloud) | 8 networks [peeringdb-net-433]. 43515 is registered to Google Ireland Limited, 139070 and 139190 to Google Asia Pacific Pte. Ltd. [rir-rdap-google-outside-arin] |
| Registered to Google LLC or a Google company, purpose not stated | 22577 GOOGLE-DC, 22859, 26684 AS-GOOGLE-EDGE-INFRA, 36039, 36383, 36384, 36385, 36411, 36520, 26910, 36561, 55023, 394089, 395973, 396178, 402726, 402727, 394639, 394507, 36492 GOOGLEWIFI, 33715, 32381 (Google Access LLC), 33410 and 54125 (Google Cloud Mandiant), 209504, 209519, 209539, 214609, 214611 (Google Cloud EMEA Ltd), 36987 (Google Kenya Limited), 41264 (Google Switzerland GmbH), 45566 (Google Singapore Pte. Ltd.) | From CAIDA's organisation file [caida-as2org-20261201]; 36987 checked in AFRINIC's registry |
| Registered under Google LLC, but another business | 19425 WAYMO, 13949 SLIDE-INC, 40873 AS-METAWEB-2 | Waymo is an Alphabet company; Slide and Metaweb were acquisitions. All three under handle GOGL [arin-rdap-entity-gogl] |
| Google Fiber Inc. (an Internet provider) | 6432, 16591, 19448 | Google's own PeeringDB record says "for Google Fiber see AS16591 record": a separate network |
| Name only, not confirmed | 151231 GC-INFOTECH, remark "GOOGLE CHINA INFOTECH OU", Beijing, registered 2025-09-28 | No second source ties it to Google. Leave it out |

In total, 47 AS numbers sit in 17 organisation records with "Google" in the name. 24 of them appear in the December graph. Most of the rest are not visible in public routing at all. Registration says who holds a number. It does not say who operates the network, or what runs over it.

## AS15169's observed neighbours

In CAIDA's graph of December 2026, AS15169 has **318 links** [caida-as-rel2-20261201]:

| Inferred type | Count | Who |
|---|---:|---|
| Peers | 292 | Large carriers and access networks, registered in 48 countries |
| Customers | 19 | 17 are Google's own other AS numbers; also AS16766 and AS64269 |
| "Providers" | 7 | AS3356 Lumen, AS6453 Tata Communications, AS6762 Telecom Italia Sparkle, AS12956 Telxius (Telefónica), AS52468 UFINET Panama, AS214292 DE-CIX's Layer 3 service, AS203291, a very small network registered in the Netherlands |

All 318 come from BGP paths; none only from route-server looking glasses. AS Rank, CAIDA's ranking by customer cone, counts 327 neighbours (8 providers, 300 peers, 19 customers; it also reports 1 sibling) and puts AS15169 at rank 1,629, with a cone of 20 networks [caida-asrank-as15169]. Show one dataset per screen; do not mix 318 and 327.

**Do not call the seven "Google's providers" on screen.** The types are inferences of an algorithm. Google's own page explains one case: at Layer 3 exchanges, "Google establishes a single BGP session ... with a dedicated Autonomous System Number (ASN) managed by the IXP" [google-peering-options]. Routes then flow as if the exchange's AS were a provider. A small Dutch network as Google's provider is almost certainly an artefact. Say "links" or "neighbours". In Explore, show the inferred type with the word "inferred".

Careful with names: AS64269 belongs to "Meta Networks Inc". That is not Meta Platforms (Facebook, AS32934).

### Recognisable direct neighbours

These are direct neighbours of AS15169 in the data. Small labels are safe for them:

| Label | AS | Inferred type |
|---|---|---|
| Lumen | 3356 | provider (see above) |
| Arelion | 1299 | peer |
| GTT | 3257 | peer |
| NTT | 2914 | peer |
| Tata Communications | 6453 | provider (see above) |
| Hurricane Electric | 6939 | peer |
| Telecom Italia Sparkle | 6762 | provider (see above) |
| Zayo | 6461 | peer |
| PCCW Global | 3491 | peer |
| Vodafone | 1273 | peer |
| Orange | 5511 | peer |
| Deutsche Telekom | 3320 | peer |
| AT&T | 7018 | peer |
| Verizon | 701 | peer |
| Comcast | 7922 | peer |
| Liberty Global | 6830 | peer |
| Telstra International | 4637 | peer |
| KDDI | 2516 | peer |
| China Mobile International | 58453 | peer |
| Angola Cables | 37468 | peer |
| SEACOM | 37100 | peer |
| Vodacom | 36994 | peer |

The full list of 318, with names, cones and types, is in `google.json`.

### Not direct neighbours in this data

**Cloudflare, Amazon, Microsoft and Meta are not direct neighbours of AS15169 in the data.** Neither are Netflix, Akamai, Fastly, Apple or Cogent. Each is two links away, over many paths: Cloudflare (AS13335) over 272 different neighbours of AS15169, Amazon (AS16509) 269, Microsoft (AS8075) 243, Meta (AS32934) 257 [calc-as15169-rings].

So the scene must not draw a line from Google to any of them. It can reveal them as the second ring, along an observed path, for example Google – Lumen – Cloudflare. The panel must say why:

- Two content networks that peer privately usually keep each other's routes to themselves and their customers. Public route collectors then never see the link. **Not observed does not mean not connected.**
- A single RouteViews collector saw only 51 of AS15169's 318 links; all 51 are in CAIDA's list (`routeviews-check.json`). More vantage points reveal more links, never all.

## Facts about Google's network for the panel

All from Google's peering site [google-peering-infrastructure], [google-peering-options]:

- Three parts: data centres, edge points of presence, and edge nodes (Google Global Cache).
- Google is "present at over 100 interconnection facilities around the world".
- Edge nodes are "Google-supplied servers inside" other networks. Traffic served from them does not cross an AS15169 link at all.
- Peering policy: "selective", "settlement free". Google "no longer accepts new public peering requests at Internet Exchanges".

PeeringDB, Google's self-entry, lists 152 exchange connections and 135 facilities [peeringdb-net-433]. Use these only to check; PeeringDB's terms forbid copying its data without permission (`peeringdb-acceptable-use` in `data/sources/geographic-data.json`).

## What the scene must not claim

- That AS15169 is "Google" in full, or that all Google traffic uses it.
- That Google connects directly to Cloudflare, Amazon, Microsoft or Meta (not in this data), or that it does not (unknown).
- That a link is a cable, carries a known amount of traffic, or is a contract.
- That the seven "providers" sell transit to Google.
- That AS15169 is the centre of the Internet. In the layout it is one well-connected network among many; the big transit networks sit nearer the middle.

## Open questions

- Which AS numbers Google actually uses for which services is not public beyond the PeeringDB list.
- Whether AS151231 has anything to do with Google.
