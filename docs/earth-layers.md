# Layers of the Earth home

Free exploration starts at the Earth, and every way into it that has no more specific place ends
there: the first entry of the menu (`src/lib/ui/menu.ts`), the start of the site, and leaving the tour at a
picture of the Earth that belongs to no topic. At the Earth the visitor switches layers on and off:
the submarine cables, the satellites of the catalog, the people points of Part 06, and day and
night. The visitor can also color the countries by one measure of the Internet Atlas, read the
profile of one country and compare two. This page explains how the layers work and how to add one.

When the visitor leaves the tour at such a picture, for example with "Explore the Internet" at its
end, the switches start from what the picture shows (`seen`). The camera stays, and over about a
second the picture becomes what the switches say: things that no switch stands for, such as the few
satellites of Part 01 or the places of Part 05, fade.

## How it fits together

| File                            | What it holds                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/lib/earth/layers.ts`       | The `EarthLayer` type, the registry `EARTH_LAYERS`, and pure functions over the state of the switches. |
| `src/lib/earth/atlas.ts`        | The Internet Atlas: its colorings of the countries (`COUNTRY_LAYERS`) in the set `atlas`, the countries picked out, the year of Internet use, which country lies under a point, and the profile of a country. |
| `src/lib/earth/home.ts`         | The Earth home as a `View` of no topic (`homeView`), and the picture it composes (`composeHome`). |
| `src/lib/earth/legend.ts`       | The placeholders of the legend sentences (`legendParams`).                                       |
| `src/lib/divide/atlas.ts`       | The layers of the atlas as files (`ATLAS_LAYERS`, `AtlasLayer`), which the tour draws as well.    |
| `src/lib/ui/EarthLayers.svelte` | The switches, the list of country data, the search buttons, and the legends.                     |
| `src/lib/ui/AtlasLegend.svelte` | What the colors of the countries mean, read from the file of the layer, and the slider over the years. |
| `src/lib/ui/Countries.svelte`   | The list to find a country, the profile of the one picked out, and two countries side by side.   |
| `src/lib/engine/director.ts`    | Starts at the home, remembers the switches in `#homeLayers`, and returns to them in `visit('earth')`. |

The state of the switches is a set of `Choices`, the same type as the choices of a topic view. Each
overlay is one choice with the values 0 and 1. Each set of colorings is one choice: 0 for none, and
1, 2, … for its colorings in the order of the registry. Then come the choices that layers and sets
add (`choices`): the countries picked out (`country` and `versus`) and the year of Internet use
(`year`). The director blends a change of layer as it blends any other change of view, and keeps the
state while the visitor is elsewhere, the countries picked out included. The switches are not stored
after the page is closed.

A layer draws nothing itself. It writes numbers into the picture of the Earth: the `World`, or a
layer of `Layers` in `src/lib/world/layers.ts`, such as `space` or `divide`. The actors read those
numbers, as they do in the tour.

## The `EarthLayer` type

| Field     | Meaning                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `id`      | The name of its choice. Unique among the layers and the sets.                                                                             |
| `kind`    | `overlay`: switched on and off by itself, drawn over the ground. `colouring`: paints the ground, and belongs to a `set`.               |
| `set`     | For a coloring: `{ id, name, none, choices? }`. At most one coloring of a set is on. `name` and `none` are text keys.                  |
| `name`    | The text key of its switch.                                                                                                               |
| `group`   | For a coloring: the text key of the heading under which its set lists it.                                                                |
| `choices` | Other numbers that the visitor sets while it is on, such as a year. They are remembered as the switches are.                            |
| `initial` | Whether it is on the first time the visitor comes to the Earth. For a set, the first coloring with `initial` is the start value.        |
| `packs`   | The packs that it needs, names from `PACKS` in `src/lib/engine/stage.ts`. They load the first time it is switched on, never before.    |
| `catalog` | Set it if its points are the satellites of the catalog. Searching, choosing and following satellites, and the clock, then work.      |
| `live`    | Set it if it changes with the moment on show. Without the catalog, that moment is the visitor's clock.                                 |
| `find`    | The text key of a button that opens a list of what it shows.                                                                              |
| `legend`  | `(on) => Legend`. What its marks mean. `on(id)` tells whether another layer is on.                                                         |
| `paint`   | `(picture, { on, value, clock }) => void`. Writes its numbers. `value(id)` is the value of a choice. `clock` is in seconds after `EPOCH` in `src/lib/tour/space.ts`. |
| `seen`    | `(picture) => boolean`. Whether a picture already shows it, even faintly. When the visitor leaves the tour at the Earth, the switches start from this, and the picture then blends to what they show. |

A `Legend` has a `note`, a text key for one or two sentences, and a `brief`, a text key for one short
line that a phone shows instead while more than two layers are on. A coloring has either a `ramp`:

```ts
ramp: {
	colours: ['#f1eee6', '#9db7c9', '#2f5d7c'], // from the lowest value to the highest
	from: { value: 0, unit: 'percent' },
	to: { value: 100, unit: 'percent' },
	missing: '#d8d4cc' // countries without data
}
```

or `atlas`, the id of a layer of the atlas. Its classes, the patterns for too few and for no data,
its period, its source and its license are then read from its file and shown by
`AtlasLegend.svelte`. `years`, `{ choice, first, last }`, adds a slider over the years.

