# The antennas of the aircraft: how the model was made

Model: `static/assets/models/antennas-1k.glb`. Script: `scripts/assets/build_antennas.py`. Order, distances, pivots,
cables and the way of the signal: `src/lib/remote/layout/antennas.json`, written by the same script (`--layout`).
Sizes: `data/raw/remote/aircraft.json`. Place on the aircraft: `src/lib/remote/layout/aircraft.json`. Date: 2026-12-17.

## What it shows

1. A piece of the crown of the fuselage, 2.92 x 1.72 m, with rivets, a doubler, two openings with sealed plates, seven
   lugs, and frames, stringers and short beams on the inside.
2. An antenna steered by motors: seven fittings, adapter plate, bearing with gear ring and rotary joint, turning
   frame with two motors and electronics, panel, cables.
3. Its radome, with a piece that comes out and shows the sandwich at the cut.
4. Two flat electronic antennas on a low plate below a low radome. One opens into cover, radiating elements, board with
   chips, cooling plate and housing.
5. An antenna for ground networks, as it hangs below the belly.

The antennas are representative. They are no product of any maker. No part has a name, a logo or writing.

Axes: x forward, y up, z starboard, metres. The origin lies on the outer skin at the crown, below the middle of the
radome. The skin is the surface of `aircraft.json` at that place, so the piece lies exactly on the aircraft.

| Version | Triangles | Pieces to draw |
| --- | --- | --- |
| Full | 137,916 (35,772 of them the flat antenna) | 53 |
| `-mid` | 35,545 | 46 |
| `-low` | 11,778 | 28 |

20 parts, each in three versions. Four materials. Textures up to 1,024 pixels. 2.13 MB after compression.

## Published, and our choice

| What | Value in the model | Published | Ours |
| --- | --- | --- | --- |
| Radome | 2,440 x 1,120 x 391 mm | 2,441 x 1,031 x 391 mm [aeroshield] | width, for the same reason as in the aircraft package; the height is measured from the crown |
| Adapter plate | about 2.3 m long at the top, 81 mm high in all | 2,189 x 1,001 x 81 mm [aeroshield] | its rim follows our shell, so it is longer and wider |
| Lugs | seven, at the places in `aircraft.json` | seven; places measured in a drawing without scale [lugs] | form of lug and fitting |
| Turning antenna | swept diameter 947 mm | 947 mm, 218 mm high [viasat], [f310] | it stands 150 mm before the middle |
| Panel | 830 mm wide between its brackets, 165 x 60 mm | 762 to 914 x 152 to 203 mm are usual [aperture] | 830 mm |
| Openings of the panel's face | 11.2 mm apart | seen on the photograph, no number | half a wavelength at about 13.4 GHz |
| Flat antenna | 762 x 625 x 53 mm | 762 x 625 x 53 mm, for business aircraft [hughes] | two behind each other on a large aircraft |
| Its elements | 56 x 46, 12.5 mm apart; one chip for four | none | all of it: half a wavelength at 12 GHz |
| Low radome of the flat antenna | 2.40 x 1.08 m, 98 mm above the crown | "less than three inches tall" for an antenna without radome [ses] | all sizes |
| Belly antenna | 383 x 115 x 198 mm | 383 x 115 x 198 mm, for business aircraft [gogo] | curve of the blade |
| Sandwich of the radome | 10 mm, skins 0.9 mm, cells 6.4 mm | glass or quartz fibre with a core of honeycomb or foam [patent] | all numbers |
| Strips against lightning | six metal strips | a rule demands that current is led away [cfr] | number and form |
| Openings in the skin | right and left of the centre line | separate places for both groups of cables [lugs] | size and exact place, as in `aircraft.json` |

[viasat]: https://www.viasat.com/content/dam/us-site/aviation/documents/600539_Global_Aero_Terminal_5520_008_aag.pdf
[aeroshield]: https://www.astronics.com/docs/default-source/documents-aerosat/datasheets/atro-aeroshield-radome-datasheet-v3.pdf?sfvrsn=2
[f310]: https://www.astronics.com/docs/default-source/documents-aerosat/datasheets/atro-flitestream-f-310-v3.pdf?sfvrsn=2
[lugs]: https://www.satcom.guru/2016/09/second-generation-kuka-satcom-pp792.html
[aperture]: https://www.satcom.guru/2016/04/aero-antennas-bigger-is-better.html
[hughes]: https://hughes.com/uk/solutions/network-security-services/defence-communication-network/gogo-galileo-esa
[ses]: https://www.ses.com/solutions/aviation/onboard-solutions
[gogo]: https://mro.acijet.com/wp-content/uploads/Data-sheet-Gogo-AVANCE-LX5.pdf
[patent]: https://patents.google.com/patent/US8760354B2/en
[cfr]: https://www.ecfr.gov/current/title-14/section-25.581

## Decisions

- **Shape of the shell.** Footprint and top are those of the radome in `aircraft.json`. The section across is full,
  because the turning panel needs the room at its ends. The aircraft package takes this shell, its seal, screws and
  strips, and the rivets of the piece of skin from `build_antennas.py`, because the tour replaces one model with the
  other in a single frame. After a change of the shell or the skin here, build the aircraft again.
- **Piece of the radome.** `radome-section` fits the shell without a gap. It is our device for the picture: nobody
  cuts a radome in service. The skins are stepped back at the cut so that the layers read.
- **Adapter plate.** It ends in a rim that leans against the shell from inside, with the screws through both, as on the
  photograph. The cut-outs are our drawing.
