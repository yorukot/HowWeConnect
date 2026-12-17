# Satellites and ground stations: how the models were made

Model: `static/assets/models/space-1k.glb`. Script: `scripts/assets/build_space.py`. Positions, pivots, course
of signal and fibre: `src/lib/remote/layout/space.json`. Sizes: `data/raw/remote/satellites.json`, key `model`,
which names the source of each published value. The low satellite is the exception: it follows
`research/part-07/modelling-spacecraft.md`. Details: `data/raw/remote/shapes.json`, keys `satelliteDetails`
and `groundStationDetails`. Date: 2026-12-16 and 17.

The high satellite and both sites are invented. The low satellite is a simple model with the published sizes of one
real generation and an arrangement that we measured in public drawings; the sheet of Part 07 names it. Nothing
carries a name, a logo, a flag or a text. Everything is our own work, made in Python. Blender is used for one step only: how much
light reaches each vertex.

## What was chosen by us

Beyond the choices that `satellites.json` already marks as illustrative:

- **High satellite.** Geometry of the reflectors: each is a piece of a paraboloid with a focal length of 2.6 m
  whose focus is the cluster of feeds (at x ±0.96, y -3.5, z ±0.95 m). The centre of the reflector lies 2.3 m
  beside the axis, so the feeds do not stand in the beam and the beam passes the body. The feeds look at the
  centre of their reflector. This is a drawing that works, not the design of a real antenna.
- Number and places of thrusters, sensors, boxes, hold-down fittings and cables.
- **Large antenna.** The elevation axis lies 5.5 m above the ground, as in `satellites.json`. (A comment in
  `shapes.json` says 6.5 m; the dimension sheet wins.) Cassegrain form: the subreflector is a hyperboloid between
  the focus of the dish (4.0 m before its vertex) and the mouth of the feed (1.6 m). Toothed sector and gearbox for the elevation, instead of
  the jack screw of many real ones, so that the antenna can tip without a part that changes its length.
- **Sites.** Plan of both, buildings, ducts, generator, transformer. The fibre leaves the site in the east.
- **Low satellite.** The side away from the Earth: ribs, flat covers. Nobody shows it. Also the arms of the dishes.

## Low satellite: corrected on 2026-12-17

The first version had the sizes of `satellites.json`: 4.1 m along the wings, 0.25 m thick, wings 0.25 m beside the
body, two dishes. The measurements for Part 07 show that this was wrong. The body is turned by 90 degrees and the
wings stand far out on a folding lattice. The model was made again after that sheet:

| | First version | Now | Basis (see the sheet) |
| --- | --- | --- | --- |
| Body, along the wings x across | 4.1 x 2.7 m | 2.7 x 4.1 m | published |
| Edge of the body | 0.25 m | 0.10 m | measured in drawings |
| Free space between body and wing | 0.25 m | 3.35 m | measured, uncertain by 0.5 m |
| Span | 30.2 m | 35.0 m | follows from both |
| Dishes | two, 0.5 m | three, 0.7 m | number published, size measured |
| Optical terminals | three drums | three heads, 0.37 m wide | number published, size measured |
| Flat antennas | four | five, and a sixth field with a box | number published, size measured |

The patch of foil on its back was removed, because the pictures show none. Our version stays simpler than the one of
Part 07: the bars of the lattice are solid, and nothing inside the terminals is shown. `satellites.json` still has the
old sizes of this satellite.

## Photographs used for comparison

Looked at for construction, surface and light. Nothing was traced, and none of them is shipped.

