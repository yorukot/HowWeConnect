# Adding a sequence

This document shows how to add a step or a whole chapter to the guided tour. It follows one
example from the first file to the finished page: a chapter `sky` with a single step `orbit`,
which states how high geostationary satellites are. The example is not part of the site.

## How the tour is built

- The tour is one list of steps, `SEQUENCE` in `src/lib/tour/sequence.ts`.
- A chapter is a run of neighboring steps with the same `chapter` id. `CHAPTERS` is derived
  from `SEQUENCE`, and the bar at the bottom of the page is drawn from it. So is the list of parts in
  the menu of Explore (`TOUR_PARTS` in `src/lib/ui/menu.ts`), with the views of a topic of the same id.
- A step is a set of pure functions of its own local time. `compose(time, frame)` returns the
  camera (`pose`) and the state of the world (`world`) for any moment. It must return the same
  result for the same arguments, because the tour also runs backwards, pauses and jumps.
- A step contains no text. It names cues, and the text of each cue is in the language files.
- Nothing in a step draws. Actors in `src/lib/engine/actors` read the `World` and draw it.

### Fields of a step

The type is `Step` in `src/lib/tour/step.ts`.

| Field            | Meaning                                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| `id`             | Name of the step. Also the value of the `?step=` address and the key of its scene description.                       |
| `chapter`        | The chapter it belongs to, a `ChapterId`.                                                                            |
| `topic`          | The section of the notes panel that the question mark opens, an `id` in `info.ts`.                                   |
| `enter`          | Seconds of the passage from the step before.                                                                         |
| `duration`       | Seconds until the step has come to rest.                                                                             |
| `hold`           | Seconds that autoplay waits after that.                                                                              |
| `packs`          | Asset packs it needs, names from `PACKS` in `stage.ts`. They load on first use, and the next step's packs in advance. |
| `cues`           | Texts, each with the local time from which, and optionally to which, it is shown.                                    |
| `stops`          | Local times at which a picture is finished; the last is `duration`. Next and Previous go from one to the next.       |
| `flows`          | Optional. The step plays on through its stops and into the next step without waiting for Next.                      |
| `subject(time)`  | What the visitor turns around after taking the camera, a `SubjectId`.                                                |
| `readout`        | Optional live figures beside the scene.                                                                              |
| `scene()`        | Optional choreography of the hundred drives, see [below](#scenes-with-the-hundred-drives).                           |
| `marks`          | Optional names of things in the picture, and when they stand there. Their text is `<chapter>.<id>` in `ui.ts`.        |
| `view(time)`     | Optional. The view of free exploration that is open when the tour is left at that moment.                            |
| `compose(t, f)`  | Camera and world at local time `t` in a window of shape `f`, and the layers of `Layers` that the step uses.          |

`id`, `enter`, `duration`, `hold`, `stops` and `flows` are the timing that `TourMachine` in
`src/lib/tour/machine.ts` plays (`StepTiming`). Transitions are never stops. Autoplay is on for every
visitor (`wantsAutoplay`, set in `src/lib/engine/experience.ts`): it plays through the stops and waits
`hold` at the end of each step.

## Worked example

### 1. Name the chapter

Skip this for a step in an existing chapter. In `src/lib/tour/step.ts`, add `'sky'` to the union
`ChapterId`.

From here on `pnpm check` reports the missing title. Add it in `src/lib/i18n/locales/en/ui.ts`:

```ts
'chapter.sky': 'Through the sky',
```

### 2. Write the step

Create `src/lib/tour/sky.ts`:

```ts
/** Example part: where communications satellites stay. */
import { EARTH_RADIUS, ORBITS } from '../physics/facts';
import { smoothstep } from '../world/math';
import { REST } from '../world/state';
import { globePose } from './frame';
import type { Step } from './step';

export const SKY: readonly Step[] = [
	{
		id: 'orbit',
		chapter: 'sky',
		topic: 'orbits',
		enter: 4,
		duration: 6,
		hold: 3,
		packs: [],
		stops: [0.5, 6],
		cues: [
			{ id: 'orbit.question', from: 0.3, to: 2.6 },
			{ id: 'orbit.lead', from: 3 },
			{ id: 'orbit.height', from: 3.4 }
		],
		subject: () => 'earth',
		compose: (time, frame) => {
			// Far enough out for the ring of geostationary satellites to fit.
			const ring = EARTH_RADIUS / (EARTH_RADIUS + ORBITS.geo);
			const fraction = 0.76 + (0.9 * ring - 0.76) * smoothstep(0.5, 4, time);
			return {
				pose: globePose(frame, 24, 108, fraction, frame.portrait ? 0 : 0.14, frame.portrait ? -0.12 : 0),
				world: { ...REST, drivesOpacity: 0, activity: 0.3, satellites: 1 }
			};
		}
	}
];
```

Rules for `compose`:

- Take numbers from `src/lib/physics/facts.ts` or the data files. Do not write a measurement
  into a step.
- Start from `REST` (`src/lib/world/state.ts`) and change only what the scene needs. Passages
  between steps blend every number of `World`, so a value you forget also animates.
- Use the helpers for the camera: `globePose`, `drivePose`, `moonPose` in `frame.ts`; `fitPose` and `fitCorners` in `plates.ts`.
- Compose for all window shapes. `Frame` has `aspect`, `portrait` and `short`. The text column
  takes the left side on wide windows and the top on tall ones.
- Let the last stop be `duration`, and let every cue be visible at one stop or more. A stop is a
  finished picture, never the middle of a movement: Next and Previous go from stop to stop, and Next
  pressed while moving skips the rest of the way to the next stop. Group sentences that belong
  together into one stop instead of one stop per sentence.

### 3. Put it in the sequence

In `src/lib/tour/sequence.ts`, import `SKY` and add `...SKY` to `SEQUENCE` where the chapter belongs.

Keep the steps of one chapter together. A chapter that starts twice appears twice in `CHAPTERS`, and
the page then fails at run time with the Svelte error `each_key_duplicate`. `tests/unit/sequence.test.ts`
catches it.

### 4. Write the texts

In `src/lib/i18n/locales/en/narrative.ts`, add the cues and one description of the scene. The
description is read to people who do not see the picture:

```ts
// cues
'orbit.question': 'How far up do satellites stay?',
'orbit.lead': 'Geostationary satellites keep their place above the equator at',
'orbit.height': '[[{height}]]',

// scenes
orbit: 'The Earth shrinks until a wide ring of satellites around its equator fits in the picture.',
```

`[[…]]` marks the part set in large type. `{height}` is a placeholder. For text that depends on a
number, see [plural rules](adding-a-language.md#plurals).

Never write a number from the data into a sentence. Use a placeholder and fill it in step 6.

### 5. Place the texts

In `src/lib/ui/Captions.svelte`, give each cue a row of the text column, and a size if it is a
figure:

```ts
'orbit.question': { row: 1 },
'orbit.lead': { row: 1 },
'orbit.height': { row: 2, figure: 'large' }
```

Cues may share a row if they are never visible at the same time.

### 6. Fill the placeholders

In `src/lib/ui/values.ts`, add a case to `cueParams`, and import `ORBITS`:

```ts
case 'orbit.height':
	return { params: { height: f.unit(ORBITS.geo / 1000, 'kilometer') } };
```

Placeholders of the notes panel are filled by `infoParams` in the same file:

```ts
geo: km(ORBITS.geo),
```

Always format through `t.format`, so that other languages get their own number format.

### 7. Explain it in the notes panel

The `topic` of the step must be an `id` in `src/lib/i18n/locales/en/info.ts`, either of a section
or of a heading within one:

```ts
{ h: 'The height of the satellites', id: 'orbits' },
{
	p: 'Geostationary satellites orbit at {geo}. [ESA](source:esa-types-of-orbits).'
},
```

`[label](source:<id>)` links to a source record. The same id must also stand in one of the
`sources: [...]` lists of the section `sources`.

### 8. Update the tests that name the order

Some tests state steps and their order on purpose, so that the order never changes by accident.
`pnpm test` names the ones in `tests/unit`. Steps are also counted or listed in `tests/e2e` and in
`scripts/validation/measure.mjs`. To find these places, search for the id of the step before yours.

### 9. Look at it

```sh
pnpm dev
```

Open `http://localhost:5317/?step=orbit&inspect`. `?step=` opens the tour at that step. `?inspect`
exposes the running page as `window.hwc`. Look at a wide window, a tablet, a phone in both
directions, and with reduced motion. Then run the checks:

```sh
pnpm check && pnpm test && pnpm build && pnpm test:e2e
```

## What the checks catch

| Mistake                                                     | Found by                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| No title for a chapter                                      | `pnpm check`, in `TourBar.svelte`                                   |
| A cue without a row                                         | `pnpm check`, in `Captions.svelte`                                  |
| A cue without text, or a `topic` that does not exist        | `tests/unit/tour.test.ts`                                           |
| A cue that starts after the end, or is in no still          | `tests/unit/tour.test.ts`                                           |
| A placeholder that nobody fills                             | `tests/unit/i18n.test.ts`                                           |
| A citation without a record                                 | `tests/unit/i18n.test.ts`, `pnpm data:validate`                     |
| A camera that jumps, turns too fast or goes below ground    | `tests/unit/tour.test.ts`, in four window shapes                    |
| A step id or a cue id used twice, a mark without a name     | `tests/unit/sequence.test.ts`                                       |
| A chapter that starts twice in `SEQUENCE`                   | `tests/unit/sequence.test.ts`                                       |
| Text that leaves the page, or a control below 44 px         | `tests/e2e/layout.spec.ts`                                          |
| **A missing scene description**                             | Nothing. Check `scenes` in `narrative.ts` yourself.                 |

## Facts and sources

The example uses a number that already exists. For a new one:

1. Add the source to the matching file in `data/sources/`, with at least `id`, `title`,
   `publisher`, `url`, `published`, `retrieved`, `license`, `redistributable` and `verifiedBy`.
   Record the license as the publisher states it.
2. A new file there must be added to `SECTIONS` in `scripts/data/build_facts.py`. Files named
   `part08-*.json` are taken in without that. `scripts/validation/validate.py` reads every file in
   the folder.
3. Add the measurement to `MEASUREMENTS` in `scripts/data/build_facts.py`:
   `"orbit.geo": ("35786000", "m", "esa-types-of-orbits", "")`.
   Values that follow from others belong in `compute()`, with their formula in
   `data/calculations/derivations.json`.
4. Add the id of the source to `scripts/data/cited.json`, and to a `sources: [...]` list in
   `info.ts`. The build stops if a measurement has a source that is not in `cited.json`, and the
   validation fails if a source on the site is not in the panel.
5. Run `pnpm data:build`, then `pnpm data:validate`.
6. Expose the value in `src/lib/physics/facts.ts`.

A chapter with tables of its own follows `users`: raw records in `data/raw/machines/`, the script
`scripts/data/build_users.py` that writes `src/lib/data/users.json`, the formulas in
`derivations.json`, and the part `users` of `validate.py`, which calculates everything again. A new
script must be added to `data:build` in `package.json`. The decisions behind the numbers are in
`research/part-03/README.md`.
Never edit files in `src/lib/data/` by hand.

## Scenes with the hundred drives

Scenes of this kind show shares as groups of drives on a plate. Two chapters use them. They are the
model for further ones:

| Part of the work                            | Chapter `online`        | Chapter `users`                     |
| ------------------------------------------- | ----------------------- | ----------------------------------- |
| Steps and their sentences                   | `tour/online.ts`        | `tour/users.ts`                     |
| Where each drive is at any moment           | `stats/show.ts`         | `stats/users.ts`                    |
| What stands beside the drives               |                         | `stats/crowd.ts`, `stats/blocks.ts` |
| Cameras                                     | `tour/plates.ts`        | `tour/users-poses.ts`               |
| Shares                                      | `data/traffic-mix.json` | `data/users.json`                   |
| Script that writes the shares               | `build_mix.py`          | `build_users.py`                    |

The folders are in `src/lib`, the scripts in `scripts/data`. Both chapters share these modules:

- `stats/apportion.ts` turns shares into whole drives (largest remainders).
- `stats/plate.ts` arranges groups on a plate and gives their names (`Plate`, `spotlight`, `LabelCue`).
- `stats/choreography.ts` turns changes between two arrangements into an `Act` (`travel`, `dyeing`,
  `makeAct`, `play`, `finish`).

### Adding a scene

1. Add the name of the scene to `SceneId` in `show.ts` or `UsersSceneId` in `users.ts`, and its builder
   to the record in `#scene`. Each act starts where the one before it ends. Tables that count
   different things must close to one plain plate in between.
2. Add its camera to `keys()` in `plates.ts` or `users-poses.ts`.
3. Add the step with the helper `step({ ... })` at the top of `tour/online.ts` or `tour/users.ts`. It
   fills in the chapter, the packs, the camera and the world.
4. Add a case to `lookOf()` in `src/lib/engine/director.ts`. It says which table free exploration
   shows when the visitor leaves the tour there.

The `duration` of a step must not be shorter than its act. `tests/unit/online.test.ts` and
`tests/unit/users-steps.test.ts` compare them.

### Adding a table to free exploration

Free exploration offers the tables of both chapters in one panel.

- `src/lib/tour/looks.ts` joins them. `Look` is the choice of a table. Here it is decided how the table
  is arranged (`tableOf`), from where the drives part (`origin`), what surrounds it (`worldOf`), and
  whether its groups can be picked out (`canPick`).
- `src/lib/ui/tables.ts` says what the panel shows: the buttons, the columns, the rows and the notes
  for each row. `Tables.svelte` only lays this out.
- The texts are in `ui.ts`: `table.*` for the panel, `mix.*` and `users.*` for the names of groups. Names
  of products and companies come from the data file.

## Parts 08 and 09 and the ending

The last three chapters are `divide` (Part 08, "The digital divide"), `networks` (Part 09, "The shape
of the Internet") and `ending` ("The Internet is us"). `src/lib/tour/divide.ts` joins their scenes
into `DIVIDE`, `NETWORKS` and `FINALE`:

| Chapter    | Scenes, in order                     |
| ---------- | ------------------------------------ |
| `divide`   | `who`, `speed`, `cost`, `lastmile`   |
| `networks` | `shape`, `addresses`                 |
| `ending`   | `ending`                             |

Each scene is written in files of its own, named after it, so that scenes can be changed side by side:

| Part of the work                                    | Where                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------- |
| Steps                                               | `src/lib/tour/divide-<scene>.ts`                                       |
| English text: `ui`, `cues`, `scenes` and `info`     | `src/lib/i18n/locales/en/divide/<scene>.ts`, joined in `index.ts` there |
| Rows of its cues in the text column                 | `src/lib/ui/layouts/divide-<scene>.ts`, joined in `index.ts` there     |
| Unit tests                                          | `tests/unit/divide-<scene>.test.ts`                                    |

What the scenes draw is split by drawing, not by scene. The layer `divide` of `Layers`
(`src/lib/world/layers.ts`) has one part for each drawing: `humanity`, `atlas`, `downloads`, `money`,
`graph`, `addresses` and `ending`. Each part keeps its state in `src/lib/divide/<part>.ts`, joined in
`src/lib/divide/state.ts`. Each is drawn by `src/lib/engine/actors/divide-<part>.ts`, which
`actors/divide.ts` loads the first time a step needs the pack `divide-<part>`. Nothing of them loads
for the first view. The numbers that the texts say, each with the ids of its sources, are in
`src/lib/data/divide-*.json`. Where those come from is in the
[README](../README.md#the-data-of-parts-08-and-09).

**How the scenes join.** `hub` in `src/lib/tour/divide-common.ts` is the picture between scenes: the
Earth where Part 07 leaves it, without cables, and on it the people of the present as points, those
online told apart from those offline. Each scene starts from it and comes back to it at its end, unless
the scenes on both sides of a boundary agree on another picture there. Because every step starts from
`hub` or passes it, `divide.ts` adds the pack `divide-humanity` to every step (`withPeople`).
`tests/unit/divide-chain.test.ts` checks that the three chapters come in this order, and that each step
begins exactly where the one before it ends, from the last picture of Part 07 on, in four window shapes.
A new scene must do the same.

**Sources.** `build_facts.py` puts every source that `src/lib/i18n/locales/en/divide/*.ts` or
`src/lib/data/divide-*.json` names into `src/lib/data/sources.json` by itself. `scripts/data/cited.json`
is not needed for them. Their records are in `data/sources/part08-*.json`, and `validate.py part08`
checks them.

## New objects

- **A new subject**: add it to `SubjectId`, to `visit` in `director.ts`, and to `bySubject` in
  `src/lib/ui/Scene.svelte`.
- **A new number in the world**: add it to `World` and `REST`. `blendWorld` handles it without
  further changes.
- **A new actor**: add a file to `src/lib/engine/actors` and create it in `stage.ts`. It must draw
  nothing when its part of the world is hidden, and free its geometry, materials and textures when
  it is disposed of.
- **A new pack**: add its name to `PACKS` in `src/lib/engine/stage.ts`, a loader to `load` there, and
  the name to the `packs` of every step that needs it. The pack `users` is an example: it loads the
  figures and creates two actors, `crowd.ts` and `blocklets.ts`.
- **A new model or texture**: see [assets.md](assets.md#adding-an-asset).
- **A new layer of the Earth home** (something the visitor switches on and off at the Earth in free
  exploration): see [earth-layers.md](earth-layers.md#adding-a-layer).

Keep new scenes within the budgets in `src/lib/engine/quality.ts`.
