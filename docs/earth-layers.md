# Layers of the Earth home

Free exploration starts at the Earth, and every way into it that has no more specific place ends
there: the first item of the bar at the bottom, the start of the site, and leaving the tour at a
picture of the Earth that belongs to no topic. At the Earth the visitor switches layers on and off:
the submarine cables, the satellites of the catalogue, the people points of Part 07, and day and
night. This page explains how the layers work and how to add one, for example the country colourings
of Part 08.

When the visitor leaves the tour at such a picture, for example with "Explore the Internet" at its
end, the switches start from what the picture shows (`seen`). The camera stays, and over about a
second the picture becomes what the switches say: things that no switch stands for, such as the few
satellites of Part 01 or the places of Part 06, fade.

## How it fits together

| File                            | What it holds                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/lib/earth/layers.ts`       | The `EarthLayer` type, the registry `EARTH_LAYERS`, and pure functions over the state of the switches. |
| `src/lib/earth/home.ts`         | The Earth home as a `View` of no topic (`homeView`), and the picture it composes (`composeHome`). |
| `src/lib/earth/legend.ts`       | The placeholders of the legend sentences (`legendParams`).                                       |
| `src/lib/ui/EarthLayers.svelte` | The switches, the search buttons, and the legends.                                               |
| `src/lib/engine/director.ts`    | Starts at the home, remembers the switches in `#homeLayers`, and returns to them in `visit('earth')`. |

The state of the switches is a set of `Choices`, the same type as the choices of a topic view. Each
overlay is one choice with the values 0 and 1. Each set of colourings is one choice: 0 for none, and
1, 2, … for its colourings in the order of the registry. The director blends a change of layer as it
blends any other change of view, and keeps the state while the visitor is elsewhere. The switches are
not stored after the page is closed.

A layer draws nothing itself. It writes numbers into the picture of the Earth: the `World`, or a
layer of `Layers` in `src/lib/world/layers.ts` such as `space`. The actors read those numbers, as
they do in the tour.

## The `EarthLayer` type

| Field     | Meaning                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `id`      | The name of its choice. Unique among the layers and the sets.                                                                             |
| `kind`    | `overlay`: switched on and off by itself, drawn over the ground. `colouring`: paints the ground, and belongs to a `set`.               |
| `set`     | For a colouring: `{ id, name, none }`. At most one colouring of a set is on. `name` and `none` are text keys.                         |
| `name`    | The text key of its switch.                                                                                                               |
| `initial` | Whether it is on the first time the visitor comes to the Earth. For a set, the first colouring with `initial` is the start value.       |
| `packs`   | The packs that it needs, names from `PACKS` in `src/lib/engine/stage.ts`. They load the first time it is switched on, never before.    |
| `catalog` | Set it if its points are the satellites of the catalogue. Searching, choosing and following satellites, and the clock, then work.    |
| `live`    | Set it if it changes with the moment on show. Without the catalogue, that moment is the visitor's clock.                               |
| `find`    | The text key of a button that opens a list of what it shows.                                                                              |
| `legend`  | `(on) => Legend`. What its marks mean. `on(id)` tells whether another layer is on.                                                         |
| `paint`   | `(picture, { on, clock }) => void`. Writes its numbers. `clock` is in seconds after `EPOCH` in `src/lib/tour/space.ts`.               |
| `seen`    | `(picture) => boolean`. Whether a picture already shows it, even faintly. When the visitor leaves the tour at the Earth, the switches start from this, and the picture then blends to what they show. |

A `Legend` has a `note`, a text key for one or two sentences, a `brief`, a text key for one short line
that a phone shows instead while more than two layers are on, and for colourings a `ramp`:

```ts
ramp: {
	colours: ['#f1eee6', '#9db7c9', '#2f5d7c'], // from the lowest value to the highest
	from: { value: 0, unit: 'percent' },
	to: { value: 100, unit: 'percent' },
	missing: '#d8d4cc' // countries without data
}
```

The values are written with `Formats.unit`, so `unit` is a unit that `Intl.NumberFormat` knows. If a
note has placeholders, fill them in `legendParams` in `src/lib/earth/legend.ts`.

