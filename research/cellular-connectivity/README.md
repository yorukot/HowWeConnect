# Cellular connectivity: from a phone to a rooftop site

Retrieved 16 December 2026. Values: `data/raw/connectivity/cellular.json`. Sources: `data/sources/connectivity-cellular.json` (ids in brackets). Drawing: `site.svg`. How a site is joined to the rest of the network: `research/network-backhaul/README.md`.

## Result

**What to say**

| Topic | Wording | Basis |
| --- | --- | --- |
| Base station | A base station sends and receives radio signals, so that phones can reach the network. | Taiwanese rules, Art. 2 [tw-base-station-rules]; ITU-T K.97, clause 3 [itu-t-k97] |
| Narration | Even wireless networks rely on physical infrastructure. | Confirmed as it stands. Antennas, cabinets, power and cables are described in [uk-code-wireless-2022], paragraph 30 |
| Number in Taiwan | At the end of November 2026, operators in Taiwan held 128,349 base station licences: 60,383 for 4G and 67,966 for 5G. One site can hold several. | Our sum of NCC open data [ncc-base-stations] |
| Distance | In a dense city the next base station is often planned to be a few hundred metres away or less. | ITU test layouts: 200 m and 500 m between sites [itu-r-m2412]. Planning assumption, not a measurement |

**What to model**

Three thin steel pipes on the roof of the stair tower, joined by rails and stays. Each pipe carries one sector: a tall 4G panel on top, a short 5G active antenna below it, and a radio unit on the back. Black cables run over the tower roof and down the wall to two cabinets on the main roof. A fibre goes from the cabinet into the building. See `site.svg`.

| Part | Size in mm | Source |
| --- | --- | --- |
| 4G panel antenna | 1400 high, 350 wide, 208 deep. Others up to 2533 high and 498 wide | [andrew-rvv-65a-r3] and others |
| 5G active antenna | 730 x 395 x 160 | [huawei-aau5639w] |
| Radio unit | 457 x 276 x 123, as a stand-in | [baicells-nova249] |
| Pipe | 89 diameter (60 to 115 possible), 4000 long | diameter: data sheets; length: our decision |
| Gap from pipe to antenna | 85 for the panel, 100 for the 5G unit | [andrew-t-029-gl-e], [huawei-aau5639w] |
| Tilt | 3 degrees for the panel (0 to 8 possible), 4 degrees for the 5G unit | range: data sheets; choice: ours |
| Sectors | three, 120 degrees apart | three per site: [itu-r-m2412]; equal spacing: ours |
| Cabinet | 1750 high, 700 wide, 710 deep, two of them | size: [alpha-awc8060]; number: ours |
| Cables | 18.3 fibre and power, 13.7 coaxial jumper | [andrew-hft206], [rfs-scf12-50j] |
| Cable ladder | 356 wide | [sitepro1-wcl4] |
| Lightning rod | 12 diameter, 1000 above the pipe | at least 10 and 1000: [itu-t-k112] |
| Whole site | rods end 7800 above the main roof | our decision |

## Evidence

### How the parts are joined

Panel antenna, coaxial jumpers, radio unit, fibre and power cable, baseband in the cabinet, backhaul. ITU-T K.97 describes this chain: the radio unit "is installed very close to the antenna and is, in general, connected to the antenna by a coaxial feeder cable and to BBU by an optical fibre cable". It gets direct current from the rectifier.

A 5G active antenna holds antenna and radio in one housing. Its sheet lists two optical ports and one power port, all in the bottom edge. It needs no coaxial jumpers.

ITU-T K.112, clause 7, covers sites on roofs. Equipment room, antennas, feeders and GPS stand inside the protection zone of the lightning rods. Ladder, pipes, racks and cabinets are bonded together. The cable tray should not run along the edge of the roof. Figures 20 and 21 show three poles with rods, cable racks and an equipment room, as in our drawing.

### Number of base stations

NCC dataset 22592, rows for 30 November 2026, 22 counties and cities, three operators. The unit is the licence. A licence is needed for a large base station, more than 10 W. The other NCC table [ncc-cositing] shows why this is not a number of places: 97.0 percent of the 5G licences and 84.0 percent of the 4G licences share a building, place or structure with another station.

Taipei City has 6,389 licences for 4G and 7,444 for 5G.

### Distance

ITU-R M.2412 defines layouts for computer simulation. In the dense urban layout the sites are 200 m apart, in the urban macro layout 500 m. On a regular hexagonal layout the farthest point is then 115 m or 289 m from a site, and the mean distance is 70 m or 175 m (our calculation). No measured distance for a Taiwanese city was found.

