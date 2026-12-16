# Humans and machines: how much of the web is automated

Checked on 2026-12-16. Data: `data/raw/machines/bots.json` (72 measurements and one monthly series). Sources: `data/sources/machines-bots.json`. Names in `code` are record ids in the first file.

## Result

**Base for the picture of 100 units: Cloudflare Radar, Year in Review 2025, requests for HTML pages, 1 January to 2 December 2025.** It is the only source found for sites of all kinds whose publisher prints the complete distribution, names the unit and the period, and documents how a client is classified.

| Of all requests for HTML pages | Printed | Units of 100 |
|---|---|---|
| Automated, not on the AI list and not Googlebot ("non-AI bot") | 47.9% | 48 |
| People ("human") | 43.5% | 43 |
| Googlebot | 4.5% | 5 |
| AI bots other than Googlebot | 4.2% | 4 |

The printed values add up to 100.1. The units come from the largest remainder method after division by 100.1. Use the printed values for labels. The automated part is 56.6% as the sum of the printed values, or 56.5% as 100 − 43.5. Either way it fills 57 units.

**Sentence this allows:** "Of every 100 requests for a web page on Cloudflare's network in 2025, about 57 came from machines and 43 from people."

It does not allow "more than half of the Internet", "of all traffic" or "of all visitors". It also needs a visible change of meaning: in Part 02 a drive stood for bytes of downloads, and here it stands for requests.

**The second fact the story needs: count every file instead of only pages, and the share falls to around 30%** (`cf-2025-all-bots`, Cloudflare, July 2025). Same network, same year, same classifier.

## Why published shares range from 30 to more than 50%

| Source | Automated | What is counted | Period |
|---|---|---|---|
| Cloudflare | around 30% | All HTTP requests | Mid-2025 |
| Fastly | 37% | "Observed Internet traffic" | First quarter of 2025 |
| Akamai | 42% | "Overall web traffic", not defined | Not stated, published June 2024 |
| Fastly | 45.1% to 51.3% | All requests, including API clients and mobile apps | January to August 2026 |
| Imperva | 51%, 53% | "Web traffic", not defined | 2024, 2025 |
| Cloudflare | 56.5% | Requests for HTML pages | 2025 |

1. **Unit.** This has the largest effect we can show. A browser loads a page and then its images, scripts and data; bots more often ask only for the page. A secondary source gives both counts for November 2026 from the same Radar data: 38.94% of all requests and 63.01% of page requests.
2. **Definition.** Fastly's "automated clients" are mostly "everyday traffic like API clients, mobile apps, and search engines". An app on a person's phone can count. With Cloudflare, a bot score below 30 counts as automated.
3. **Population.** Each company sees only its customers. Sites that buy bot protection are sites that have bots. Fastly's share runs from about 20% (financial services, public sector) to 61% (commerce).
4. **Undetected bots.** Every source counts what it cannot unmask as human.
5. **Care.** Fastly gives two values for January 2026 (49% and 45.1%). Imperva gives two versions of 2023 (bad bots 32 and 33%), and the areas of its chart do not match its labels.

These shares must not be averaged or shown as one range with one meaning.

## What the automated clients are

No source breaks down all automated requests by purpose. Cloudflare could identify only 7% of bot requests in 2023-24 (`cf-2024-verified`), and Fastly 1% in the third quarter of 2026. Unidentified does not mean malicious: Fastly says that much of it is harmless.

We found three usable distributions. Each has its own base, so show one of them, or show them apart.

| Purpose of AI crawlers, 12 months to July 2025 | Share | Acts for a person? |
|---|---|---|
| Training | 80% | No |
| Search index | 18% | Indirectly |
| User action: someone asked an assistant, which fetches the page | 2% | Yes |

Source: `cf-2025-purpose`. Googlebot and Bingbot are not in this base.

| Crawlers with a stated purpose, June 2026 | Share |
|---|---|
| Training | 51.8% |
| Mixed: one crawler for search and AI (Googlebot, Bingbot) | 36.6% |
| Search | 8.6% |
| User action and undeclared, not printed | 3.0% (remainder) |

