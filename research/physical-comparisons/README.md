# Physical comparisons: person, building, Taipei 101, airliner

References for objects drawn to true scale beside the drive stack. Retrieved
2026-12-16.

- Source records: `data/sources/physical-comparisons.json`
- Recomputation: `python3 scripts/data/verify_comparisons.py`
- Space and orbit figures, map data and cables: `research/astronomy/README.md`

## Main findings

1. **A 1.75 m silhouette is a US man, not a world average.** US men average
   175.0 cm and US women 161.3 cm. World means at age 19 are 170.8 cm and
   158.6 cm, so the midpoint of the two is 164.7 cm.
2. **The Taipei 101 widths published in STRUCTURE magazine are wrong for the
   base.** It gives a 45.9 × 45.9 m footprint. The structural engineer's own
   elevation shows about 65 m at level 1 and about 47 m only at level 26.
3. **508 m is the figure to print.** The Skyscraper Center gives 508 m. 508.2 m
   was found only on Wikipedia. The pages of the building's own site that were
   read do not state a height in visible text.
4. **11 km is representative for airliners, but it is FL360, not a limit.**
   NASA sources say 35,000 ft (10.7 km) and "near 12 kilometers".

## Values to use

| Object | Value | Source | Basis |
| --- | --- | --- | --- |
| Person | 1.75 m, labelled "average US man" | CDC | Read through a page-fetch tool |
| Person, world mean at 19 | men 1.708 m, women 1.586 m | NCD-RisC | Read in the CSV |
| Residential storey | 3.1 m (2.7 m ceiling + 0.4 m) | NSW Apartment Design Guide | Read |
| Ground-floor storey | 3.7 m (3.3 m ceiling + 0.4 m) | NSW Apartment Design Guide | Read |
| Six-storey building | 19.2 m + 0.8 m parapet = 20 m | Computed | Parapet is our choice |
| Taipei 101 height | 508 m, 101 storeys | The Skyscraper Center | Read |
| Airliner altitude | 11 km (FL360 = 10.97 km) | NASA | Read |
| Airbus A320neo | 37.57 m long, 35.80 m span, 11.76 m high | Airbus | Read |
| Boeing 787-9 | 62.8 m long, 60.1 m span, 17.0 m high | Boeing | Read |

More A320neo dimensions: fuselage width 3.95 m, main gear track 7.59 m,
wheelbase 12.64 m. Airbus does not give engine or tailplane sizes on that page.

CTBUH's height calculator also uses 3.1 m for a residential storey and 3.9 m for
an office. That comes from a search snippet; the copy found refused access.

## Taipei 101 model dimensions

Source: slide 10 of the engineer of record's slides (Chang, Evergreen Consulting
Engineering). Heights are above level 1. "Printed" values are dimensions on the
drawing. "Measured" values were taken from its vector lines, scaled on the
printed 45.5 m column grid, and are good to about ±0.3 m (crown ±0.5 m).

| Part | Levels | Height, m | Facade width, m | Basis |
| --- | --- | --- | --- | --- |
| Base | 1 | 0 | 65.0 | Measured |
| Base taper | 7 | 37.8 | 59.2 | Measured |
| Base taper | 17 | 79.8 | 52.6 | Measured |
| Waist | 26 | 117.6 | 46.9 | Measured |
| Each module, bottom | 26, 34, ... 82 | 117.6 + 33.6 × n | 47.1 | Height printed, width measured |
| Each module, top | 34, 42, ... 90 | 151.2 + 33.6 × n | 52.6 | Height printed, width measured |
| Roof deck | 91 | 390.6 | 49.4 | Height printed, width measured |
| Crown drum | 91 to 95 | 390.6 to 404.2 | 23.6, balconies 32.0 | Height printed, width measured |
| Crown shaft, bottom | 95 | 404.2 | 12.9 | Height printed, width measured |
| Crown shaft, widest | 100 | 430.8 | 17.7 | Height printed, width measured |
| Crown shaft, top | Roof | 448.0 | 14.8 | Height printed, width measured |
| Spire | Roof to tip | 448.0 to 508 | not found | 60 m, computed and on the Cambridge page |

- n runs from 0 to 7. Each of the eight modules has eight 4.2 m storeys and
  leans outward by about 4.7 degrees. The base leans inward by about 4.4 degrees.
- Storey heights: level 1 is 4.2 m, level 2 is 8.4 m, levels 3 to 6 are 6.3 m
  and levels 7 to 90 are 4.2 m. They sum to 390.6 m, the height of level 91
  (the roof deck). The source record writes "levels 7 to 91", from floor 7 to
  floor 91; that is the same 84 storeys. With the storeys above level 91 that
  `scripts/data/verify_comparisons.py` adds (five of 3.4 m, four of 5.8 m, then
  7.2 m and 10 m), the sum is exactly 448.0 m at the roof.
- The base plan is square. Above level 26 each corner has a "double notch" with
  2.5 m steps (STRUCTURE magazine).
- The drawing does not show the spire, so its width and taper are an assumption.

## Disagreements between sources

| Topic | Values | Handling |
| --- | --- | --- |
| Taipei 101 height | 508 m (Skyscraper Center), 508.2 m (Wikipedia), 509.2 m (Cambridge) | Use 508 m |
| Taipei 101 roof | 448.0 m (engineer), 449.2 m (Wikipedia, with a 1.2 m platform), 440 m (Cambridge) | Use 448 m |
| Taipei 101 base | 45.9 m (STRUCTURE), 65.0 m (engineer's drawing) | Use 65 m |
| Cruise altitude | 10.7 km and 12 km (both NASA) | Say "about 11 km" |

## Stack counts at 19.99 mm per drive

| Height | Exact quotient | Whole drives to reach it |
| --- | --- | --- |
| 2 m | 100.050 | 101 |
| 20 m | 1,000.500 | 1,001 |
| 508 m | 25,412.706 | 25,413 |
| 11 km | 550,275.138 | 550,276 |
| 400 km | 20,010,005.003 | 20,010,006 |
| 2,000 km | 100,050,025.013 | 100,050,026 |

19.99 mm is a maximum drive height, so these counts are minimums. See
`research/storage-devices/README.md`.

## Searches

- Taipei 101 base width, pedestal taper, module flare, spire length (English and Chinese)
- "Structural Design of Taipei 101" Poon Shieh Joseph
- NCD-RisC mean height at age 19; CDC body measurements
- CTBUH floor-to-floor height; NSW Apartment Design Guide storey height
- Commercial jet cruise altitude on NASA, FAA, ESA and Eurocontrol sites
- A320neo and 787-9 dimensions on the manufacturers' sites

Not readable: Thornton Tomasetti, ENR and SEFI pages (403), the 2002 *Modern
Steel Construction* PDF (redirects to a contents page).

## Licensing

All figures are cited as facts. No drawing, photo or text from these sources may
be copied into the site, apart from US government material. The 3D models must be
our own work; check trademark and building-image rules before adding airline
liveries or the Taipei 101 name as a logo.