### Appearance in Taiwan

Based on six photographs of five places (Hsinchu, New Taipei, two in Dongshi or its surroundings, Taichung). The sample is small and none is from Taipei City. Sizes read from pictures are within about 20 percent.

Typical in the two detailed pictures:

- many thin galvanised pipes close together, on the stair and water-tank tower or on the roof near the parapet;
- narrow white, grey and ivory panels at two or more heights, with shorter white units below;
- lightning rods with a forked tip, held beside the pipe by two black insulators;
- thick black cable bundles, in open ladders or white trunking down the wall;
- an equipment room of insulated panels on the main roof, next to water tanks and air conditioners.

Also seen: boxes on slotted-angle frames along a parapet, white boards around the top of a tower, a false water tank, one microwave dish of about 0.6 m. The rules ask for neat rows or screens (Art. 16) and allow base stations on power, signal and lamp poles (Art. 14). No photograph of a small cell in Taiwan was found.

Differences between our model and the photographs: real sites are more crowded, often because several operators share them. They have equipment rooms where we show two cabinets. Our model is a small site of one operator.

| Photograph (Wikimedia Commons) | Author, date, licence |
| --- | --- |
| [Antennas on the roof of a building in Hsinchu](https://commons.wikimedia.org/wiki/File:Antennas_and_electronic_communications_equipments_on_roof_of_NHPB_Zhulin_Branch_20210328.jpg), best reference | Lokseng01, 2021, CC BY-SA 4.0 |
| [The same building from the street](https://commons.wikimedia.org/wiki/File:NHPB_Zhulin_Branch_20231021.jpg) | Solomon203, 2023, CC BY-SA 4.0 |
| [Base station in New Taipei](https://commons.wikimedia.org/wiki/File:Mobile_phone_base_station_in_New_Taipei.png) | RwysTC, 2025, CC0 |
| [Boxes on a parapet in Taichung](https://commons.wikimedia.org/wiki/File:Cell_cabinets_CHT_9560_Taichung.jpg) | Jidanni, 2021, CC BY-SA 4.0 |
| [Cables below white boards, central Taiwan](https://commons.wikimedia.org/wiki/File:Telltale_cell_tower_cables.jpg) | Jidanni, 2025, CC0 |
| [False water tank, Dongshi](https://commons.wikimedia.org/wiki/File:Phony_water_tank_real_cell_tower.jpg) | Jidanni, 2020, CC BY-SA 4.0 |

No photograph is copied into the repository.

## Rejected

- **Licences per square kilometre as a distance.** 2,818 licences of one operator in Taipei would give a mean spacing of about 330 m. But licences are not sites, and the city area contains mountains.
- **Change from 2024 to 2025.** The 4G count falls from 87,508 to 58,905 because former 3G stations are left out from 31 December 2025.
- **Data sheets on document-sharing sites.** Copies without the maker's permission.
- **Assembly drawings marked as proprietary.** Only figures from the maker's public product page are used.
- **The height of 1229 mm in one antenna sheet** [cellmax-cma-12075]. It does not fit the box of 2260 mm in the same sheet.

## What must not be said

- 128,349 sites, masts, towers or buildings. The unit is the licence.
- That the distance is measured.
- That the model shows a real site, or that a certain maker's equipment is used in Taiwan.
- That the 5G unit sits inside a closed box. The sheet used here forbids it for that unit.
- Anything about health effects. Not examined.

## Open questions

- No open data sheet of a plain remote radio unit was found. The stand-in also contains the baseband.
- The size of the GPS antenna is an assumption.
- Taiwanese building rules for the height of masts on roofs were not checked.
- The number of physical sites in Taiwan is not published in the two tables.
- The inside of the cabinets and the route of the fibre in the building are our decisions.

## Search

The shared search budget was used up for most queries. After that, pages were opened directly. Only the fourth query ran.

- `8-port 1710-2690 low band panel antenna datasheet dimensions`
- `NCC 行動寬頻 基地臺數 4G 5G 電臺執照 統計`
- `Ericsson AIR 6449 OR AIR 6419 Radio 4449`
- `5G massive MIMO active antenna unit 64T64R 3.5 GHz datasheet dimensions`

Refused automatic access and left alone: www.ncc.gov.tw, support.huawei.com, commscope.com, amphenol-antennas.com, fcc.gov, nec.com.
