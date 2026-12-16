# Storage devices: 1 TB hard drive and 128 GB USB drive

Research for two close-up 3D models built to real dimensions, and for the stack
and chain figures. Retrieved 2026-12-16.

- Source records: `data/sources/storage-devices.json`
- Exact recomputation: `python3 scripts/data/verify_storage.py`

## Main findings

1. **The 19.99 mm height is official, but Seagate's documents disagree.** Every
   data sheet that lists the ST1000DM010, from February 2017 to November 2024,
   gives 19.99 mm. The product manual gives 20.17 mm (Rev. C) and then 20.20 mm
   (Rev. D to Rev. H). All of these are maximums.
2. **All Kingston figures are confirmed**: 67.3 × 21.04 × 10.14 mm, 11 g. The
   data sheet does not say whether the cap counts. Its photo shows that the
   length covers the capped drive and the keyring loop.
3. **The Seagate manual contains a misprint.** It gives 1.122 in as 30.99 mm for
   the first side hole. The correct value is 28.50 mm.
4. **The 18.75 mm USB plug length in the brief was not found** in the text of
   either USB specification. Both give a minimum exposed shell length of 11.75 mm.
5. **The label area on the cover is raised, not recessed**, in the Seagate drawing.

## Seagate BarraCuda 1 TB, ST1000DM010

### Height in each document

| Document | Date | Height, max | Read |
| --- | --- | --- | --- |
| Data sheet DS1900.5 | 2017-02 | 19.99 mm (0.787 in) | yes |
| Data sheets DS1900.10, .11, .12, .14 | 2017-10 to 2020-07 | 19.99 mm | yes |
| Data sheet DS2131.2 (newest found) | 2024-11 | 19.99 mm | yes |
| Manual 100804187 Rev. C, tables | 2017-02 | 20.17 mm | yes |
| Manual 100804187 Rev. C, drawings | 2017-02 | 0.787 in = 19.99 mm | yes |
| Manual Rev. D, F, G, H, tables | 2017-06 to 2019-05 | 20.20 mm (0.795 in) | yes |
| Manual Rev. H, Figures 4 and 5 | 2019-05 | 20.20 max, or 19.90 ± 0.30 mm | yes |
| Manual Rev. H, Figure 6 | 2019-05 | 20.20 max, or 19.99 ± 0.30 mm | yes |

Figure 6 prints 19.99 mm next to 0.783 in, which converts to 19.89 mm. The
figure itself is drawn 19.76 mm high.

Use 19.99 mm and call it the data sheet maximum. Using 20.20 mm instead makes
every stack 1.05% taller. The ST1000DM014 is a different 1 TB model and is
20.20 mm in both its data sheet and its manual.

### Other official values

| Quantity | Value | Where |
| --- | --- | --- |
| Width | 101.6 mm max, ± 0.25 mm; drawings allow 101.85 mm | Manual 2.5, Figures 4 to 6 |
| Depth | 146.99 mm max (5.787 in) | Data sheets, manual 2.5 |
| Weight | 400 g typical | Data sheets, manual 2.5 |
| Formatted capacity | 1000 GB | Manual 2.2 |
| Guaranteed sectors | 1,953,525,168 × 512 bytes = 1,000,204,886,016 bytes | Manual 2.2 |
| Capacity convention | 1 GB = one billion bytes, 1 TB = one trillion bytes | Manual 2.2, data sheets |
| Construction | 1 disk, 2 heads | Data sheet |

### Coordinate frame

All positions below are in millimetres in one right-handed frame.

- **X** runs from the rear (connector) edge, X = 0, to the front, X = 146.99.
- **Y** runs across the width, 0 to 101.6. The SATA connector is at high Y.
- **Z** runs from the base, Z = 0, to the label, Z = 19.99.

Seen from the rear with the label up, power is on the left and data on the right.

### Two kinds of numbers

- **Official**: printed in a specification or manual.
- **Scaled**: measured for this project from the vector lines of Figure 6, manual
  Rev. H. The scale is 1.5584 pt/mm, taken from the printed hole spacings. Expect
  about ± 0.3 mm. Seagate states that the drawings are for mounting hole reference
  only and that the circuit board is pictorial.

Seagate uses three base castings for this model (Figures 4, 5 and 6). The tables
here follow **configuration 3 (Figure 6)**, the newest one and the only one
with printed millimetres.

