# Modelling sheet: space station and navigation satellite

Made on 2026-12-17. Script: `scripts/assets/build_orbiters.py`. Layout: `src/lib/space/layout/orbiters.json`. Files: `static/assets/models/orbiters-{1k,2k}.glb`.

Both are our own work, at true size. We measured public photographs and drew from published sizes. No model file of anybody else was opened. There are no logos, flags, names or letters on them.

Basis: **P** published, **M** measured by us in photographs, **E** our estimate.

## Terms of the references

- NASA pictures: "generally are not subject to copyright in the United States"; "NASA should be acknowledged as the source of the material" (NASA Images and Media Usage Guidelines, opened 2026-12-16). The NASA insignia is not covered, and we do not show it.
- gps.gov shows pictures of the satellites without a statement of terms. We looked at them and ship none.
- No picture is part of the site. Nothing has to be credited for the models; we name the sources anyway.

## International Space Station, December 2026

| Part | Size | Basis |
|---|---|---|
| Truss with the arrays | 108.5 m across | P: NASA Reference Guide to the ISS, 2015 (NP-2015-05-022-JSC) |
| Older array, one wing | 34 × 12 m; two blankets of 4.6 m with 2.4 m between them | P; M |
| Places of the wings along the truss | 33.5 and 48.7 m from the middle | M |
| Newer roll-out arrays | 18 × 6 m, leaning by 10° | **E**, from photographs and from the statement below |
| Destiny, Columbus, Kibo | 8.5 × 4.3, 6.9 × 4.5, 11.2 × 4.4 m | P |
| Nodes 1, 2, 3 | 5.5 × 4.3, 6.7 × 4.3, 6.7 × 4.3 m | P |
| Quest, Cupola, storage module | 5.5 × 4.0, 3 m wide, 6.67 × 4.5 m | P |
| Zarya, Zvezda | 12.99 × 4.1, 13.1 × 4.2 m; wings of Zvezda 29.7 m | P |
| Poisk, Rassvet | 4.9 × 2.55, 6.0 × 2.35 m | P |
| Nauka, Prichal | by comparison with Zarya | **E** |
| Soyuz, Progress | 7 × 2.7, 7.4 × 2.7 m | P |
| Robotic arm | 17.6 m | P |
| Large radiators | three rows of eight panels, 3.4 × 2.8 m each | M |
| Middle of the modules below the truss | 4.7 m | M |

Present configuration
- All eight newer arrays are in place since 5 November 2026 (NASA captions of iss075e0262250 and iss075e0262466; date of the work: Wikipedia). They "will shade slightly over half of the length of the existing arrays" (NASA).
- Docked ships, from Wikipedia's list in December 2026: Progress at the rear of Zvezda, on top of Poisk and below Rassvet; Soyuz below Prichal; Crew Dragon in front of Harmony; Cygnus below Unity. Ships change every few weeks. **Do not call the picture current without a date.**
- Orbit on 3 December 2026: 413 by 423 km, 51.63°. The scene says "about 400 km" and flies at the round number of the project's fact `iss.altitude`.

Photographs that decided the shape, all NASA: iss066e081130, iss066e080382, iss066e080453, iss066e079170, iss066e080432 (2021), s134e010590 (2011), iss070e076757 (a roll-out array from near).

## Navigation satellite: GPS III

Why this generation: its size is published, pictures from several sides exist, and ten of them fly (Wikipedia, list of GPS satellite blocks, September 2026).

| Part | Size | Basis |
|---|---|---|
| Body | 2.4 m wide, 3.4 m high, 1.7 m deep | P: airforce-technology.com, GPS III |
| Solar panels | four, 28.5 m² in total (307 square feet) | P, same page |
| One panel | 2.0 × 3.56 m | **E**: the published area, with the proportions of the pictures |
| Arms of the wings, span, boom antenna | | **E**, from pictures |
| Orbit | about 20,200 km, 55°, 718 minutes | P: gps.gov; ILRS page of SV09 |

Pictures: ilrs.gsfc.nasa.gov (GPS III SV09), gps.gov (GPS III artwork). Both are drawings of the maker, not photographs in orbit. Colours in orbit may differ.

## Levels

| | near | `-mid` | `-low` |
|---|---|---|---|
| Station, all parts | 107,380 | 35,552 | 13,888 |
| Navigation satellite, all parts | 17,338 | 4,014 | 1,316 |

One wing is stored and placed eight times; the same for the two wings of the satellite. Wings turn about the axis of the truss and of the arms. In the scene they face the Sun of that moment as well as these axes allow.

## Three rounds against the photographs

1. **First pictures.** Seven of eight wings and the outer truss were missing: the loader keeps one mesh for each name. Film strips stuck out beyond the arrays. Modules looked like dark lead. → One wing as a mesh of its own, placed by the scene; strips turned; metal paler and less reflecting.
2. **Beside s134e010590 and iss066e080382.** Right: proportions of truss, wings and radiators, row of the modules, porch of Kibo, the two round arrays of Cygnus, amber film behind the cells. Wrong: cells too red, and only their cross lines showed; in the photographs a fine pale grid runs both ways over grey-brown cells. Wrong too: the foil of the satellite mirrored a whole sky. → New tone and grid. Light from the Earth now falls with the part of the sky the Earth fills.
3. **In the scene and from 75 m, beside the same photographs.** Cells, grid, film at the edges and the shadow of the newer arrays agree now. Wrong: the large radiators had turned grey. Their panels were wound the wrong way round, so the shade was measured in the gap between front and back. → Turned; they are white again.

## What is weak

- Cables, handrails and small boxes of the truss are hinted at, not copied. From nearer than about 60 m one would see it.
- The equipment on the rear of the navigation satellite is arranged by us.
- Nauka, Prichal and the roll-out arrays have estimated sizes.

## Not used

- Wikimedia Commons: its interface answered "too many requests" (429). Stopped at once.
- space.com, losangeles.spaceforce.mil, globalsecurity.org: refused (403). Not opened again.
- dvidshub.net: the search answered without a result. Not used.