| Picture | Holder and terms | What it taught |
| --- | --- | --- |
| [GOES-S, KSC-20180116-PH_KLS01_0059](https://images.nasa.gov/details/KSC-20180116-PH_KLS01_0059) and [_0075](https://images.nasa.gov/details/KSC-20180116-PH_KLS01_0075) | NASA media guidelines | Black foil with soft grey light, long folds; white radiator beside it |
| `images/shape-satellite-radiator-foil.jpg` (GOES-S) | NASA media guidelines | Strict grid of mirrors in a frame of foil, plates with rows of holes, struts |
| `images/shape-satellite-folded-solar-panel.jpg` (TDRS-K) | NASA media guidelines | Cells nearly black, thin copper lines and points |
| [Landsat 9, KSC-20210811-PH-RNB01_0041](https://images.nasa.gov/details/KSC-20210811-PH-RNB01_0041) | NASA media guidelines | Blankets held by buttons, folds that run between them |
| [TIRS, GSFC_20171208_Archive_e001780](https://images.nasa.gov/details/GSFC_20171208_Archive_e001780) | NASA media guidelines | Facets and sharp creases of amber foil |
| [34-metre antennas, PIA25136](https://images.nasa.gov/details/PIA25136) and [PIA26148](https://images.nasa.gov/details/PIA26148) | NASA/JPL-Caltech | Rings of panels with different whites, shadow of the subreflector, back frame |
| `images/shape-ground-dishes-front.jpg`, `-dish-side.jpg`, `-dish-back.jpg` | CC BY 2.0, see `visual-references.md` | Rim of straight pieces, petals, depth of the frame |

Not seen: the two pictures that the dimension sheet recommends on Wikimedia Commons. The site answered our
search with "429 Too Many Requests", so we stopped using it. Their description in `satellites.json` was used.
We found no free photograph of small covered antennas for low satellites. The domes follow the dimension sheet
and the usual construction of such covers (sections with flanges, bolted foot ring, hatch, fan).

## Rounds of comparison

The high satellite went through three rounds, the other three things through two (the first, and the second and
third together).

1. **First.** Weak: reflectors were plain discs; foil was an even crinkle without large folds; side walls looked
   like brown cardboard; cells were grey from afar; the top plate of the domes floated; the pedestal had a hard
   step in its shade. Changed: gores, seams and clips on the reflectors; blankets that puff between their buttons,
   with pull lines and boxes that bulge below; darker cells; more corners where shade changes.
2. **Second.** Weak: gold on two sides, although large communication satellites are black or silver; mirror tiles
   so small that they flickered; solar panels bright blue; white frame around the radiators; dish with a perfect
   circle as rim and one white for all panels. Changed: black and pewter foil, gold only around the engine and the
   drives of the wings; tiles of 0.1 m in a frame of foil with plates; cells nearly black with copper strips; rim
   of 48 straight pieces; panels of different age and dirt towards the lowest point.
3. **Third, in three.js with the compressed file.** Weak: the black foil looked like veined marble, although the
   same model looked right in the renderer used before. Lower creases alone helped little. What helped was a duller
   film (roughness 0.5 instead of 0.31, metal 0.6 instead of 0.85), as on the photographs. Also changed: small
   overlays no longer darken what they lie on; the cables below the fans of the domes ended in the air and now go
   into the foundation; in the coarser versions the gravel sank below the land around it, the seams of the
   reflectors broke into dashes and the sky flickered through the joints of the large dish.

The corrected low satellite was compared with the drawings of Part 07, not with photographs, in two rounds. Weak in
the first: wheels, joints and star trackers were open below and looked hollow; the metal strips between the antenna
fields broke into dashes. Both were changed.

## What is still weaker than the photographs

- Real blankets hang in bags, overlap and have loose edges. Ours are single sheets that end in a line.
- The body is very regular. Real ones are crowded with cables, connectors and brackets near every edge.
- The mirrors show the surroundings of the engine's light. Real ones show black space or the Earth.
- Low satellite: the antenna fields are plain film. A real mirror film shows the Earth; that depends on the engine.
- The fence is a picture of wires on a flat sheet. From less than about two metres this is visible.
- The gravel repeats every two metres, which shows from high above on large empty areas.

## Construction of the file

- Size: 2,471,852 bytes. Triangles drawn in the full version: 192,444 (high satellite 90,602, low satellite 10,130,
  large ground station 60,660, yard 31,052).
- Four materials: `space-parts` (one map of 1,024 px with cells, mirrors, concrete, cladding and 16 plain
  finishes), `space-foil` (normal map only), `space-gravel`, `space-mesh` (transparent, fence).
- Colour and baked shade are vertex colours. They multiply the map. A viewer that ignores them shows white things.
- `geo-reflectors` and `yard-domes` consist of one mesh that stands at two places below one node.
- Every moving part is modelled around its own pivot at the origin of the scene. `space.json` says where the pivot
  stands and about which axis it turns. The loader must therefore add the pivot itself.
- Names: `-mid` and `-low` behind the name give the coarser versions. The lowest version of the low satellite is
  `low-satellite-tiny` (38 triangles), meant for many instances.
- Both sites are gravel areas only. Land around them has to lie at y = -0.12 m or lower.

## Building it again

```
.venv/bin/python scripts/assets/build_space.py --layout                    # only space.json
.work/with-blender.sh .venv/bin/python scripts/assets/build_space.py       # .work/assets/space.glb
node scripts/assets/optimize.mjs space                                     # static/assets/models/space-1k.glb
```