### Mounting holes (official)

Thread 6-32 UNC-2B. Maximum fastener penetration is 3.56 mm.

| Hole | X | Y | Z |
| --- | --- | --- | --- |
| Side, rear | 28.50 ± 0.50 | 0 and 101.6 | 6.35 ± 0.25 |
| Side, middle | 70.11 | 0 and 101.6 | 6.35 |
| Side, front | 130.10 | 0 and 101.6 | 6.35 |
| Bottom, rear pair | 41.28 ± 0.50 | 3.18 and 98.43 | 0 |
| Bottom, front pair | 85.73 | 3.18 and 98.43 | 0 |

That is six side holes and four bottom holes. Scaled: bore 2.7 mm, countersink
4.1 mm (side) and 4.3 mm (bottom). Each bottom hole sits in a round boss that
bulges inward from the side wall.

### SATA connector

Official values from Serial ATA 3.0 Figures 21, 22, 28 and 29. Y and Z are
converted into the drive frame.

| Feature | Y | Z | X |
| --- | --- | --- | --- |
| Housing, 42.73 × 4.00 | 50.12 to 92.85 | 0.40 to 4.40 | 0 to about 7 |
| Connector centre (datum B), 20.68 from drive centre | 71.48 | | |
| Data blade, 10.41 wide | 54.79 to 65.20 | 2.27 to 3.50 | 0 to 4.90 |
| Gap, 2.41 wide, empty | 65.20 to 67.61 | | |
| Power blade, 20.57 wide | 67.61 to 88.18 | 2.27 to 3.50 | 0 to 4.90 |
| Data L key, 1.15 wide | 64.05 to 65.20 | 1.25 to 3.50 | 0 to 4.90 |
| Power L key, 1.15 wide | 67.61 to 68.76 | 1.25 to 3.50 | 0 to 4.90 |

- The power blade edge is 13.43 mm from the drive's side edge.
- The tongue tip is nominally flush with the rear edge.
- Both L keys are at the gap, next to each other, and point **down** to the board side.
- Contacts are on the **underside** of the tongue, 7 data + 15 power, pitch 1.27 mm,
  width 0.84 mm.
- Data contacts: S1 at Y = 55.61 to S7 at Y = 63.23 (span 7.62).
- Power contacts: P1 at Y = 69.58 to P15 at Y = 87.36 (span 17.78).
- Long contacts, 4.40 mm from the base: S1, S4, S7, P3 to P7, P10, P12, P13.
- Short contacts, 3.90 mm from the base: all others.
- Scaled: the optional latching wall is present, Y 52.5 to 90.7, Z 4.92 to 5.43.
- Scaled: a 4-pin header sits beside the data end. Body Y 41.3 to 50.4, Z 0.9 to
  3.6; pins near Y = 42.8, 44.8, 46.8 and 48.8 (about 2.0 mm pitch), Z = 2.3.

Do not copy the SFF-8482 (SAS) plug. Its gap is bridged and carries extra contacts.

### Height levels (scaled, drawn total 19.76)

| Level | Z |
| --- | --- |
| Circuit board, lower and upper face | 0.7 and 1.7 |
| Rear and front overhang, underside | 6.2 rear, 5.1 front (beyond X = 137.7) |
| Top of the base casting | 15.5 |
| Gasket | 15.5 to 16.0 |
| Cover flange, 0.5 mm sheet | 16.0 to 16.6 |
| Cover plateau | 19.5 |
| Raised label pad | 19.7 |
| Label surface | 19.76 |

To reach 19.99 mm, add the 0.23 mm difference to the base casting wall.

### Top cover (scaled)

- **Outline:** X 0.7 to 145.9, Y 0.7 to 100.9. Corners are cut diagonally, so the
  casting's rounded corner posts show.
- **Six visible screws:** head recess Ø 5.4, six-lobe (Torx-type) drive. The manual
  does not state the size.

  | X | Y |
  | --- | --- |
  | 5.6 | 5.6 and 96.0 |
  | 67.8 | 3.8 and 97.8 |
  | 141.0 | 5.6 and 96.0 |