Source: `cf-2026-purpose`. This base includes Googlebot and Bingbot, so 80% and 51.8% are not a decline.

The third, verified bots by category in November 2026 (`cf-2026-11-verified`), is the only complete list with monitoring, previews and feeds: search 35.19%, AI crawlers 15.68%, AI assistants 11.05%, page previews 10.36%, SEO 9.22%, monitoring 9.20%, advertising 7.22%, security 1.13%, research 0.82%, other 0.14%. It is secondary, covers only verified bots, and its categories changed during the year. AI assistants rose from 0.44% to 11.05% in two months because Cloudflare began to count two more agents.

**Who acts for a person:**

- Directly: AI assistants and agents that fetch a page on request, and page previews for a shared link. The classification of previews is ours.
- The share of AI requests made on request depends on the network: 2% on Cloudflare (to July 2025), almost 20% on Fastly (April to July 2025) and 15% (May 2026), 15% at Imperva (2025). On publishers' sites that use TollBit, such bots made more requests than training bots.
- Growth: on Cloudflare this traffic rose more than 15-fold (heading) or 21-fold (text) during 2025, from a very small base. Fastly reports that one provider's fetcher fell by 90% from January to September 2026, because the provider seems to answer from its own index. Do not extrapolate.
- An agent that drives a normal browser may be counted as a person, as another bot or as an assistant.

**Attacks and scraping** have no usable share. Imperva's "bad bots" (40% in 2025) is the vendor's own definition on an unstated base. Account takeover and log-in figures are growth rates or shares of attacks.

## Wikimedia: the only open data

The API needs no account, is under CC0, gives counts instead of percentages, and covers one fixed family of sites. It separates bots that identify themselves from bots that had to be detected.

| Page views, July to November 2026 | Views | Share | Units of 100 |
|---|---|---|---|
| Not identified as automated | 58.7 billion | 42.7% | 43 |
| Bots that identify themselves | 31.1 billion | 22.7% | 23 |
| Bots found by their behaviour | 47.5 billion | 34.6% | 34 |
| All | 137.4 billion | | 100 |

**Sentence this allows:** "Of the page views on Wikipedia and its sister projects from July to November 2026, 43% were by people as far as the detection can tell."

It stands for Wikimedia only, which is a favourite target of bots. We recommend it as a second example and not as the main picture.

## Change since 2023

**No series has both a fixed base and a fixed method, so show no growth rate for the automated share.**

| Series | Values | Problem |
|---|---|---|
| Cloudflare, all requests | 30% (February 2023), 31.2% (April 2023 to March 2024), around 30% (mid-2025) | New customers; the model is retrained |
| The same, secondary | 28.32% (November 2025), 38.94% (November 2026) | Not checked at Radar. The daily average jumped from 35.16 to 39.63% around 24 September 2026, without an explanation |
| Imperva | 49.6% (2023), 51% (2024), 53% (2025) | Base and unit unknown |
| Wikimedia, "user" views | 63.5% (2023), 63.6% (2024), 58.1% (2025), 48.9% (January to November 2026) | Detection changed with effect from March 2025, December 2025 and June 2026 |
| Fastly, AI requests | about +30% (January to May 2026) | Fixed set of customers, but only five months, and only AI |

**Sentence this allows:** "From 2023 to mid-2025, Cloudflare reported about 30% of all requests as automated each time." The rise in 2026 is likely real, because Fastly and Wikimedia point the same way, but its size is not established.

**"Bots overtook humans in 2026" is wrong on Cloudflare's own data.** The news of June 2026 (57.4% against 42.6%) concerns page requests, and by that measure machines were already ahead on average in 2025. For all requests they were not ahead in November 2026 either, according to the secondary source.

## Bytes, and the 9.2 ZB of Part 01

**Nothing can be said about how much of the 9.2 ZB is automated.**

