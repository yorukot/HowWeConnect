# Cable construction: deep water and shallow water

Checked on 2026-12-16. Values for scripts are in `data/raw/ocean/cable.json`, source records in `data/sources/ocean-cable.json`. The drawing [sections.svg](sections.svg) is original and made from these values. Fiber and light: [Optical fiber](../optical-fiber/README.md).

## Result

**The chosen design is the lightweight cable of 17 mm in figure 2.4 of the report of the cable committee and UNEP, 2009** [icpc-unep-2009-fig24]. The figure is printed at full size, gives the main diameters, and shows the same cable without armor, with single armor and with double armor. It does not name the maker. It is not the Pacific Light Cable Network.

From outside to inside:

| Layer | Outer diameter | Material | Basis |
|---|---|---|---|
| Sheath | 17.0 mm | Polyethylene, 4.6 mm thick. Also insulates the conductor | published |
| Conductor | 7.8 mm | Copper tape, formed to a tube, welded along its length, drawn down onto the wires | published; seam from patents |
| Outer strand | 7.06 mm | 8 steel wires of 1.32 mm and 8 of 0.98 mm in turn | number: drawing, SubCom. Diameter: ours, from 1.40 and 1.00 in the drawing |
| Inner strand | 5.10 mm | 8 steel wires of 1.40 mm | drawing, SubCom |
| Steel tube | 2.3 mm, 1.9 mm inside | Stainless steel, laser welded, filled with jelly | published; wall ours |
| Fibers | 12 of 0.25 mm | Glass of 0.125 mm with colored coating | number ours; size from a data sheet |

Between the wires lies a compound that stops water, for example polyurethane [alcatel-us5125062].

**Decisions of ours, with the reason**

- **Wires a little thinner than drawn.** With the drawn sizes the wires of the outer layer overlap by 0.03 mm when they run in a helix. With ours they touch.
- **Lay of 120 mm, left-hand, the same in both layers.** The outer wires lie in the valleys of the inner ones, so both layers need the same lay. Hengtong gives 10 to 30 times the diameter of the strand; ours is 17 times. The angle is 5.5 degrees inside and 8.5 outside. The photograph shows a left-hand lay of about 8 degrees [icpc-unep-2009-fig23].
- **Copper of 0.37 mm over the wires.** This follows from 7.8 mm and the wires. Real copper is probably thicker: Hengtong names 0.4 to 0.7 mm, and the Southern Cross cable has 8.3 mm outside [southern-cross-section].
- **Twelve fibers.** Six pairs, as in the main trunk of the Pacific Light cable.
- **Wall of the steel tube, 0.2 mm.** The drawing shows it so.

**Conflict in the source.** The conductor is labelled 7.8 mm but drawn 9.0 mm wide. We follow the label.

## Mass and strength

No document gives these for the chosen cable. Our geometry gives about 0.52 kg/m in air, 0.29 kg/m in seawater and 1.2 ohm/km. These are estimates. Do not show them as facts about a product.

| Published for other cables | Outside | Mass in air / seawater | Strength | Source |
|---|---|---|---|---|
| Hengtong, patent, below 8,000 m | 18 mm | not given | 95 kN | [hengtong-wo2021184771] |
| Conventional deep cable, patent of 1990 | not given | not given | more than 10 tonne-force | [occ-us4913516] |
| SubCom, typical undersea cable | not given | not given | 20,000 lb, about 89 kN | [subcom-us11977267] |
| Nexans URC-1, no amplifiers, no copper | 19 mm | 0.65 / 0.40 kg/m | 60 kN | [nexans-urc1] |
| Hexatronic SA, no amplifiers | 22 mm | 1.1 / 0.8 kg/m | 130 kN | [hexatronic-sa] |
| Hexatronic DA, no amplifiers | 28 mm | 2.3 / 1.8 kg/m | 320 kN | [hexatronic-da] |

## Where makers differ