- **Plateau:** one large raised area with a sloped shoulder about 3 mm wide. It is
  pinched inward at the two middle screws and rounded over the disk at the front.
  - Foot: `(142.8,20.6) (140.4,16.3) (130.3,6.1) (127.1,4.2) (123.5,3.3) (90.7,3.5) (80.7,5.7) (70.6,10.4) (67.8,10.9) (64.1,9.9) (59.7,4.8) (56.2,3.3) (25.6,3.3) (19.6,4.7) (13.0,10.9) (10.9,18.0) (10.9,85.6) (13.0,91.3) (18.0,96.7) (22.2,98.7) (56.1,98.7) (59.6,97.1) (64.0,91.8) (67.7,90.7) (78.3,95.1) (93.3,98.3) (103.8,98.3) (115.3,96.0) (123.8,91.9) (132.7,84.3) (139.2,74.6) (143.1,61.1) (143.3,24.3)`
  - Top edge: `(139.1,19.8) (129.0,9.2) (124.1,6.6) (91.0,6.7) (77.3,10.4) (68.6,14.1) (61.8,12.1) (57.3,7.0) (55.3,6.4) (23.8,6.6) (19.5,8.6) (15.1,13.5) (14.0,18.0) (14.0,84.3) (16.2,90.4) (22.6,95.6) (55.6,95.6) (59.8,91.5) (67.6,87.5) (79.5,92.2) (93.5,95.2) (106.0,94.9) (120.8,90.0) (133.8,77.7) (139.6,63.2) (140.2,24.3)`
- **Label pad:** X 27 to 136, Y 14.9 to 76.7, raised 0.2 mm above the plateau.
- **Label:** X 28.1 to 133.5, Y 15.9 to 74.3 (105 × 58 mm). Seagate prints its
  rear corner as 28.09 ± 1.27 and 15.90 ± 1.27.
  - Outline: `(28.1,21.4) (29.7,18.1) (34.5,15.9) (117.3,16.0) (125.8,22.1) (133.0,32.8) (133.5,68.9) (130.6,73.3) (127.2,74.3) (40.3,74.3) (36.9,72.9) (29.5,65.6) (28.1,61.5)`
- **Curved pocket:** a fan-shaped stamping beside the label, X 18 to 46,
  Y 67.5 to 89. Inner radius 13.6 and outer radius 24.3, both centred on the
  actuator pivot at (41.3, 64.8).
- **Four short diagonal ribs,** one inside each corner, about 10 × 1.4 mm. The
  first runs from (4.9, 11.9) to (12, 5).
- **Rear notch:** X 0.7 to 7.8, Y 17.4 to 31.8, with a Ø 2.7 round feature at (4.3, 24.8).
- **No spindle boss:** the drawing shows none on the cover.
- **Breather hole:** not found. Neither the manual nor the drawing labels one, so
  leave it out or mark it as artistic.

### Underside (scaled)

- **Spindle motor:** centred at (95.8, 50.8). Motor disc Ø 38.1, central hub
  Ø 12.9, surrounding cast ring Ø 44.
- **Motor connector:** a flat flex tab in a moulded clip runs from the hub side of
  the motor to the board, tilted about 15°, reaching X = 89.
- **Circuit board:** covers the rear part, beside the connector, about a quarter of
  the underside. It has one long diagonal edge facing the motor.
  - Outline: `(7.7,22.7) (8.1,22.2) (33.8,22.1) (66.0,60.0) (66.0,96.7) (65.4,97.0) (46.1,97.0) (44.0,94.7) (41.7,93.9) (39.3,94.3) (37.1,96.7) (36.5,97.0) (8.2,97.0) (7.7,96.3)`
  - The notch near (41.3, 95) clears the bottom mounting hole.
- **Five board screws,** head Ø 5.1, six-lobe drive: (14.6, 34.1), (30.9, 34.1),
  (56.6, 60.2), (17.2, 94.6), (63.4, 94.0).
- **Casting features:** ring around the motor, pockets and ribs fanning towards
  the front, two rectangular wells at X 78 to 92 near each side wall, and long
  slots at the front and rear edges.
- **Side pads:** the walls are inset 0.4 mm except at three pads per side,
  X 20.2 to 31.6, 67.1 to 73.2 and 118.1 to 133.2.

### Finish and components (from photos of a sibling drive)