- We found no published share of bytes, from any source. All shares above count requests or page views. Cloudflare's own traffic growth figure leaves bots out.
- A request can fetch a few bytes or a film, so a share of requests says nothing about bytes.
- **Most crawler traffic is probably outside the 9.2 ZB.** ITU measures at the access point of end users (`itu-handbook-2026` in `internet-traffic.json`). A crawler in a data centre that reads a server in another data centre does not pass one. This is our conclusion from the definition. In 2025 at least 29.6% of bot requests on Cloudflare came from three cloud companies; the place of the rest is not given.
- Some automated traffic is inside, for example bots that use home connections, updates and backups. Nobody states how much.

The only figure in bytes is growth: Wikimedia's bandwidth for media downloads rose by 50% between January 2024 and April 2025, which it attributes mainly to scrapers.

**Sentence this allows:** "These are requests, not bytes. We found no published figure for how much of the world's data machines move."

## What must not be said

- "More than half of the Internet / of all traffic is bots." True only for page requests on one network.
- Any product of 9.2 ZB and a share from this file.
- "Bots are attacks", or "48% are bad bots".
- "AI is taking over the web": AI bots made 4.2% of page requests in 2025.
- "43.5% of visitors are human." Requests are not visitors or people.
- 9.2% as a share of pages next to 9.2 ZB. The secondary source gives 9.20% of requests as HTML; the match is a coincidence.

## Rejected or limited sources

| Source | Reason |
|---|---|
| Cloudflare Year in Review 2026 | Not published by 2026-12-16 (the address returns 404; the newest posts on the blog are from 14 December). The 2025 edition came out on 15 December. Check again before release |
| Cloudflare Year in Review 2024 and 2023 | No split between humans and bots, only where bots come from |
| Cloudflare Radar, live pages | They refuse automated readers. We did not try to get around this. The API needs an account |
| Cloudflare, July 2026 post: "more than 50% of traffic on the Internet" | No unit named |
| Two secondary sources that quote Radar | Newer (August and November 2026) and consistent, but not checked at the source. Context only |
| Imperva/Thales 2024 to 2026 | Population, unit and method not stated. We read the 2026 PDF, which a search result links directly, and the open web page with three years of values. The 2025 edition has a form; not read |
| Fastly reports | Behind a form. Only the open articles were read |
| Akamai 2024 to 2026 | Press releases without period or definition |
| HUMAN Security | Site refuses automated readers. The press release gives growth but no share |
| DataDome | Site refuses automated readers. Nothing used |
| TollBit | Publishers only, number of sites not found |
| Vercel | Counts for crawlers, without humans or a total |
| Research papers | Abstracts seen on arXiv, for example 2505.21733 (one institution, 40 days) and 2603.28546 (4.6 million requests). None measures a share for a broad set of sites |
| Regulators | None with its own measurement found. The British CMA's decision on Google (June 2026, footnote 172) cites a commercial website for crawl shares |

## Definitions

- **Automated (Cloudflare):** bot score 1 to 29, from rules and a machine-learning model. Human: 30 to 99. The documentation warns that "bot scores can shift as the model learns".
- **Verified bot:** identity confirmed and listed by Cloudflare.
- **AI bot:** recognised by its user agent. Agents that do not name themselves are missing.
- **Page view (Wikimedia):** successful request for the content of a page, by browser or app. "spider" names itself, "automated" is detected, "user" is the rest.

## Open points for the site's owner

1. A free Radar token would allow a check of the November 2026 values and a full-year 2026 base. It needs an account, and the data are under CC BY-NC 4.0 (no commercial use).
2. Cloudflare's blog shows no open licence. Cite the figures and draw our own picture. Numbers alone are generally not protected; this is our reading, not legal advice.
3. The Year in Review 2026 is probably due within days.

## Retrieval

Working copies are in `.work/part-03/bots/`, outside the repository. Web pages change, so checksums are given only for files. `tools/build.py` there checks most printed values against the saved page texts; values from charts, Akamai and TollBit were compared by eye.