| Point | Variants |
|---|---|
| Tube for the fibers | Steel with jelly (our figure, Alcatel, Hengtong). Plastic with jelly (SubCom, Tycom). Fibers fixed in plastic without a gap (the older SL family in the photograph) |
| Strand | 8 inner and 16 outer wires (our figure, SubCom, ITU manual). One layer of 8 large and 8 small (Ocean Cable, 1990). Three iron segments around the fibers, then wires (Japan, also in ITU-T G.978) |
| Outside, deep water | 17 mm (our figure, Southern Cross, Ocean Cable), 18 mm (Hengtong), 21 mm (Alcatel for ANTARES, SL) |
| Order of layers | Wires inside the copper in all long cables. Cables without amplifiers have no copper tube, and their wires lie outside a first sheath (Nexans, Hexatronic) |

The strand of 8 and 16 wires is already in a Bell patent of 1979 [bell-us4156104].

## Armored cable

The core is the same 17 mm cable.

| | Single armor (SA) | Double armor (DA) |
|---|---|---|
| Outside | 31 mm | 46 mm |
| Wires | 14 galvanized steel wires of 4.6 mm | the same, then 15 of 6.7 mm |
| Outer covering | black polypropylene yarn and compound, 26.5 to 31 mm | the same, 42 to 46 mm, and one layer between the armors |
| Depth, typical, ITU-T | more than 20 to 1,500 m | 0 to 100 m |
| Depth, one real cable off Toulon | 27 to 422 m | less than 27 m |

Outer diameters are published, the rest is measured in the drawing. Depths: [itu-g978-2025], [antares-2011]. Lightweight cable: more than 1,000 m after ITU-T, more than 2,300 m off Toulon.

**Burial.** From the coast to about 1,000 to 1,500 m of water cables are commonly buried. A plough makes a trench of typically 0.5 to 2 m [icpc-biodiversity-2025]. Below about 1,500 m they lie on the seabed. On rock they cannot be buried.

**Bedding.** The drawing leaves no room between core and armor. The photograph of another maker's cable shows a ring of yarn and compound of about 1.5 to 2.5 mm. We keep the diameters of the drawing and fill the gaps with dark compound.

## What real cut ends look like

Seen in the photograph of Lonnie Hagadorn [icpc-unep-2009-fig23], except where marked:

- **Order.** Each layer ends a little before the one inside it. Lengths are free: 120, 45, 40, 35, 30, 30 mm from sheath to fibers in our model.
- **Polyethylene.** Milky warm white, slightly translucent. Edge a little rounded, cut face glossy with fine knife marks.
- **Copper.** Pink to orange, satin, fine marks around the tube, soft long reflections. Thin wall, edge slightly ragged with brown residue.
- **Steel wires.** Dark gray-brown on the outside. Sawn faces flat, light blue-gray, two sizes, thin dark lines between them.
- **Fibers.** Blue, red, yellow and undyed in pale tones. The order of colors in our model is that of the code for land cables [wikipedia-fiber-cable].
- **Armor wires.** Matte gray, grainy zinc, left-hand lay of about 13 to 15 degrees. Sawn ends with parallel scratches and small burrs.
- **Outer covering.** Glossy black, tarry, like rope, with stray fibers. A smooth black band holds it at the cut.

### Photographs to look at

None is copied into the repository. All are on Wikimedia Commons, under the name given.

