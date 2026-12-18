# Data licenses

The [MIT License](LICENSE) covers the original software in How We Connect. Data keep their own
terms wherever they appear, including in source code, generated files and browser downloads.
The project grants no additional rights to third-party data.

Use the [file inventory](docs/assets.md) to identify the inputs to a file. The
[source records](data/sources/manifest.json) give the publisher, title, URL, date and recorded
terms. Some entries are references used to check a fact. A citation or a `redistributable` flag
alone does not grant permission to distribute a table.

## ITU

- Traffic and Internet use figures come from [Measuring digital development: Facts and Figures 2026](https://www.itu.int/dms_pub/itu-d/opb/ind/D-IND-ICT_MDD-2026-2-PDF-E.pdf#page=2),
  © ITU 2026, [CC BY-NC-SA 3.0 IGO](https://creativecommons.org/licenses/by-nc-sa/3.0/igo/).
  How We Connect calculated totals and rates and used the estimates to scale population points.
  Adaptations of this publication are shared under the same license. ITU does not endorse this project.
- The 3G and 4G coverage layers and `country-coverage.csv` use ITU indicators from
  [World Bank resource DR0095956](https://datacatalogfiles.worldbank.org/ddh-published/0067055/DR0095956/ITU_DH.csv).
  The files reflect the CC BY 4.0 label recorded for the World Bank release.
  [ITU DataHub](https://datahub.itu.int/about/) specifies CC BY-NC-SA 3.0 IGO for its own data.
  Confirm the [third-party terms](https://data.worldbank.org/summary-terms-of-use) for this release
  before relying on the CC BY label for reuse.
- The [working-time tables](data/processed/part-08/affordability/) combine selected fields from
  [ICT Price Baskets](https://www.itu.int/en/ITU-D/Statistics/Pages/ICTprices/default.aspx) with
  wage data. Permission to redistribute the spreadsheet fields remains unconfirmed. See the
  [ITU website terms](https://www.itu.int/en/about/Pages/terms-of-use.aspx).

## Speed and traffic

- **Ookla.** The country aggregates in `static/data/divide/atlas/speed-*.json` and the corresponding
  [processed results](data/processed/part-08/performance/) derived from Ookla are shared under
  [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Retain the attribution
  in each JSON file. Speedtest® by Ookla® Global Fixed and Mobile Network Performance Maps was
  accessed on 17 December 2026 from [AWS](https://registry.opendata.aws/speedtest-global-performance).
  Based on How We Connect's analysis of Speedtest® by Ookla® Global Fixed and Mobile Network
  Performance Maps for 2026 Q3. Ookla trademarks used under license and reprinted with permission.
- **Cloudflare Radar.** The request and network statistics use Radar data. API and downloaded
  data are [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The
  [Radar terms](https://radar.cloudflare.com/about) distinguish data from charts and reports.
- **Commercial reports.** The archived [download shares and company totals](data/processed/traffic-mix.json)
  are excluded from the website. Sandvine, AppLogic, Ericsson and other publishers retain their rights.
  Check the source terms before reproducing tables, including [traffic extracts](data/raw/traffic-mix/)
  from the [2024 Sandvine report](https://www.sandvine.com/hubfs/Sandvine_Redesign_2019/Downloads/2024/GIPR/GIPR%202024.pdf#page=14).

## CAIDA

The network diagram uses the following datasets with routing data from RouteViews and RIPE RIS.

- The CAIDA UCSD [AS Relationships Dataset, serial 2](https://catalog.caida.org/dataset/as_relationships_serial_2), 2026-12-01
- The CAIDA UCSD [AS Relationships Dataset, serial 1](https://catalog.caida.org/dataset/as_relationships_serial_1), customer cones, 2026-12-01
- The CAIDA UCSD [AS Organizations Dataset](https://catalog.caida.org/dataset/as_organizations), 2026-12-01

Under the [CAIDA Public AUA](https://www.caida.org/about/legal/aua/public_aua/), cite the datasets
and [report each publication](https://www.caida.org/catalog/datasets/publications/report-publication/),
including a web page, with a link or copy. Confirm permission for redistribution separately with
data-info@caida.org. This includes the [browser files](static/data/divide/topology/) and the
[processed tables](data/processed/part-08/topology/) such as `nodes.csv.gz` and `google.json`.
See [how the graph was made](research/part-08/as-topology.md).

## Other inputs

Keep each applicable attribution, source, license and description of changes with reused data.
The [asset notices](ASSETS-LICENSES.md) cover maps, terrain, cable routes and imagery.

| Input and changes | Terms |
| --- | --- |
| UN DESA Population Division, World Population Prospects 2024, medium variant. Population totals used in the atlas and sampled population points. | [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/) |
| [GeoNames](https://www.geonames.org/) settlements, selected World Bank and Our World in Data indicators, and [RouteViews](https://www.routeviews.org/routeviews/licenses/) routing data. Aggregated by location or network. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) where specified for the input. Check third-party indicator terms. |
| US Space Command basic orbital elements via CelesTrak, 2026-12-16. Positions calculated for the visualization. | [Space-Track redistribution terms](https://www.space-track.org/documentation) require citation. This permission covers basic SSA data only. |
| [GCAT](https://planet4589.org/space/gcat/) by J. McDowell. Operators and purposes classified and counted by How We Connect. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [HYG 4.4](https://codeberg.org/astronexus/hyg) by David Nash. The filtered and rounded star list embedded in [space.ts](src/lib/engine/actors/space.ts). | The adapted list remains [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). |
| [IANA protocol registries](https://www.iana.org/help/licensing-terms), [Measurement Lab](https://www.measurementlab.net/data/) speed data and Taiwan's [2025 digital access survey](https://moda.gov.tw/digital-affairs/digital-service/dv-survey/18672). | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| IPv6 adoption and IPv4 aggregates. | © [APNIC Labs](https://data1.labs.apnic.net/ipv6-data-format.html), attribution required for IPv6. AFRINIC, APNIC, ARIN, LACNIC and [RIPE NCC](https://www.ripe.net/about-us/legal/copyright-statement/) retain separate terms for registry data. |

## Taiwan

The following releases from 國家通訊傳播委員會 (National Communications Commission) are provided
under the [Open Government Data License, version 1.0](https://data.gov.tw/license).

- 2026-12-04 [寬頻上網帳號數](https://data.gov.tw/dataset/7164)
- 2013-12 [光纖用戶迴路及未來整體監理趨勢分析](https://data.gov.tw/dataset/10145)（台灣通訊學會）
- 2026-12-07 [行動通信業務基地臺統計數（區分縣市業者）](https://data.gov.tw/dataset/22592)
- 2026-12-03 [行動通信基地臺共站共構統計表](https://data.gov.tw/dataset/6877)

此開放資料依[政府資料開放授權條款](https://data.gov.tw/license)進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。
