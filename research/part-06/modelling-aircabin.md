# The cabin of the aircraft: how the model was made

Model: `static/assets/models/aircabin-1k.glb`. Script: `scripts/assets/build_aircabin.py`. Names, order of the
parts that come off, places, cables and views: `src/lib/remote/layout/aircabin.json`, written by the same script.
Shape of the fuselage: `src/lib/remote/layout/aircraft.json` through `scripts/assets/flight.py`. Date: 2026-12-17.

## What it shows

The stretch of the fuselage that opens, x = -18.445 to -6.245 m, in the axes of the aircraft (x forward, y up,
z starboard, origin on the axis halfway along the length). Every part lies in its place without a transform.
Only `access-point`, `seat-group` and `seat-group-near` stand at places from the layout.

The type of aircraft is invented. There is no name, logo or writing on any part.

## Sizes and where they come from

| What | Value | From |
| --- | --- | --- |
| Section of the cabin: side wall, bins, ceiling | curves of the sheet | `data/raw/remote/shapes.json`, key `cabin.section`: planning documents of two wide-bodies, and our decisions |
| Seats | three, three, three; 13 rows here, 39 in the aircraft, 351 seats | our decision, within the planning documents named in `cabin.layout` |
| Seat, table, screen | `cabin.seat` of the same sheet | planning documents and our decisions |
| Frames, stringers, blankets, floor beams, ducts | `cabin.structure` of the same sheet | a public test report on a fuselage section, and our decisions |
| Access point | 254 x 203 x 74 mm | published, see `aircraft-connectivity.md` |
| Server, modem | 124 x 194 x 322 mm each | published standard box, see `aircraft-connectivity.md` |
| Antenna power unit | 457 x 229 x 140 mm | published, see `aircraft-connectivity.md` |
| Laptop, phone | built by `scripts/assets/build_devices.py` | the same models as in the home |

## What we decided

- **Both cables run on starboard.** The research sheet sketched the coaxial cables on port. No source names a side.
  On starboard the one open side shows the whole way from the phone to the antenna.
- **Rack.** It stands beside the centre line below rows 1 and 2, with the plugs towards the opening. The sheet put it on the
  centre line, 0.45 m farther back. A second rack faces it. Only two boxes have a part in the story: the two light ones.
- **Access point.** Its centre is at y = 2.215 m. The sheet said 2.05 m, which is inside the ceiling of our section.
  Six for the aircraft is our choice. Two of them are in this stretch.
- **Trays under the floor.** Real cables run along floor beams. We take the beams above the rack away with the floor,
  so the cables lie on two short trays.
- **Aisles.** They are 0.42 m wide between the armrests. That follows from the width of the seats and of the section.
- **Rows.** Seats are 0.813 m apart, four thirds of the distance between frames. So the windows do not line up with
  the rows.

## What is simpler than in reality

- Frames have no clips and no rivets. Window frames, doors, galleys and lavatories are missing; a wall with two
  curtains closes each end.
- The boxes in the racks are dummies. Real racks have more wires, labels and cooling pipes.
- Ducts and wires above the ceiling follow straight lines.
- Blankets have one film. Tapes, patches and labels are left out.
- All seats are equal. Only the two groups beside the device have seams and belts.
- There are no people. A few pillows, blankets, books and bags say that the seats are used.

## Photographs

Looked at on 2026-12-16 and 2026-12-17 for shape, proportion and material. Nothing was traced or copied, and no copy
is part of the site.

| Picture | Photographer, licence | What we took from it |
| --- | --- | --- |
| [40354390274](https://www.flickr.com/photos/69502324@N00/40354390274), [40354390184](https://www.flickr.com/photos/69502324@N00/40354390184) | airbus777, CC BY 2.0 | The whole cabin from both ends: wide head rests with folded wings, screens two thirds as wide as the seat, sockets beside the screen, light along the bins, oval service panels below the middle bins |
| [52446003356](https://www.flickr.com/photos/48770310@N05/52446003356), [52015021589](https://www.flickr.com/photos/48770310@N05/52015021589) | Cityswift - Ireland, CC BY 2.0 | Backs of seats with rounded upper corners and a dark rim of cloth, small latch above the table |
| [8643904000](https://www.flickr.com/photos/59963594@N02/8643904000) | JPC24M, CC BY-SA 2.0 | Quilted blankets between frames, dull film |
| [15101036832](https://www.flickr.com/photos/50868481@N00/15101036832) | akarmy, CC BY 2.0 | Boxes on shelves, bundles in clamps, floor beams with round holes |
| [775576158](https://www.flickr.com/photos/28781741@N00/775576158) | markjhandel, CC BY 2.0 | Windows from outside: light frame, dark inside |
| [344683989](https://www.flickr.com/photos/19332363@N00/344683989) | Ma1974, CC BY 2.0 | Bins: smooth doors, thin joints, small latches |

## Rounds

Each round: pictures of the four views, compared with the photographs above, then the list of what is weaker.

1. Frames and beams were single surfaces and vanished from one side. Cushions were too dark. The weave looked like a
   mosaic. The floor beams hid the rack, and a blanket hung in the air above it.
2. Corners of the cushions folded over themselves. The back of the window panels came through the front as a ring.
   The laptop could not be seen from outside. The head rests hung two centimetres in front of the backs.
   The file was too large.
3. The backs of the window seats cut four centimetres into the side wall, so the outer groups moved inwards and the
   backs became narrower. The blankets ended above the floor of the bay and let light through. The table got shade below laptop and
   phone.
4. First pictures from the compressed file. The wall at the tail stood in the way of the lengthwise view. Stringers came
   up to 5 mm through the shell above the windows; they now lie deeper.
5. The same pictures again from the compressed file, and the check of the skin.

## Numbers

| What | Value |
| --- | --- |
| Compressed file | 2,506,528 bytes |
| Triangles with everything in the picture, all 13 rows included | 237,742; simpler levels 94,852 and 54,130 |
| Parts | 48, with their simpler levels 111 objects |
| Materials | 5: painted parts, cloth, blankets, clear pane, display of the phone |
| One group of three seats | 2,422, 1,006 and 382 triangles; the near one 10,990 |
| Largest texture | 512 pixels |

Checked against the shell of `aircraft.glb` as it was on 2026-12-17: closed, every part lies at least 3.8 mm inside the
skin. Only the four cables reach it, at their passages below the radome. The shell is a mesh and lies up to 11 mm inside the
true curve, so a coarser shell needs this check again.

## For the engine

- `cuts` run on one opening, `wide` on a second one. `seats-hatch` is not an object: it stands for the places in
  `hatch.seats`. When all seats are shown, the hatch is closed again, see `hatch.rule`.
- The compressed file keeps an offset and a scale in every node. They must be applied before a part is moved.
- Faces are seen from one side only, except the curtains, which are drawn twice.
- `seat-group-near` leaves out the table of the window seat. `table-open` and `table-closed` stand there.
- A level that would save little was left out. The next finer one takes its place.
- The front wall of the opening belongs to `aircraft`. It hides the seats in front of x = -6.245. For more than the
  117 seats of this stretch, hide the aircraft and draw `cabin-beyond`, see `wideRule`.
- The lights along the bins are only bright paint. They need light from the scene to look lit.

## Still weak

- The window seats have about the same shade as the rest. Real windows make one side of the cabin far brighter.
- Frames look clean: no clips, no rivets, no fasteners on the beams.
- The many frames cut the view of the seats from outside.
- Cloth and leather have no wear. Seats are copies of each other.
- The shade is stored at the corners of the triangles. On large panels it is soft, and small contact shadows are missing.
