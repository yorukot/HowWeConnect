# Submarine cables: method, sources, decisions, limits

The list is as of 16 December 2026. The rules for collecting are in [SPEC.md](SPEC.md).

## Current data

This table is written by `scripts/data/build_cables.py`.

<!-- counts:start -->
| File | Cables | Landing points | of these exact | Drawn length | Charted |
| --- | ---: | ---: | ---: | ---: | ---: |
| africa-atlantic | 15 | 63 | 24 | 79,156 km | 0.0% |
| africa-south-asia | 35 | 149 | 11 | 247,707 km | 1.0% |
| americas | 102 | 389 | 231 | 369,873 km | 8.1% |
| charted | 4 | 11 | 11 | 176 km | 98.2% |
| east-asia-pacific | 129 | 325 | 139 | 490,032 km | 5.9% |
| europe | 244 | 524 | 315 | 49,245 km | 16.2% |
| europe-east | 24 | 61 | 1 | 15,669 km | 0.0% |
| gaps | 22 | 77 | 0 | 12,015 km | 0.0% |
| indonesia-philippines | 18 | 138 | 102 | 23,734 km | 0.0% |
| **together** | 593 | 1,620 | 822 | 1,287,608 km | 5.4% |

Landing points that cables of several files share are counted once in the last line.
For 141 cables no source gives the year in which service began.
<!-- counts:end -->

A cable that two files describe is counted in the first one. A landing point is *exact* when the beach or
the station is known for at least one cable there, and otherwise only the town is.

## How the lines are made

1. **Collect.** One file per region in `data/raw/cables/`. Every record names the page that states the
   landings, and every landing the page its coordinates come from. Coordinates are never typed from memory.
2. **Merge** (`scripts/data/merge_cables.py`). Two records of different files are one cable if they share a
   name and a landing within 12 km. The better documented record wins, and each landing keeps the better known
   point. What no rule can decide is in `data/raw/cables/merge.json`, each time with a reason.
3. **One place, one point.** Landings with the same town and country are put together: up to 1 km apart if they
   are beaches or stations, up to 10 km if one of them only stands for a town. A landing keeps its own precision:
   if another cable is known to land on a beach, this one may still land elsewhere in the town.
4. **Charts** (`data/raw/cables/routes.geojson`). Published lines are matched to cables by name, or by hand in
   `route-names.json`. Lines that no record explains, but whose source names the cable and whose two ends lie on a
   coast, became records in `charted.json`. British Columbia publishes the strips of seabed that it granted for cables.
   `scripts/data/fetch_bc_strips.py` turns them into lines. The province names the place and not the cable, so we matched
   them by their landings.
5. **Course** (`scripts/data/build_cables.py`). Between two landings the program looks for the cheapest way
   through water on a grid along the great circle. Water near land costs more and deep water less. The search starts
   with large cells and ends with cells of 0.3 km and the OpenStreetMap coastline near the landings. A charted line is so
   cheap that the route joins it, and then it is put exactly onto it. Each cable gets its own small random change of the
   cost, so that cables in one passage lie beside each other. Adam's Bridge is closed, because it is too shallow.
   The straits of Messina and Bonifacio cost a detour of 250 km, so only cables that land there use them.
6. **Branches** (`scripts/data/trunks.py`). Most sources list the landings of a branched cable but not where a
   branch leaves the trunk. The trunk is led past landings as long as that shortens trunk and branches together, and
   it never grows beyond 1.5 times the shortest way. A branch starts at the point of the trunk that is nearest by sea.
7. **Check.** `data/processed/cable-report.json` lists what looks wrong: more than 1.5 km over land, an end more than 5 km
   behind the shore, more than 2.2 times the direct distance, or a length far from the published one.
   `python3 scripts/validation/validate.py network` compares the result with the records.

## Fields for the site

| File in `src/lib/data/` | Content |
| --- | --- |
| `network.json` | Lines, names, years and the cities of the globe; part of the first download |
| `cables.json` | Details in the same order, loaded when a cable or the list is opened |
| `cable-facts.json` | Totals for the texts |

