# The package `landing`: station, beach manhole and the way of the cable

Built by `scripts/assets/build_landing.py` from the ground of `.work/assets/coast.glb`. Numbers for the engine are in `src/lib/ocean/layout/landing.json`. Photographs were looked at on 2026-12-16.

## What is invented

The station does not exist. It stands at this place only because the coast of this story has free ground there. It is not the plan, the look or the location of any real station, and no real station was used as a model.

Left out or made general on purpose:

- **Security.** The model shows a plain fence and an open gate, because a yard without them looks unfinished. It shows no arrangement for guarding or access, and the notes describe none.
- **Plan.** One hall with three rows, one closed part with two storeys. What is in the closed part is not shown and not named.
- **Equipment.** The racks are generic. The line equipment is a frame with equal cards. Power equipment is a row of plain closed cabinets. Nothing has a name, a logo or text, and no number of systems, power or capacity can be read from it.
- **Joint and anchor.** They show the idea: the armor is held, the core goes on, the fibers of two cables meet in a closed box. They are not a product and not working instructions.
- **Route.** The course is a smooth line made for the picture. It does not follow a real cable.

## Dimensions

| Thing | In the model | Basis |
| --- | --- | --- |
| Sea cable with two layers of armor | 46 mm | `src/lib/ocean/layout/subsea.json`, `data/raw/ocean/cable.json` |
| Land cable with one layer of armor | 31 mm | the same; that this type runs on to the station is a choice for this picture |
| Core | 17 mm | the same |
| Ducts | 110 mm, three side by side, about 1.25 m deep | chosen, not a source |
| Manhole | 3.6 m × 1.9 m × 2.35 m inside | chosen, after the look of the photographs below |
| Station | 32 m × 13.5 m, 8.4 m high | chosen |
| Yard | 72 m × 43 m | chosen |
| Water in the ground | 0.35 m above the sea at the beach, rising 4.5 mm per metre inland | chosen, only a quiet darker tone in the section |

The height of the ground is that of the package `coast`. The low ridge behind the beach, the hollow behind it and the level yard are added. The sea floor comes from `data/processed/ocean/landing.npz`.

Size of the result: 173,263 triangles at the full level with all copies, 59,532 at the middle, 15,128 at the lowest; 161 parts, six materials, 1.99 MB packed. In the views of the story at most about 121,000 triangles at the full level are in the picture, by spheres round the parts.

## Photographs used for the look

| What | Address | What it changed |
| --- | --- | --- |
| Beach manhole work in Pacific City, Oregon | <https://interactiveoceans.washington.edu/?p=6900>, <https://interactiveoceans.washington.edu/?p=6905> | Precast chamber set in sand; jointed iron pipe round the cable, a collar about every half metre |
| Waiao beach, Toucheng | <https://taiwanoutdoors.com/surfing/surfing-in-waiao>, <https://foreignersintaiwan.com/blog/waiao-beach> | Flat beach, wide smooth wet strip, narrow path through dense shrubs and beach she-oak, low concrete edge, Turtle Island on the horizon |

No photograph is part of the model or the site. All textures are computed.

Two services refused requests during the search: Wikimedia Commons answered with status 429 and `submarinenetworks.com` with status 403. Neither was asked again. There was therefore no good photograph of a cable station building to compare with, and the building follows ordinary small concrete buildings.

## Rounds

Each round: build, pictures from the views of the story together with the package `coast`, a list of what is weaker than the photographs, changes.

1. The first pictures showed a slot too narrow to see the ducts from the camera, sand ripples like a fingerprint, a blotchy grain on all concrete, plants of squares over a smooth ball, and the sea showing inside the slot near the water. The slot became wider and now ends before its floor lies below the sea. The ripples run along the shore. The plants have a ragged core and pointed leaves. Stones and roots stick out of the section.
2. The line of the water stood some metres in front of that of the coast, the grass was lighter and more yellow than the land around it, the ducts sank into their bed near the manhole, and the two racks of the story were too far apart for one picture. The beach now uses the levels of the coast itself, the grass takes its colour from the coast, bends get more points, and the line equipment stands three racks from the termination rack.
3. The wet sand began with a hard light band, the way from the gate met the lane in a point, and the low concrete edge had a step. All three were changed, and the dune got fuller grass.
4. Pictures of the packed file showed green and violet greys. The optimizer packs images wider than 64 pixels with loss, and the strip of swatches was 168 pixels wide. The swatches now lie in rows of eight, 32 × 24 pixels, and stay exact. At the lowest level the cables in the manhole ended in the air; a plain joint and anchor were added. Under the end of the path one could look through to the sea, so the path got an edge.

## Weak points

- The edge to the ground of `coast` can still be found from 250 m: the grass and the sand here have a grain, those of `coast` are smooth. How well both agree depends on the light of the engine. The test pictures only imitate it.
- The grass texture repeats every 2 m. This shows faintly from about 45 m.
- Bushes and trees consist of flat leaves that are much larger than real ones. From nearer than about 12 m they look like folded paper. Blades of grass are wider than real ones and stand too far apart for a real dune.
- The sand is lighter than that of the photographs, which is dark grey-brown. It follows the light sand of `coast`.
- The wet strip is a smooth, duller surface with a clear edge. It is no mirror, as on the photographs.
- Most racks are copies of two models. From the view at 8 m this can be seen.
- The layers of the ground are invented. No borehole or soil map was used.
- The sea floor near the beach is coarse, and the last points of the course follow a grid of 20 m.