- **Cloudflare 2025:** https://blog.cloudflare.com/radar-2025-year-in-review/. Chart: https://blog.cloudflare.com/_emdash/api/media/file/01KW47YRMKHPF8V9PEXJ7H37D3.png (128,587 bytes)
  `bd57a975e421cb4dc2365101b1402184f983a9fd0a385a9e3a7e2b0522675278`
- **Cloudflare 2026, purposes:** https://blog.cloudflare.com/agentic-internet-bot-report/. Chart: https://blog.cloudflare.com/_emdash/api/media/file/01KWW2PKVMFJN7NB1N7VB3F5QZ.png (105,117 bytes)
  `b0d13a5b752131f94675945c7b23c786e3999609996ecdafd49b55bd5c73db2f`
- **Imperva 2026:** https://www.imperva.com/resources/reports/2026-Thales-Bad-Bot-Report.pdf (2,348,743 bytes, created 2026-04-30)
  `be5677c13e79dfb753677796b8f2dd4582c3dd7be540c4a1f8f084fc29e13287`
- **CMA:** https://assets.publishing.service.gov.uk/media/6a1f0098b95db968c8f3bdb9/Publisher_CR_final_decision.pdf (988,344 bytes)
  `a907fbb3920cba42c4b4209912effc36f2eed662b5807f0728e7738ba6f1e59e`
- **Wikimedia:** `curl https://wikimedia.org/api/rest_v1/metrics/pageviews/aggregate/all-projects/all-access/<agent>/monthly/2015070100/2026120100`
  - all-agents `26add006e5c11572b0659a308ea3829270691d56b3e48eb4f2cad932779c0dbd`
  - user `a4e91d165a9ab256a174cdaf654a5d9f1d0250890d840acf3674357c32a3cedf`
  - spider `09cddc0eaeaf7c7f05d5213d846a35f9cc532f016e264865a942496e3e41f746`
  - automated `45020fb77df90b5c110654ec1ef3f28b72dde5b3110e49f2197a89efb075be4e`

Search queries, all on 2026-12-16:

- Cloudflare Radar 2026 Year in Review bots HTML requests share AI bots Googlebot human traffic
- "Year in Review" Cloudflare Radar December 2026 Internet trends insights predictions blog.cloudflare.com
- Cloudflare blog 2026 bots HTML requests human traffic share Radar "bot traffic" exceeds human methodology AI agents Matthew Prince 57.5%
- Cloudflare Radar documentation bot traffic HTML requests "bot score" classification human vs bot "likely human" radar glossary developers.cloudflare.com radar bot class
- Cloudflare Radar worldwide bot traffic share of all HTTP requests 2026 "likely automated" percent human 61% bots 39% October November 2026
- 2026 Bad Bot Report Thales Imperva automated traffic percent of all internet traffic human bad bots good bots
- HUMAN Security 2026 State of AI Traffic Cyberthreat Benchmark Report automated traffic share of total traffic training crawlers scrapers agentic percent press release
- Akamai State of the Internet AI bots "of total bot traffic" 2025 2026 AI training crawlers fetchers search crawlers share percent publishing report
- CMA Google general search final decision fair ranking publisher controls Googlebot crawler 2026 conduct requirement evidence share of crawler traffic

On arXiv, through its public API: "web crawlers" with robots.txt and traffic; "bot traffic" with web; "AI crawlers"; "automated traffic" with web; crawlers with "server logs".

## Not checked

- **The search was cut short.** The shared limit for web searches was reached several times. Not run: searches for studies that measure bytes, for other regulators (Ofcom, the EU), for DataDome 2026 and for the method of Imperva's 2024 edition. "We found none" therefore means none in the sources above.
- Whether requests that Cloudflare blocked are part of the 2025 distribution. The page does not say.
- The first requests to Cloudflare, Radar and Imperva on the same day were sent with the name of a normal browser; later ones with the name of the tool. Radar refused both.