- `lengthKm` is the published length or null. `drawnKm` is measured along the drawn line. They are never mixed: a
  published length can count slack, land sections and parts that are not drawn.
- A section that is not in service has a record of its own with `partOf` and `section`, or it is the branch to a landing
  with `"state": "planned"`. It goes into `sections` of the details with its lines, not into `network.json`.
- `countries`, `territories` and `region` follow the rules at the top of `scripts/data/places.py`.
- `data/raw/cables/ids.json` keeps the id and the place in the order that a cable was given first. New cables follow at
  the end. If a collector renames a cable, change the name there too, or it gets a new id. The build prints such
  cases as "gone".

## Sources and licences

| Source | Used for | Licence |
| --- | --- | --- |
| OpenStreetMap | lines, shore ends | ODbL 1.0; the derived lines are offered in `static/assets/cables/openstreetmap.geojson` |
| NOAA Marine Cadastre | lines and shore ends in US waters | public domain, citation requested |
| ACMA and Geoscience Australia | lines in Australian waters | CC BY 4.0, changed |
| EMODnet Human Activities (SIGCables, SHOM, University of Malta, CICA, BSH) | lines and shore ends in Europe and French territories | CC BY 4.0, changed |
| Province of British Columbia | strips of seabed and shore ends | OGL British Columbia |
| LINZ; KHOA; registers and permits of other countries | shore ends | CC BY 4.0; no restriction; facts |
| GeoNames | towns | CC BY 4.0 |
| Licences, operators, Wikipedia, press | names, years, landings | facts only, no text |

Full records: `data/raw/cables/routes-sources.json` and `data/sources/geographic-data.json`.

**Not used, on purpose:** TeleGeography (the data need a paid licence) and KIS-ORCA (its terms forbid
redistribution), not even to compare. OpenStreetMap lines that name such a source were left out.

**Nominatim** was allowed at first, as [SPEC.md](SPEC.md) says. It refused our requests on 16 December 2026 and has been off
limits since. 182 of the 2,358 landing entries still name an OpenStreetMap object that was found with it before that. The
data are those of OpenStreetMap (ODbL), and each entry names the object.

Open question: EMODnet publishes the SIGCables layer under CC BY 4.0, but the SIGCables site itself states no licence.

## Decisions worth knowing

- **2Africa** is drawn with the sections of its core that the owners declared complete in November 2025. The Red Sea
  (not laid), Pearls (work stopped in March 2026) and the branch to Libreville (planned) are in the details with their
  course and state, but not on the globe. 31 countries have a landing, and 3 more are planned. The length of the core is not
  published; the 45,000 km belong to the complete project (`projectLengthKm`). The evidence is in
  [research/submarine-cable-records](../submarine-cable-records/README.md).
- **PEACE** is drawn without Mogadishu and Bosaso: no evidence of a landing was found. Its branches to Kenya, the
  Seychelles, the Maldives and Singapore begin where they are shortest, which may not be where they really begin.
- **Pacific Light Cable Network**: its course is computed, not published. Its landing at Toucheng is a point on the shore
  beside the town, on purpose. It is in service since 2020; 2022 is the year of the US license.
  - The license gives three lengths of cable: 11,806 km from California to the branching unit for the Philippines, 693 km
    from Toucheng to the branching unit for Taiwan, and 678 km from Baler to the one for the Philippines. No position is given.
  - The drawn line runs on the Pacific side of the Ryukyu Islands. A way past the Tokara Islands would be about as short, but
    there the branching unit for Taiwan, 693 km from Toucheng, would lie in the East China Sea, on a trunk that goes on towards
    Luzon. So we keep to the Pacific side.
  - The branch to Baler leaves the trunk 679 km from Toucheng as the line runs. The shortest branch would have left it 40 km from
    Toucheng, which the license excludes. The real branch leaves the trunk at a second unit farther on; we do not know where.
  - The line from Toucheng to California is 11,142 km long. It cannot be compared with the 11,806 km directly, because these end
    at the second branching unit.