Layers paint in the order of `EARTH_LAYERS`, which is also the order of the switches. Paint only the
numbers that belong to the layer. Everything else stays at rest, so that switching a layer off
returns its numbers to rest.

## Adding a layer

The example adds the countries coloured by Internet adoption, one of the colourings of Part 08.

1. **Give the picture the numbers it needs.** A colouring of the countries needs an actor that colours
   them and a number that says which measure it shows and how strongly. Add the number to `World` and
   `REST` in `src/lib/world/state.ts`, or a layer to `Layers` in `src/lib/world/layers.ts` (Part 08
   plans one called `divide`). See [New objects](adding-a-sequence.md#new-objects).

2. **Put its data in a pack.** If the layer needs a file, add a pack to `PACKS` and a loader to `load`
   in `src/lib/engine/stage.ts`. The home loads it only when the layer is switched on, and the picture
   waits for it.

3. **Declare the layer** in `src/lib/earth/layers.ts` and add it to `EARTH_LAYERS`:

   ```ts
   const MEASURE = { id: 'measure', name: 'layer.measure', none: 'layer.measure.none' } as const;

   const adoption: EarthLayer = {
   	id: 'adoption',
   	kind: 'colouring',
   	set: MEASURE,
   	name: 'layer.adoption',
   	initial: false,
   	packs: ['divide'],
   	legend: () => ({
   		note: 'layer.adoption.about',
   		ramp: {
   			colours: ['#f1eee6', '#2f5d7c'],
   			from: { value: 0, unit: 'percent' },
   			to: { value: 100, unit: 'percent' },
   			missing: '#d8d4cc'
   		}
   	}),
   	paint: ({ layers }) => void (layers.divide = { ...REST_DIVIDE, measure: 'adoption', presence: 1 }),
   	seen: ({ layers }) => layers.divide?.measure === 'adoption' && layers.divide.presence > 0.5
   };
   ```

   The layer `divide`, its fields, the pack `divide`, `REST_DIVIDE` and the text keys are examples:
   Part 08 defines them. The speeds, prices and IPv6 adoption are three more colourings with
   `set: MEASURE`. The population
   layer is either a fifth colouring of the same set, or an overlay if it is drawn as points that can
   lie over a colouring.

4. **Write the texts.** Add the keys to `src/lib/i18n/locales/en/ui.ts`: the name of each switch, the
   name of the set and its word for none, and each legend note. Other languages fall back to English
   until they are translated.

5. **Test it.** `tests/unit/earth-layers.test.ts` already checks for every layer that its text keys
   exist, that its legend has no unfilled placeholder, and that `seen` agrees with `paint`. Add a test
   for anything that the layer computes.

6. **Look at it** at the Earth, with each other layer on and off, at 1440×900 and 390×844.

## What the interface does with a layer

- An overlay is a switch: a button with `role="switch"` and `aria-checked`, and its name as text.
- A set is a group of buttons with `aria-pressed`, one for each colouring and one for none.
- While a layer is on, its legend stands under its switch. On a tall screen the switches stand in
  one block above the bar at the bottom, and the legends stand above the globe.
- The switches step aside while a list or a single cable or satellite is open.
- With more than two layers on, a tall screen shows each `brief` instead of each `note`.
- A switch does not move a camera that the visitor has moved. An untouched globe is framed again
  for what is on (`homePose` in `home.ts`): on a tall screen it is smaller while the satellites are on.
- When a cable, a satellite or the list of satellites closes, the keyboard goes back to the button
  that opened it.

## Day and night

The layer `daylight` lights the Earth from the Sun as it stands at the moment on show. The position of
the Sun comes from `sunDirection` in `src/lib/engine/shaders/space.ts`, the low-precision formula of the
Astronomical Almanac (about 0.01° from 1950 to 2050). `tests/unit/space-sky.test.ts` compares it with
JPL Horizons. No texture of the night is used: the night side is the same map, darker.

Without the satellites, the moment is the visitor's clock, and the picture follows it for six hours.
With the satellites, the moment is the clock of the catalogue, which cannot leave the window around
the date of the catalogue. The legend says which of the two is shown.