- **Port opening.** It crosses the fuselage frame at x = -5.025 m in `aircraft.json`. The sealed plate lies above the
  frame, and the beams beside the opening end at it. A real opening would keep clear of a frame.
- **Cables.** Two white coaxial cables to starboard, power and control in black to port. They end at the plugs that the
  cabin package uses (`aircabin.json`, `equipment.crown`).
- **Second flat antenna.** It stays closed. One opens, so that the picture stays clear.
- **Layers of the flat antenna.** Cover, elements, board, cooling plate, housing. No source shows the inside of such an
  antenna for aircraft in detail. Chips have no name, and their number is ours.

## Simpler than in reality

- No bonding straps, sealant beads, shims, placards, drain holes or lock wires.
- Rivets are 29 and 36 mm apart, about one and a half times as far as usual, because each costs triangles.
- The gear ring has 96 teeth of a simple shape, the pinion 11. The inside of bearing and rotary joint is not modelled.
- The boxes are closed. The panel has no inside: amplifiers and waveguides are named in the text, not shown.
- The seal of the radome is one bead.
- The panel's openings, the radiating elements, the tracks and the pads of the cooling plate are drawn in one picture
  with relief, not modelled. The chips are modelled.

## Photographs and drawings

Looked at on 16 and 17 December 2026 for shape, proportion and material. All rights are reserved by the makers.
Nothing was traced or copied, and no copy is part of the site.

| Picture | What we took from it |
| --- | --- |
| Antenna without radome, in the data sheet [viasat] | White film over a fine square grid, panel with stepped corners in a cast tray, black girder with triangular windows, black end plates, a bright box with connectors on the girder, white cables with black ties, green clamps along the lower edge |
| Radome and plate, in the data sheet [aeroshield] | Light grey shell, blunt in front and long at the rear, dark screws, small openings for air, grey seal; pale green plate with large cut-outs, joint, strap with rows of rivets |
| Antenna with a narrow panel, in the data sheet [f310] | Proportion of ring, girder and panel |
| Blades below the belly, in the data sheet [gogo] | Thick white blade, swept back, round at the end, on an oval foot with dark screws |
| Lugs, fittings and plugs, drawings on [lugs] and on [another page](https://www.satcom.guru/2018/01/pp792-focused-on-finish-line.html) | Seven lugs with two ears, fittings below the plate, two groups of plugs |

## Rounds

Each round: pictures from the directions of the story (closed, radome lifted, all apart, flat antenna apart, belly
antenna) and close-ups, compared with the photographs above, then changed.

1. **Weaker than the photographs:** metals and film too dark; dirty clouds on the white paint; dark specks on the shell;
   strips against lightning uneven; panel half hidden below the lifted radome. **Changed:** the dark colours came from
   the test picture, not from the model. Calmer paint. Window with bowed sides. Strips with even steps to the rim.
   Radome lifted to 2.2 m. Cables of the flat antenna added.
2. **Found by measuring:** the shell cut into the doubler, the panel's brackets into the flanges of the axis, the pinion into
   the gear ring, two cables into the bearing. **Changed:** shell and seal stand on the doubler, brackets
   5 mm in from before, pinion and ring with one pitch and play, plugs below the hub. The plugs in the skin moved by about
   10 mm to the places that the cabin package uses.
3. **Seen:** specks on the shell still there; one strip below the surface at the rear; baked shade like stains beside strips,
   lugs and on large faces. **Changed:** the outer skin of the cut-out piece follows the lines of the core below it, so no
   flat triangle lies under it; strips have more points where the shell bends; no baked shade on painted shells, and less on
   large faces.
4. **Too large:** 4.1 MB. **Changed:** shade per vertex, patterns moved into the picture, fewer materials and less detail in the
   middle and low versions. Rivets drawn as squares looked wrong close up and became heads again.
5. **Seen in the lighter versions:** face of the panel hidden, shell drawn twice, stringers through the skin, uneven
   shade near the rim. **Changed:** all four. The stringers showed because triangles up to 0.72 m wide cut across the
   bend of the skin; now they are at most 0.16 m wide.
6. **Found by measuring and from below:** the housing of the flat antenna was 9 mm too wide and stood 4.5 mm above its plate;
   three points for leader lines lay 4 to 20 mm beside their part; the walls below the plates had no back.
   **Changed:** all of them.

## Checks

Done on 17 December 2026 with the last build.

| Check | Result |
| --- | --- |
| Assembled, each part against each other | Two contacts, both meant: the cut-out piece in its window, the stringers on the skin |
| Panel and frame turned: headings every 30°, elevations -10° to 90° every 20° | No contact |
| Least distance to the inside of the shell: headings and elevations every 10°, every seventh point | Frame 32 mm, panel 49 mm |
| Apart, share of each layer that the camera of the story sees | Turning antenna: 73 to 100 %. Flat antenna: cables 51 %, plate 60 %, all others 74 to 100 %. The frames lie below the skin and show only their ends (2 %) |
| Points for leader lines | At most 0.5 mm from their part, none hidden |
| Faces turned the wrong way, pictures from above and below | None seen |
| Compressed file, unpacked and drawn again | 60 names, textures of 512 and 1,024 pixels, same picture as before compression |

## Open

- Real pictures of a lug with its fitting in place, and of a plate from below, were not found under a free licence.
- Number and form of the lightning strips (see also `aircraft-connectivity.md`, open questions).
- Size of an electronic antenna on an airliner.
