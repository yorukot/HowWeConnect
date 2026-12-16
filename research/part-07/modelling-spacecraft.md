# Modelling sheet: one communication satellite

Made on 2026-12-17. Numbers as data: `data/raw/space/optical.json` → `model`. Sources in square brackets: `data/sources/space-optical.json`. Pictures: `visual-references.md`.

Drawings, all our own:
- `modelling-spacecraft-plan.svg`: the side that faces the Earth
- `modelling-spacecraft-side.svg`: from the thruster and from a wing
- `modelling-spacecraft-terminal.svg`: the optical terminal, taken apart

## Which satellite

**Starlink V2 Mini**, launched since 2023. Only this generation, nothing from V1.5 or V3.

Why this one
- The sizes of body and wings are in a public filing [spacex-fcc-2022-10].
- Number and kind of lasers, antennas, thruster and wheels come from the operator, with drawings of this generation [starlink-technology].
- Two pictures taken in orbit by others confirm the shape [heo-v2mini-2023, vantor-v2mini-2025].

**Say openly:** "A representative model with the published sizes of one generation. We measured the arrangement in public drawings. The inside of the laser terminal is a teaching model." No name, no logo on the model.

## What changes against the low satellite of Part 06

| | Part 06 (`low`) | Now |
|---|---|---|
| Body | 4.1 m along the wings, 2.7 across | **2.7 m along the wings, 4.1 across.** The wings start from the long sides |
| Free space between body and wing | 0.25 m | **3.35 m**, bridged by an open lattice |
| Span | 30.2 m | **35 m** |
| Dishes | two, 0.5 m | **three, 0.7 m**, on arms beside the wings |
| Antennas to users | four | **five**, and a sixth field with a box |
| Depth of the body | 0.25 m | **0.10 m at the edge**, 0.3 m with the equipment |
| Optical terminals | three drums | three heads with a cover, 0.37 m wide. Two at one **short** edge of the body, one at the other |

The body was turned by 90° in Part 06. If both models appear in one film, the old one should follow.

## Frame

Metres. x along the wings. y away from the Earth. z towards the edge with the thruster. y = 0 is the Earth side of the body. Origin in its middle.

Basis: **P** published, **M** measured by us in drawings or pictures, **E** our estimate.

## Parts

