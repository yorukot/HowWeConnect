# The container ship: how the model was made

Model: `static/assets/models/ship-1k.glb`. Script: `scripts/assets/build_ship.py`. Positions, pivots and
places: `src/lib/remote/layout/ship.json`. Sizes: `data/raw/remote/ships.json`, key `model`, which names
the source of each published value. Date: 2026-12-16.

## The lines of the hull

We drew the hull ourselves. No hull of anybody was measured, traced or copied, and no table of offsets was
used. In particular nothing comes from the table of half widths that stood in `data/raw/remote/shapes.json`:
it was derived from a published test hull without a stated licence. This model never read that file.

What went in:

- The published main dimensions from `ships.json`: length 334 m, beam 42.8 m, depth 24.6 m, draught 13 m.
- Common practice for fast container ships: flat sides amidships; a long fine entrance at the waterline
  below a wide deck, so that the bow flares; a bulb just below the surface; a run that rises aft to a
  transom whose lower edge lies just above the water.
- The general look of the stern and of the bow on the photographs listed below.

How: seven curves along the length (half breadth at the waterline and at the deck, height of the bottom,
half width of the flat bottom, height of the bilge, roundness of the sections, rake of the stem), each with a
few points chosen by us and joined by a monotone cubic. A section follows from them by a formula (`half`).

Check, with `.work/part-06/ship/lines.py`, for 319 m between perpendiculars:

| Quantity                     | Ours  |
| ---------------------------- | ----- |
| Block coefficient            | 0.674 |
| Midship section coefficient  | 0.994 |
| Waterplane coefficient       | 0.829 |
| Displacement in sea water    | 123,000 t |

The first version had a block coefficient of 0.785. That is the shape of a slow, full ship, so the entrance
and the run were made finer. These numbers describe our model. They are not facts about a real ship.

## Photographs

Looked at on 2026-12-16 and 2026-12-17 for shape and proportion only. No picture, name, logo or colour scheme
was copied, and no copy of them is part of the site.

| Picture | Photographer, licence | What we took from it |
| --- | --- | --- |
| [4755758395](https://www.flickr.com/photos/40686262@N05/4755758395) | L2F1, CC BY 2.0 | Broad arc of the transom, rounded openings for ropes, wings of the bridge on tapered brackets with openings, dark gaps under the outer rows |
| [4755759101](https://www.flickr.com/photos/40686262@N05/4755759101) | L2F1 | Pedestals and lashing bridges along the side |
| [2875308472](https://www.flickr.com/photos/21442511@N08/2875308472) | jdnx | View from above: groups of rows over three hatch covers with gaps, even tops inside a bay, ribbed roofs with rust, small windows |
| [5369581593](https://www.flickr.com/photos/40322276@N04/5369581593) | NOAA | Dark green roof deck with white fittings |
| [8658120615](https://www.flickr.com/photos/29372296@N00/8658120615) | John D Fielding | Hull, waterline and funnel from the side |
| [137771066](https://www.flickr.com/photos/73269832@N00/137771066), [137784714](https://www.flickr.com/photos/73269832@N00/137784714) | Blue Ship, CC BY-NC-SA | Ends of containers, corner castings, lashing rods |
| [2155436566](https://www.flickr.com/photos/12575062@N00/2155436566) | Mr.Tea, CC BY-NC | Radar mast: platforms, yards, lights |
| [4057124187](https://www.flickr.com/photos/9837523@N07/4057124187) | found through Openverse | Antennas on a ship's roof |

Wikimedia Commons answered our search with HTTP 429 after about ten requests. We stopped there and did not try
again. All pictures above were found through Openverse and Flickr.

## How it is made

`scripts/assets/build_ship.py` draws everything: geometry, texture maps, baked light and the layout. With
`--layout` it writes only `src/lib/remote/layout/ship.json`. `scripts/assets/optimize.mjs` compresses the result.

- There are two materials: `ship-parts` for nearly everything and `ship-hull` for the outer shell.
- Paint and baked light are in the colours of the corners. The maps hold rust, dirt, weld seams and relief.
- A container is one object that is drawn many times. A place in `places` is `x, y, z, turn, colour, light`:
  the colour is an index into `containerColours`, the light is the share of sky that the stacks around it leave
  free. The tint of the instance is the linear colour times the light.
- Containers that cannot be seen are left out. One part, `cargo-core`, closes the space behind the others.
- No container has the blue that the site keeps for the signal. There are no names, logos or numbers.

## Numbers

Triangles with everything on show, all copies counted. The file is 2,034 kB (budget 2.5 MB).

| Version | Triangles |
| --- | --- |
| Full (budget 220,000) | 185,313 |
| Middle, `-mid` | 44,496 |
| Simple, `-low` | 15,790 |

## What we compared and changed

Test pictures were made in Blender on a plain sea, from the distances of the story.

| Round | What was weaker than on the photographs | What we changed |
| --- | --- | --- |
| 1 | Stacks too ragged, whole columns in one colour | More even tops inside a bay, more mixed colours |
| 1 | Lifeboat like a box, without believable davits | New hull with a canopy, fender and grab line; davits with falls and blocks |
| 1 | Roof of the bridge too empty | Second small dome, pole with receivers, hatch, lockers, pipes, cable runs, lower yard with lights |
| 1 | Mast too heavy | Slimmer, with cables in clips |
| 1 | Sea visible between the house and the funnel casing | Deck closed across the ship |
| 2 | Transom and radar beams had their faces inwards: one could look through the stern | Turned round; a ray test for all parts (`holes.py`) |
| 2 | Plates of the breakwater and the mast brackets black in the test pictures | Plates that are seen from both sides have a thickness |
| 2 | Feed of the dish looked like a light bulb | Slim tube, cone and flat plate, as on antennas of this kind |
| 2 | Texture of the deck drawn out beside the casing; house too grey | Deck divided; lighter white |
| 3 | Sea visible beside the first bays; inside of the bulwark stood out at the tip of the stem | Deck closed there; foot of the bulwark follows the rake of the stem |
| 3 | Pole with receivers close in front of the dish | Moved to the middle of the roof |

The dish was turned through elevations from −20° to 95° and up to 30° to either side in the second axis. The
least room between it and the cover was 5 cm (`clear2.py`).

The compressed file was unpacked and looked at again on 2026-12-17, in the full and the middle version close to
the house and in the simple version from a distance. A test sends about 55,000 rays at the ship from outside.
In the full version 0.3 % of them met the back of a face, mostly in the narrow gaps between containers.

## What is simplified

- The inside of the ship is not modelled. The bridge and the common room are only positions in the layout.
- The propeller, the rudder and the bulb are simple, because the water hides most of them.
- All containers have their doors towards the stern. Lashing rods are left out.
- Machinery on the decks is believable, not a copy of real equipment.
- The waterline is 324 m long and its middle lies at x = −1.6. At the bow it is finer than the formula for the
  wash in `sea.ts` assumes: full beam comes about 150 m behind the stem.