No openly licensed or readable photo of an ST1000DM010 was found. The notes below
come from CC0 photos of the ST500DM002, the 500 GB single-disk drive one generation
earlier. Its cover and casting match configuration 2.

- **Base:** cast metal, black coating, slightly rough, with cast-in part marks.
- **Cover:** bare silver steel with a fine brushed grain and glossy shoulders.
- **Circuit board:** mounted component side **down**. The visible face has green
  solder mask, traces, vias, five plated screw rings, two square groups of gold
  thermal pads and two rows of test pads. **No chips are visible.**
- **Connector:** black plastic with gold contacts.
- **Motor centre:** bare metal ring around a dark hub.
- **Hidden screw:** one more cover screw sits under the label at the actuator
  pivot. The drawing suggests the same place on this drive, (41.3, 64.8).

**Types of information on the label:** maker's mark, product family and capacity,
serial number, model number, part number and firmware version (each with a barcode),
date code, site code, country of origin, +5 V and +12 V current ratings, warranty
caution, support address, installation summary, connector sketch, regulatory marks.

Write original text for the model's label. Do not copy logos, the serial number or
the layout artwork.

## Kingston DataTraveler Exodia 128 GB, DTX/128GB

### Official values

| Quantity | Value |
| --- | --- |
| Dimensions | 67.3 × 21.04 × 10.14 mm |
| Weight | 11 g |
| Interface | USB 3.2 Gen 1 |
| Capacities | 64, 128 and 256 GB |
| Capacity footnote | Some listed capacity is used for formatting and other functions |
| 1 GB | 1,000,000,000 bytes (Kingston Flash Memory Guide, decimal capacity) |

**Cap:** the data sheet photo shows the capped drive with its loop. The outline's
aspect ratio is 3.186. 67.3 / 21.04 is 3.199. The length therefore includes cap and
loop. This is an inference, not a Kingston statement.

**Colour:** black body with a **yellow** loop and end band for 128 GB. This comes
from a search snippet of Kingston's comparison chart (64 GB teal, 256 GB pink). The
page itself refused access. The pink 256 GB photo in the data sheet agrees with the
chart. Other sellers list the 128 GB version differently, so treat yellow as likely.

### Shape, scaled from the data sheet photo

Positions run from the cap tip (0) to the loop end (67.3). Expect about ± 0.3 mm.

| Part | Position | Size across the width |
| --- | --- | --- |
| Cap | 0 to 16.6 | 19.3 at the tip, widening to 21.0 |
| Seam | 16.6 | Thin straight groove, about 0.3 wide |
| Black body | 16.6 to 54.1 | 21.0, parallel sides |
| Accent end band | 54.1 to 55.3 | 21.0 |
| Loop | 55.3 to 67.3 | 11.6 at the base, rounded end |
| Loop opening | 56.2 to 65.3 | Teardrop: Ø 8.4 circle at 61.1, point towards the body |
| Recessed panel | 18.6 to 52.2 | 13.7, corner radius about 3 |

- **Cap:** plain, slightly tapered, small edge radius, same black as the body.
- **Panel:** shallow rounded recess on the face. It holds a dark logo in the centre
  and the capacity in the accent colour near the band, turned 90°. Use original,
  unbranded text.
- **Material:** plastic with a fine matte texture. The loop looks slightly
  translucent. Long edges of the body look chamfered or rounded.
- **Not shown:** the side profile at 10.14 mm, the rear face and the uncapped plug.
  Any modelling of these is an assumption.

### USB 3.x Standard-A plug (official)

From the USB 3.1 Legacy Cable and Connector Specification, Figure 5-4, and USB 2.0
Figure 6-9. W is measured from the plug's centreline and D from its front edge.

| Feature | Value (mm) |
| --- | --- |
| Shell, outside | 12.00 × 4.50, ± 0.10 |
| Shell sheet | 0.315 ± 0.03 |
| Corner radius | 0.64 ± 0.13 |
| Exposed shell length | 11.75 minimum |
| Four holes (two top, two bottom) | 2.50 wide × 2.00 long, ± 0.13 |
| Hole position | W = ± 3.00, D = 5.16 to 7.16 |
| Opening depth to rear wall | 8.65 ± 0.10 |
| Gap above the tongue | 1.95 ± 0.05 |
| Tongue thickness | 1.92 (derived: 4.50 − 2 × 0.315 − 1.95) |
| Tongue front edge | 30° chamfer |
| Contact recess width | 9.70 ± 0.13 |