| No. | Part | Size x × y × z | Position of the centre | Material and colour | Basis | Source |
|---|---|---|---|---|---|---|
| 1 | Chassis | 2.70 × 0.10 × 4.10 | 0, 0.05, 0 | Matt black and dark grey metal, thin light edge around the Earth side | P; depth M | [spacex-fcc-2022-10] |
| 2 | Antennas to users, five | 1.30 × 0.012 × 1.32 / 1.23 / 1.43 | x ±0.66; z 1.36, 0.065, −1.305. The place x +0.66, z −1.305 is part 3 | Grey-blue mirror film, very smooth; light metal strips between the fields | Number P, size M | [starlink-technology, spacex-brightness-guide] |
| 3 | Box in the sixth field | 0.42 × 0.09 × 1.46 | 0.35, −0.045, −1.32 | Light grey, flat; dark open gap x 0 to 0.14; film on x 0.56 to 1.31 | M | [starlink-technology] |
| 4 | Optical terminals, three | 0.37 × 0.28 × 0.30 | (−0.90, 2.22), (0.90, 2.22), (−0.90, −2.25) as x, z; y 0.07 | Dark castings, one window | Number P, rest M | [starlink-technology] |
| 5 | Dishes, three | 0.70 across, 0.12 deep; sub-reflector 0.19 | (−2.67, 1.62), (−2.51, −1.94), (2.51, 1.80); y 0.18 | Matt black; six-sided plate 0.82 m behind each | Number P, rest M | [starlink-technology, spacex-brightness-guide] |
| 6 | Arms of the dishes | about 0.10 thick, 0.6 long | From plates A, B, C to the dishes | Black, two joints each | E | [starlink-technology] |
| 7 | Plates A to D | 0.02 thick | Corners below | Plain light grey, matt | M | [starlink-technology] |
| 8 | Thruster on its plate | Plate 0.34 × 0.24 × 0.03; thruster 0.11 across, 0.08 deep | 0, 0.13, 2.70 | Black plate with round corners, four struts; pale ceramic ring | M | [starlink-technology] |
| 9 | Cylinder across the body | 0.18 across, 4.7 long; end ring 0.23 | 0, 0.12, 0 | Glossy black, dark dome at both ends | M | [starlink-technology, starlink-gen2-paper-2023] |
| 10 | Tubes for the stack, four | 0.12 across, 0.28 high | x ±0.485, z ±2.19 | Black, bare metal ring on the Earth side; beam 0.11 wide between each pair | M | [starlink-technology] |
| 11 | Reaction wheels, four | 0.35 across, 0.10 deep | x ±0.31, y 0.19, z ±2.36 | Dark grey covers with six ribs, tilted outwards about 30° | Number P, size M, tilt E | [starlink-technology] |
| 12 | Star trackers, two | 0.11 across, 0.15 long | (−1.21, 2.24), (1.28, 2.18); y 0.15 | Black, deep black inside | M | [starlink-technology] |
| 13 | Drives of the wings | Post 0.10 × 0.50 × 0.14 | x ±1.41, y 0.35, z 0 | Dark grey | M | [starlink-technology] |
| 14 | Lattice, two | Arms cross every 3.15 m; 0.74 wide; bars 0.05 with triangular holes | Knees at x ±2.80, 5.95, 9.10, 12.25, 15.40; y 0.55 | Dark grey | M | [starlink-technology] |
| 15 | Wings, two | 12.80 × 0.01 × 4.10 | x from ±4.70 to ±17.50, y 0.68 | Cells very dark blue; back pale grey, matt, with the lattice in front of it | Size P, place M, thickness and colour E | [spacex-fcc-2022-10, heo-v2mini-2023, vantor-v2mini-2025] |

**Whole satellite:** span 35.0 m (34 to 36), length of the body with equipment 5.25 m, mass in the filing 800 kg. Press reports say about 30 m. That is the sum of body and wings without the free lattice [spaceflightnow-v2mini-2023].

**Corners of the plates** as x, z
- A: (−1.37, 0.41) (−2.00, 0.41) (−2.25, 1.10) (−1.77, 1.46) (−1.57, 1.51) (−1.37, 1.06); y 0.15
- B: (−1.38, −0.85) (−1.88, −0.85) (−1.88, −1.73) (−1.38, −1.73); y 0.14
- C: (1.37, 1.70) (1.87, 1.70) (1.87, 0.84) (1.37, 0.84); y 0.08
- D: (1.37, −1.00) (2.05, −1.00) (2.05, −1.80) (1.90, −1.95) (1.37, −1.98); y 0.10

A, B and C carry the arms of the dishes. D carries nothing.

## Optical terminal

Outer form, measured with about ±20 percent in one drawing [starlink-technology]. The order follows the drawing, from the side away from the Earth downwards.

| Part | Size | Look |
|---|---|---|
| a Base plate with feet | 0.24 × 0.02 × 0.20; over the feet 0.30 × 0.22 | Dark casting |
| b Drum that turns the head | 0.18 across, 0.035 high | Dark grey |
| c Upper drum | 0.09 across, 0.035 high | Dark grey, cables beside it |
| d Head with cover | 0.37 × 0.17 × 0.26 | Black cover, open at the front; a lighter telescope housing lies inside on its side |
| e Window in a ring | 0.08 clear, ring 0.11, four screws | Dark glass, weak reflection |
| f Oval plate with ribs and a slot | 0.27 × 0.03 × 0.19 | Light grey, on the Earth side |

Inside: **a teaching model**, after NASA's MAScOT terminal [nasa-mascot-2021] and a textbook chapter [carrasco-casado-2020]. Sizes are our estimate.