| File | Author | License | Use |
|---|---|---|---|
| [Submarine Optical Cables.jpg](https://commons.wikimedia.org/wiki/File:Submarine_Optical_Cables.jpg) | Lonnie Hagadorn | CC BY-SA 4.0 | main reference: cut ends with ruler and coin |
| Telenor Svalbard IMG 3770 NRE fiber cable to mainland.JPG | Bjoertvedt | CC BY-SA 3.0 | armor and yarn |
| Submarine Cable - Ifriqiya.jpg | TunContent2024 | CC BY-SA 4.0 | landing of a cable |
| Submarine Telephone Cables PICT8182 1.JPG | Jmb | CC BY 2.5 | older cables, cut ends |
| Basslink Cable Cross Section.jpg | Minze2810 | CC BY-SA 4.0 | power cable: only the look of armor |
| Wolfe Island Wind Project Submarine Power Cable.jpg | Z22 | CC BY-SA 3.0 | power cable: only the look of armor |
| Single strand of a Optical fiber network cable, stripped clean to the (fragile) glass fiber core.png | Dennis van Zuijlekom | CC BY-SA 2.0 | bare fiber |
| Glasfaser im Kabel - blau.jpg | elbpresse.de | CC BY-SA 4.0 | colored fibers in tubes |

Do not use "Submarine cable cross-section.svg" as a model. It is an old general scheme with aluminum, polycarbonate and Mylar layers that are not in our design.

## Objects for comparison

| Object | Size | The 17 mm cable is | Source |
|---|---|---|---|
| Pencil, hexagonal | 6 mm across the flats, about 7 mm at most, 190 mm long | 2.4 pencils thick | [wikipedia-pencil] |
| NT$10 coin | 26 mm | 65 percent of it | [cmc-ntd10-1981], [cmc-ntd10-2011] |
| US quarter | 24.26 mm | 70 percent of it | [usc-31-5112] |
| Garden hose, 12.5 mm inside (half inch) | 17.6 mm outside | the same within 1 mm | [tricoflex-tricogreen] |

**Coin: take the NT$10.** The story starts in Taipei. Put the size into the label, "coin, 26 mm (NT$10)". Draw a plain disc with a raised rim: no portrait, number or lettering. US law restricts objects that resemble coins of any country [usc-18-489]. We found no rule for pictures of coins in Taiwan.

Update, December 17, 2026: the label on the site is "Coin, 26 mm" (`ocean.coin` in `src/lib/i18n/locales/en/ui.ts`), without "NT$10". The information panel names the coin instead: "The coin in the picture is as large as a Taiwanese 10-dollar coin", and adds "What is stamped on it is our own ornament." (`src/lib/i18n/locales/en/info.ts`).

**"About as thick as a garden hose" is right** for this cable. The committee uses the same comparison for 17 to 21 mm [icpc-unep-2009-text].

## Sentences of the specification

| Section | Sentence | Verdict |
|---|---|---|
| 8.2.3 | "You might expect a cable carrying this much data to be enormous." | Keep |
| 8.2.4 | "Some deep-sea cables are only about as thick as a garden hose." | Keep, with "some" |
| 8.2.6 | "Outer protection", "Strength members", "Copper conductor", "Optical fibers" | Keep. On the way inward the order is protection, copper, strength members, fibers. The panel names the steel tube |

Update, December 17, 2026: the sentences of 8.2.3 and 8.2.4 are on the site word for word (`descent.expect` and `descent.thin` in `src/lib/i18n/locales/en/narrative.ts`). The labels of 8.2.6 are not. The cut-open cable is labelled "Plastic / Keeps the water out", "Copper / Power for the amplifiers", "Steel wires / Strength", "Steel tube / Holds the fibers" and "Glass fibers / Carry the data" (`ocean.sheath`, `ocean.conductor`, `ocean.wires`, `ocean.tube`, `ocean.fibers` in `src/lib/i18n/locales/en/ui.ts`). The information panel lists polyethylene, copper tube, steel wires, steel tube with jelly, and optical fibers, from the outside inward.

Steps 8.3.1 to 8.3.5 are in [Optical fiber](../optical-fiber/README.md#sentences-of-the-specification).

## What must not be said or drawn

- That this is the Pacific Light cable, or the cable of a certain maker.
- Armor, yarn or zinc on the deep-water cable.
- That all submarine cables have these layers.
- That the copper or the steel carries data. The copper carries current for the amplifiers.
- Fibers several millimeters thick at the scale of the cable. A fiber is 68 times thinner than the cable.
- Mass, strength or wire sizes as published facts about this cable.

## Open questions

- Wire diameters, copper thickness, lay, mass and strength of the exact cable. The data sheets of the makers are not public or their sites refused us.
- Color of the sheath. The photograph shows undyed polyethylene. Some makers add a black skin.
- A maker's own figure for the diameter of a pencil.

## How we searched

Web searches, 2026-12-16: "OALC-4 17 mm lightweight submarine cable LW diameter copper tube steel wires", the same with "breaking load weight in water data sheet", and "SL17 OR SL21 SubCom submarine cable lightweight". They brought no data sheet of the cable. Later searches, for OCC SC500, for environmental reports, for mass and breaking load, and for garden hoses, were refused because the shared budget was used up. After that we opened pages of standards bodies, makers, patents and Wikimedia Commons directly.

These sites refused automated requests, and we stopped there: nec.com, occjp.com, submarinenetworks.com, atlantic-cable.com, corning.com, usmint.gov, hozelock.com, rehau.com.