- **SEA-ME-WE 5** has no landing in Yemen, only a branching unit. The landing of **AAE-1** at Aden exists but is not in use.
- **India Asia Xpress** is drawn without Morib, Satun and Hulhumalé. The press names stations there, but reports service
  only in Sri Lanka.
- **APCN-2** is expected to be retired on 31 December 2026. It is in the list of 16 December 2026 and has to be
  taken out for 2027.
- **TLSSC** joins another cable at sea at a point that is not published. It is drawn to Darwin, and the panel says so.
- **FLAG Europe-Asia** is left out: a directory marks it retired, and the owner's site no longer shows it.
- **Topaz** is drawn from Port Alberni to Japan. Google names Vancouver as the eastern end, but no source says how the
  traffic crosses Vancouver Island and the Strait of Georgia. The first record led the line around the island.
- The **Seychelles inter-island cable** is planned and left out. So are **Nuvem**, **TAM-1** and **Carnival CSN-1**, which are not in
  service yet, and **Challenger Bermuda**, which was retired in 2024.
- Some named lines on the charts were left out, such as links between platforms and fragments that stop at sea. The reasons are in `route-names.json`.

## Limits and known gaps

This is not every cable.

- **Computed lines are approximate.** Compare the share in the table. Outside US, Australian and some European
  waters there is hardly any open chart with names.
- **Charted lines without a name** could not be matched: about 80,000 km from Korean charts, 29,000 km from
  OpenStreetMap and 15,000 km from New Zealand. They cover many of the same cables.
- **Domestic cables** are covered unevenly. Croatia, Scotland, British Columbia and Indonesia publish registers or
  permits. The domestic cables of China,
  Thailand and Vietnam are missing almost completely. For Norway, Greece, Japan, the Philippines and others only what the
  press or an operator names is here.
- **Around the Indian Ocean, in the Gulf and in South-East Asia** some systems have an open question, mostly
  the landing or the present status. They are in `data/raw/cables/unconfirmed.json`. Among them are FOG, UAE-Iran, GGC1, the Qatar-UAE cables, OEG, Masirah, the main
  loops of PLDT, NDTN, and the missing landings of Converge and DSCoM. They are not drawn.
- **Cables licensed by the US regulator at the end of 2025 that have no record here**, because their state or their
  landings are still to be checked: Apricot, Gemini Bermuda, GOKI, Halaihai, Honomoana, Proa, Tabua, Taihei, TPU. Several
  are not finished. TIKAL-AMX3 is expected in 2027. Crosslake and Neutral Networks Laredo are a lake and a river
  cable. Source: FCC, DA 26-197.
- **International systems in East Asia and the Pacific** are covered to about 90% in the judgement of the agent that
  collected them. That is an estimate, not a count.
- **Town points** can be kilometres from the real landing.
- **Old cables** may have been switched off without a notice that we found. Records with low confidence say so.

## Build it again

After any file in `data/raw/cables/` has changed:

```sh
.venv/bin/python scripts/data/check_landings.py data/raw/cables/<region>.json
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 .venv/bin/python scripts/data/build_cables.py
python3 scripts/validation/validate.py network
```

If the line of the Pacific Light Cable Network changed, run the steps at the end of
[research/ocean-bathymetry](../ocean-bathymetry/README.md) too. `python3 scripts/part-05/loops.py --write` stores the new total length, and
`.venv/bin/python scripts/data/fetch_bc_strips.py` makes the lines of British Columbia again.

Only new and changed sections are calculated. Everything from the start takes about ten minutes on twelve cores.
The maps in `data/raw/cache` are needed, see [docs/assets.md](../../docs/assets.md). Add `--out <folder>` for a trial
that changes nothing on the site. Then look at `data/processed/cable-merge.json` (what was merged) and
`cable-report.json` in that folder (what looks wrong).
