# Astronomy, orbits, map data and cables

Retrieved 2026-12-16.

- Source records: `data/sources/astronomy.json`, `data/sources/geographic-data.json`
- Data: `data/raw/cables/` (see [research/cables](../cables/README.md)), `data/raw/network-hubs.json`
- Recomputation: `python3 scripts/data/verify_comparisons.py`

## Main findings

1. **Do not ship TeleGeography's cable data.** Its CC licence covers maps and
   screenshots, not the route data, which needs a paid licence. The licence is
   also CC BY-SA 4.0, not CC BY-NC-SA.
2. **The ISS truss is 94 m long, not 109 m.** 109 m is the full width, tip to tip
   across the solar arrays.
3. **The ISS is still in operation.** NASA reported Expedition 75 at work on
   15 December 2026. It was then at about 424 km, not 400 km.
4. **"Starlink at 550 km" is out of date.** SpaceX planned to lower about 4,400
   satellites to about 480 km during 2026. Completion was not confirmed.

## Values to use

| Quantity | Value | Source |
| --- | --- | --- |
| Earth mean, equatorial, polar radius | 6,371.0, 6,378.137, 6,356.752 km | NASA NSSDCA |
| Moon mean radius | 1,737.4 km | NASA NSSDCA |
| Earth to Moon, centre to centre | 384,400 km | NASA Space Place, NSSDCA |
| Mean perigee and apogee | 363,300 and 405,500 km | NASA NSSDCA |
| Earth to Moon, surface to surface | 376,291.6 km | Computed |
| Kármán line | 100 km | NASA Science |
| ISS altitude | about 400 km; NASA range 370 to 460 km | NASA |
| ISS inclination | 51.6° | NASA |
| ISS size | 109 m across arrays; truss 94 m | NASA |
| ISS original array wing (8) | 112 × 39 ft (34.1 × 11.9 m) | NASA |
| ISS iROSA array | 18.2 × 6 m | NASA |
| GPS | 20,200 km | GPS.gov |
| Geostationary | 35,786 km | ESA |
| Upper limit of low Earth orbit | 2,000 km | ESA |

All of these were read on the page. The Starlink figures come from Space.com.

For satellites, label the low orbit "about 500 km" or give the year with 550 km.

## Computed comparisons

| Comparison | Result |
| --- | --- |
| 10⁹ drives at 19.99 mm | 19,990 km = 1.569 mean Earth diameters |
| Earth's surface to the Moon's far side | 379,766.4 km |

The last row assumes a straight line through both centres, starting on the
side of Earth that faces the Moon. 384,400 km is the semi-major axis. Averaged
over time the distance is about 384,979 km, which is why some NASA text says
385,000 km.

## Disagreements between sources

- **Closest and farthest Moon:** Space Place gives 362,600 and 405,399 km. The
  fact sheet gives 363,300 and 405,500 km as means.
- **ISS width:** 109 m is converted to 356 ft on one NASA page and 358 ft on another.
- **ISS altitude:** one NASA page equates 200 nautical miles with 400 km. It is 370 km.
- **Edge of space:** McDowell (2018) proposes 80 km. The FAI's own statement
  refused access, so its current position was not read.

## Map data and licences

Full URLs and sizes are in `data/sources/geographic-data.json`.

| Data | Licence | Smallest useful file |
| --- | --- | --- |
| Natural Earth vectors | Public domain | 110m land GeoJSON, 138 KB; 50m, 1.6 MB |
| Natural Earth rasters | Public domain | SR_50M 11.4 MB; OB_50M 50.9 MB |
| NOAA ETOPO 2022 | Free for any use; cite NOAA | 60 arc-second GeoTIFF, 466 MB |
| ETOPO 2022 through ERDDAP | Free to use and redistribute | 10 arc-minute NetCDF, 9.4 MB |
| NASA CGI Moon Kit | No US copyright; credit NASA's SVS | 2K color 458 KB; displacement 2.1 MB |
| TeleGeography route data | Paid licence | Rejected |
| PeeringDB | No reproduction without permission | Rejected |

ETOPO citation: NOAA National Centers for Environmental Information. 2022: ETOPO
2022 15 Arc-Second Global Relief Model. DOI 10.25921/fd45-gt74.

### TeleGeography in detail

- Maps: "Any reference to a TeleGeography map, URL, or any related screen capture
  is made available under the Creative Commons License: Attribution-ShareAlike 4.0
  International (CC BY-SA 4.0)."
- Data: "Access to the underlying databases remains restricted to paying
  subscribers."
- The public JSON files carry no licence statement, so they give no permission.
- Where the credit may go: the page only says TeleGeography "must be properly
  credited". CC BY-SA 4.0 itself allows any reasonable manner, so an information
  panel would probably do for a screenshot. This does not help with the data.

## Cable systems file

Update, December 17, 2026: this section describes the first cable file, as it was when this note was written. It has been replaced. The records are now in the region files of `data/raw/cables/` (598 records; `ids.json` lists 593 systems). `scripts/data/build_cables.py` takes a route from an openly licensed chart where there is one, and elsewhere computes the cheapest way through water between two landings; the records hold no waypoints. No file uses `overlandToNext` any more. `src/lib/data/cable-facts.json` counts 593 systems and 1,620 landings. The method and its limits are in [research/cables](../cables/README.md). The rest of this section is kept as a record of the first file.

38 systems and 149 landing places, with 420 added ocean waypoints.

- **Landings and dates** come from each system's Wikipedia article. They were not
  checked against operators.
- **Coordinates** are Wikidata town or district centres, not the beach.
- **Waypoints are our own.** A shortest-path search kept routes off Natural Earth
  1:50m land. They are not surveyed routes.
- Every leg was tested as a great circle. No leg crosses land more than 45 km from
  a landing, apart from legs marked as overland.
- The Palk Strait and the Strait of Messina were closed to the search. Havfrue was
  sent north of Scotland by hand.
- `"overlandToNext": true` is an extra key on seven points in Egypt and Thailand
  and one in Auckland. Draw those legs differently or leave them out.
- Branches are simplified. Some systems omit side landings, for example Curie to
  Panama, EllaLink to Madeira and Cabo Verde, and Havfrue to Ireland and Norway.
- The 2Africa route shows the core system declared complete in November 2025. Not
  every landing is confirmed to be in service.

Suggested label: "Simplified routes between documented landing places. Not for
navigation."

Left out on purpose: SEA-ME-WE 3, TAT-14 and Columbus III are retired.
SEA-ME-WE 6 is not due in service until late 2027. The Asia-America Gateway
article has no landing list.

## Network hubs file

50 cities. The exchange was confirmed on the operator's own site for 36 and in
Wikipedia's list of Internet exchange points for 14. It is a selection, not a
ranking.

A first version used PeeringDB. It was deleted after its policy was read.

## Searches

- International Space Station status in December 2026
- ISS altitude, inclination, array and iROSA dimensions on nasa.gov
- Starlink altitude 2026; Kármán line, FAI and McDowell
- TeleGeography submarine cable map licence
- ETOPO on NOAA and ERDDAP servers
