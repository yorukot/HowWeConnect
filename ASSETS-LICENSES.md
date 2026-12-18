# Assets, fonts and editorial content

The [MIT License](LICENSE) covers the original software, including the code used to generate
models and textures. No general reuse license is granted here for the project's own models,
textures, illustrations, logo, editorial text, translations or other creative assets.
Third-party components retain their respective terms.

Use the [file inventory](docs/assets.md) for individual inputs and modifications, the
[data notices](DATA-LICENSES.md) for datasets and the [software and font notices](static/licenses.txt)
for the full license texts shipped with the site.

## Copernicus WorldDEM-30

The terrain near Toucheng in `static/assets/models/coast-1k.glb`, `landing-1k.glb` and
`data/processed/ocean/coast.npz` uses modified Copernicus DEM GLO-30 heights.
Retain both notices under [Article 6](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf#page=2).

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH
> 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

> 依法或受委託負責 Copernicus 計畫的機構，對 Copernicus WorldDEM-30 的任何使用均不承擔責任。

The second notice is the Traditional Chinese translation of the liability disclaimer in Article 6(c).
The [English credits](src/lib/i18n/locales/en/info.ts) include the original wording. Article 6 also
prohibits implying official endorsement and requires passing these obligations on when granting
further distribution rights.

## Maps and terrain

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
  Simplified geographic data from OpenStreetMap are available under the
  [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  Keep the map credit visible and preserve access to the [modified cable and landing data](static/assets/cables/openstreetmap.geojson)
  and [map processing instructions](static/openstreetmap-method.txt). See the
  [open questions](docs/assets.md#open-questions) about reproducibility.
- Taiwan's Ministry of the Interior supplied the two elevation models used near Yilan.
  內政部 2025《2025年版全臺灣20公尺網格數值地形模型DTM資料》及內政部 2020《2020年版全臺灣及部分離島20公尺網格數值地形模型DTM資料》。
  此開放資料依[政府資料開放授權條款第 1 版](https://data.gov.tw/license)進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。
- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) coastlines and boundaries
  are public domain. The [Mapzen Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
  combine several providers. Keep the relevant source credits for each area. Contains information
  licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada)
  and the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc).
- Terrain and ocean profiles incorporate [NOAA ETOPO 2022](https://doi.org/10.25921/fd45-gt74)
  and the [GEBCO_2026 Grid](https://doi.org/10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa)
  by the GEBCO Bathymetric Compilation Group. The profiles and routes are illustrative and
  unsuitable for navigation.
- [Cable routes and landing points](docs/assets.md#submarine-cables-and-hubs) combine calculated
  paths and selected chart data. The chart providers, applicable licenses and required credits
  are listed separately in the inventory and in the site credits.
- The shaded Moon image combines color and elevation data from NASA's Scientific Visualization
  Studio, [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), under [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

## Fonts and reference images

Newsreader, Instrument Sans, Chiron Sung HK, Chiron Hei HK, Noto Serif JP, Noto Sans JP and the
fonts used in rendered textures are distributed or used under the SIL Open Font License 1.1.
Keep the applicable copyright and license texts with copies of the fonts, including subsets.
See [font sources and modifications](docs/assets.md#fonts).

Reference photographs in the repository have individual credits and licenses. Keep each image
with its entry in the [architecture notes](research/architectural-references/README.md) or
[remote connectivity notes](research/part-06/visual-references.md).