| Contacts | W centre | Width | D range |
| --- | --- | --- | --- |
| 1 VBUS, 4 GND | ± 3.50 | 1.00 | 1.24 to at least 5.65 |
| 2 D−, 3 D+ | ± 1.00 | 1.00 | 2.24 to at least 5.65 |
| 5 to 9, SuperSpeed | −4, −2, 0, +2, +4 | 0.55 max | Apex at 6.97, behind the four front contacts |

- Looking into the plug with the tongue at the bottom, the front contacts read
  4, 3, 2, 1 from left to right. The SuperSpeed contacts read 5 to 9.
- The SuperSpeed contacts are small sprung humps, radius 0.50, rising at least
  0.60 above the tongue.
- Blue (Pantone 300C) is the recommended tongue colour. The Exodia's actual tongue
  colour was not confirmed.

## Calculations

All are exact and checked by the script.

| Quantity | Result |
| --- | --- |
| 1 ZB / 1 TB | 1,000,000,000 drives |
| Stack at 19.99 mm | 19,990 km |
| Stack at 20.20 mm (manual) | 20,200 km |
| 1 ZB / 128 GB | 7,812,500,000 USB drives |
| Chain at 67.3 mm | 525,781.25 km |
| 9.2 ZB in drives | 9,200,000,000 drives, 183,908 km |
| 9.2 ZB in USB drives | 71,875,000,000 drives, 4,837,187.5 km |

Drives needed to reach a height, rounded up:

| Height | At 19.99 mm | At 20.20 mm |
| --- | --- | --- |
| 508 m | 25,413 | 25,149 |
| 11 km | 550,276 | 544,555 |
| 400 km | 20,010,006 | 19,801,981 |
| 2,000 km | 100,050,026 | 99,009,901 |

## Assumptions

- 1 ZB = 10^21 bytes, 1 TB = 10^12 bytes, 1 GB = 10^9 bytes.
- Counts use the marketed capacity. The real sector count holds 0.02% more, so
  999,795,156 drives would be enough for 1 ZB.
- Stacks use the maximum height with no gaps, tolerance or compression.
- Chains place capped USB drives end to end along their longest side.

## Searches and sources

Search queries used:

- Seagate BarraCuda ST1000DM010 product manual 100804187 physical dimensions
- Seagate BarraCuda 3.5 HDD data sheet DS1900 ST1000DM010 height
- ST1000DM010 PCB photo, teardown, label text
- SFF-8301, SFF-8323, SFF-8482 drive and connector dimensions
- Serial ATA Revision 1.0a, device plug connector; SATA 22-position plug drawing
- USB 3.1 Legacy Cable and Connector Specification, Standard-A plug
- Kingston DataTraveler Exodia DTX/128GB data sheet, colours by capacity, review
- Kingston Flash Memory Guide, decimal capacity
- Wikimedia Commons: Seagate Barracuda, Kingston DataTraveler

Selected sources are the 15 records in `data/sources/storage-devices.json`.

Candidates not used:

| Candidate | Reason |
| --- | --- |
| Manual 100817550 Rev. E and Rev. N | Covers ST2000DM008 and ST1000DM014, not this drive |
| Data sheet DS17.2 (2026) | No longer lists the ST1000DM010 |
| Kingston product and comparison pages | Refused automated access (HTTP 403) |
| Retailer pages (Dell, Adorama, Connection, SHI, Memory Express, Caseking) | Refused access or returned other content |
| Exodia M, S and G2 data | Different products with different sizes |
| SATA 1.0a (university mirror) | Superseded by the official 3.0 copy |

## Licensing

- Seagate, Kingston, SATA-IO, SNIA and USB documents are copyrighted. Only facts
  and measurements are recorded here. No PDF, drawing or photo is in the repository.
- The two Commons photos are CC0, but they show vendor trademarks.
- Both models should be unbranded.

## Limitations

- Neither real object was measured by hand.
- No photo of the ST1000DM010 itself was examined. Finish and board details come
  from a sibling drive.
- Scaled coordinates depend on drawings that Seagate calls pictorial.
- Cover screw size, breather hole, pocket depths, the Exodia's side profile and
  its plug details remain unconfirmed.