The values of a ramp are written with `Formats.unit`, so `unit` is a unit that `Intl.NumberFormat`
knows. If a note has placeholders, fill them in `legendParams` in `src/lib/earth/legend.ts`.

Layers paint in the order of `EARTH_LAYERS`, which is also the order of the switches. Paint only the
numbers that belong to the layer. Everything else stays at rest, so that switching a layer off
returns its numbers to rest.

## The Internet Atlas

The colorings of the countries are one set, `atlas` ("Country data"), with eleven measures under three
headings: Internet use, 3G coverage and 4G coverage; download, upload and latency of speed tests over
fixed and mobile connections; and the share of users that can use IPv6, and IPv4 addresses per person.
Internet use has a slider over the years 1990 to 2024, and starts at the latest value of each country.

- Each measure is a file `static/data/divide/atlas/<id>.json` in the format of `AtlasLayer`, with its
  values, the state of each country (`measured`, `few` or `none`), its period, its license and the ids
  of its sources. A missing value stays missing, never 0. The files are written by
  `build_speed_atlas.py`, `build_addresses.py` and `build_atlas_layers.py` in `scripts/part-08/`.
- A coloring writes the state `divide.atlas` and nothing else, so the drawing is that of the speed
  scene of Part 07 (`src/lib/engine/actors/divide-atlas.ts`, pack `divide-atlas`).
- The countries are the regions of `static/data/divide/atlas/regions.json`, numbered in
  `regions-2048.webp` and `regions-4096.webp`. A click on a country picks it out, and a second one
  compares the two.
- The profile of a country reads the layers in `PROFILE_LAYERS` and `profile.json`, and gives each
  value with its year or period. Where there is no value it says why, and never gives a number in its
  place.
- Prices and affordability per country are not in the atlas: ITU's country files of prices have no
  license that lets them be passed on.

## Adding a layer

1. **Give the picture the numbers it needs.** Add a number to `World` and `REST` in
   `src/lib/world/state.ts`, or a part to a layer of `Layers` in `src/lib/world/layers.ts`, and an
   actor that draws it. See [New objects](adding-a-sequence.md#new-objects).

2. **Put its data in a pack.** If the layer needs a file, add a pack to `PACKS` and a loader to `load`
   in `src/lib/engine/stage.ts`. The home loads it only when the layer is switched on, and the picture
   waits for it.

3. **Declare the layer** in `src/lib/earth/layers.ts` and add it to `EARTH_LAYERS`. `cables`,
   `satellites`, `people` and `daylight` there are overlays to follow, and `colouring()` in
   `src/lib/earth/atlas.ts` makes the colorings of the atlas.

4. **Write the texts.** Add the keys to `src/lib/i18n/locales/en/ui.ts`, or for the atlas to
   `src/lib/i18n/locales/en/divide/atlas.ts`: the name of each switch, the name of a set and its word
   for none, and each legend note. Other languages fall back to English until they are translated.

5. **Test it.** `tests/unit/earth-layers.test.ts` already checks for every layer that its text keys
   exist, that its legend has no unfilled placeholder, and that `seen` agrees with `paint`. Add a test
   for anything that the layer computes.

6. **Look at it** at the Earth, with each other layer on and off, at 1440×900 and 390×844.

### Adding a measure to the atlas

1. Write its file into `static/data/divide/atlas/` with a script in `scripts/part-08/`, in the format
   of `AtlasLayer`, with its sources in `data/sources/part08-*.json`.
2. Add its id to `ATLAS_LAYERS` in `src/lib/divide/atlas.ts`.
3. Add a row to `MEASURES` in `src/lib/earth/atlas.ts`: the id, the text key of its name, and the key of
   its heading.
4. Add the name to `src/lib/i18n/locales/en/divide/atlas.ts`. For the profile of a country, add it to
   `METRICS` and `PROFILE_LAYERS` in `src/lib/earth/atlas.ts`.
5. `tests/unit/earth-atlas.test.ts` checks that every layer of the atlas is a file with a value and a
   state for every region, and that it has its text.

## What the interface does with a layer

- An overlay is a switch: a button with `role="switch"` and `aria-checked`, and its name as text.
- A set is a list (`<select>`) with an entry for none and one for each coloring, under the headings
  of their `group`.
- While a layer is on, its legend stands under its switch. On a tall screen the switches stand in
  one block above the bar at the bottom, and the legends stand above the globe.
- The switches step aside while a list or a single cable, satellite or country is open.
- With more than two layers on, a tall screen shows each `brief` instead of each `note`.
- A switch does not move a camera that the visitor has moved. An untouched globe is framed again
  for what is on (`homePose` in `home.ts`): on a tall screen it is smaller while the satellites or a
  coloring are on.
- When a cable, a satellite or the list of satellites closes, the keyboard goes back to the button
  that opened it.

## Day and night

The layer `daylight` lights the Earth from the Sun as it stands at the moment on show. The position of
the Sun comes from `sunDirection` in `src/lib/engine/shaders/space.ts`, the low-precision formula of the
Astronomical Almanac (about 0.01° from 1950 to 2050). `tests/unit/space-sky.test.ts` compares it with
JPL Horizons. No texture of the night is used: the night side is the same map, darker.

Without the satellites, the moment is the visitor's clock, and the picture follows it for six hours.
With the satellites, the moment is the clock of the catalog, which cannot leave the window around
the date of the catalog. The legend says which of the two is shown.