1. Window, keeps sunlight out
2. Main mirror, 0.08 m
3. Small mirror and fold mirror: make the beam narrow, a few millimetres
4. Fast mirror, 0.02 m: follows every tremble
5. Second mirror, 0.02 m: points a little ahead of the partner
6. Two dividers: separate outgoing from incoming light
7. Detector that sees where the partner is
8. and 9. Ends of two glass fibres, in and out
10. Dark box of about 0.25 × 0.10 × 0.20 in the body: laser, amplifier, modem. Similar boxes sold by others measure 0.16 × 0.17 × 0.21 and 0.26 × 0.19 × 0.24 [mynaric-condor-mk3, tesat-scot].

**Motion.** Turn the head around y, tilt the telescope a few degrees. A partner 1,000 to 2,000 km away stands 4 to 8° below the horizontal. The motion in use is very slow. A visible tremble would be wrong.

**For the exploded view.** Five groups are enough: window, telescope, moving mirrors, detector and fibres, electronics. Part them along the light path.

## Surfaces

- **Black is the main colour.** The photograph of the stack before launch shows nearly everything matt black [starlink-gen2-paper-2023]. Bare metal only on rings and screws.
- **The Earth side is a mirror.** The film reflects the Earth and black space, with a blue tone [spacex-brightness-guide]. In the picture from orbit the body is blue-violet [vantor-v2mini-2025]. Render it with a low roughness and a dark environment, not as a light grey sheet.
- **Cells** are nearly black, with thin lines every few centimetres. One photograph of folded cells is in `research/part-06/images/`.
- **The back of the wings** is an opaque sheet with pigment [spacex-brightness-guide]. Colour not stated; pale in the picture from orbit.
- No gold foil. We saw none on this satellite.
- One light source, hard shadows, dark side nearly black, with weak blue light from the Earth.

## What makes it look real

- It is wide and extremely thin: 35 m long, and the edge of the body is as thick as a hand is wide.
- The wings do not touch the body. One sees the Earth through the lattice.
- The parts crowd along the two short edges. The Earth side is nearly empty.
- Order within the crowd: left to right on the thruster edge: star tracker, terminal, tube, wheel, thruster, wheel, tube, terminal, star tracker.
- Not symmetrical: three dishes, three terminals, one box.

## What models usually get wrong

- Boxy body with gold foil and round dishes in front.
- A rocket engine with a bell. The thruster is a flat ring of 11 cm.
- A glowing thruster. It works only when the satellite climbs, corrects or comes down. Keep it dark.
- Wings as stiff panels with thick frames, directly at the body.
- A lit laser beam.

## Documented or estimated

| Published | Measured by us | Our estimate or not known |
|---|---|---|
| Body 2.7 × 4.1, wings 12.8 × 4.1 | All positions | Thickness and colour of the wings |
| 3 lasers, 5 + 3 antennas, 4 wheels, argon thruster, 2 wings | Free space to the wings, span | Arms and joints of the dishes |
| Mirror film, black paint, opaque back of the wings | Depth of the body, dishes, thruster | Whole side away from the Earth: we found no picture |
| | Outer form of the terminal | Inside of the terminal and of the body |

**Not stated by anyone, so never label it:** the box (3), the plates (7), the oval plate (f). The cylinder (9) is a gas tank in our reading only.

**How it flies** is not documented for this generation. Thrust must point along the orbit to raise it. So z along the flight and wings across it is a reasonable choice. In use, the wings turn with the Sun around x.

## How we measured

1. Two drawings of the operator show the same body from two sides.
2. We fitted both cameras and 36 points together. The only lengths put in were 2.7 and 4.1 m from the filing.
3. The mean error is 1 pixel, about 0.01 m. Left and right come out equal, although nothing forces them to.
4. With the wings on the 2.7 m sides, no camera fits. That is how we found that the body of Part 06 is turned.
5. The free space to the wings: the gap between both wings is 0.74 of a wing in one picture from orbit and 0.77 in the other. This gives 9.4 and 9.8 m. The operator's drawing gives about 8.2 m, with a worse fit (5 pixels). We use 9.4 m.

Errors: positions about 0.05 m, soft or hidden edges 0.1 m, place of the wings 0.5 m, terminal 20 percent.
