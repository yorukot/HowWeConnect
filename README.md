# How We Connect

[Explore How We Connect](https://yorukot.github.io/HowWeConnect/)

How We Connect is an interactive 3D story about the Internet: how much data crosses it, what that data
is, and how it gets from one place to another. A guided tour leads through the scenes, everything can
also be explored freely, and one notes panel gives the source and the calculation behind every number.

| Part                  | What it shows                                                                  |
| --------------------- | ------------------------------------------------------------------------------ |
| One second            | One zettabyte as a stack of hard drives, and the traffic of one second         |
| What we do online     | The same traffic as a hundred drives, sorted by content, app and company        |
| Who is using it?      | People, connections, requests and crawlers                                      |
| How data travels      | From a phone at home over the street, the provider and exchange points to the coast |
| Beneath the ocean     | Down to a submarine cable, into one of its fibers, and all 593 systems on the map |
| Beyond the reach of cables | Aircraft, ship, mountain cabin and polar station, linked by satellite      |
| Internet from space   | 16,963 satellites at their calculated places, coverage, lasers, and a race between glass and space |

The site is a set of static files. SvelteKit and three.js draw it in the browser, and Python scripts
prepare the data and the models beforehand.

## Requirements and installation

- Node.js 22.17 or later, and pnpm 11.9. Older versions of Node.js are refused.
- Python 3 for checking and rebuilding the data. It needs no packages.
- Python 3.11 in `.venv`, only for rebuilding maps and models. Blender's `bpy` 4.5 accepts no other
  version. Install `scripts/assets/requirements.txt`.
- Chrome or Chromium for the end-to-end tests.

```sh
pnpm install
```

## Development

```sh
pnpm dev
```

Opens on <http://localhost:5317>. The port is fixed: the command fails if it is in use.

Useful addresses:

| Address           | Effect                                                            |
| ----------------- | ----------------------------------------------------------------- |
| `/?step=<id>`     | Opens the tour at a step, such as `stack`, `descent` or `paths`   |
| `/?cable=<id>`    | Shows one submarine cable, by its `id` in `network.json`          |
| `/?inspect`       | Exposes the running page as `window.hwc`, which the tests use     |
| `/#<id>`          | Opens the notes panel at a section, such as `#sources`            |

Where things are:

| Folder                        | Content                                                             |
| ----------------------------- | ------------------------------------------------------------------- |
| `src/lib/tour`                | Steps of the tour: timing, camera and state of the world            |
| `src/lib/stats`               | Arrangements of the hundred drives, and of what stands beside them  |
| `src/lib/travel`, `ocean`, `remote`, `space` | The physics, geometry and state of Parts 04 to 07   |
| `src/lib/engine`              | Rendering, loading, frame scheduling, quality, camera control       |
| `src/lib/ui`, `src/lib/i18n`  | Interface and texts                                                 |
| `src/lib/data`                | Data for the site. Written by scripts, do not edit                  |
| `data`, `scripts`             | Raw records, sources, and the scripts that process and check them   |
| `research`                    | Notes behind the numbers, and measurements                          |

## Build

```sh
pnpm build
pnpm preview
```

`pnpm build` writes the site to `build/`. `pnpm preview` serves the last build on
<http://localhost:5318>.

## Static deployment

The [GitHub Pages workflow](.github/workflows/pages.yml) builds the site and publishes `build/` on
every push to `main`. To redeploy the same version, run the workflow manually on `main` from the
Actions tab.

Copy the content of `build/` to any static host. There is no server code, and the page makes no
request to any other host at run time.

- **Sub-path**: works without configuration, because the build uses relative addresses. The address of
  the page must end in `/`.
- **Caching**: names in `_app/immutable/` contain a hash, so these files may be cached for good. The
  files in `assets/` keep their names when they change, so give them a short lifetime or revalidate.
- Opening `index.html` from the disk does not work. Use a server.

## Tests and checks

| Command              | What it checks                                                               |
| -------------------- | ---------------------------------------------------------------------------- |
| `pnpm check`         | Types, in TypeScript and Svelte                                              |
| `pnpm lint`          | Formatting (Prettier) and code rules (ESLint). `pnpm format` repairs the first |
| `pnpm test`          | Unit tests: timing, camera, arithmetic, texts, scheduling                    |
| `pnpm data:validate` | Sources, sums, models and file sizes                                         |
| `pnpm test:e2e`      | The built site in a browser. Run `pnpm build` first                          |
| `pnpm verify`        | All of these, one after the other                                            |

The end-to-end tests render WebGL in software. They check behaviour, not speed. They run three browsers
at once; use `pnpm test:e2e --workers=1` when memory is short. Set `CHROME` to use an installed browser:

```sh
CHROME=/usr/bin/google-chrome pnpm test:e2e
```

## Regenerating assets

The finished models and maps are in `static/assets`, so this is only needed to change them. The order
of the scripts, what they need, and the origin and licence of each asset are in
[docs/assets.md](docs/assets.md#making-the-assets-again).

## Refreshing and validating data

1. Change the records in `data/raw/` or the measurements in `scripts/data/build_facts.py`.
2. Record the source in `data/sources/`, with the date of retrieval and the licence.
3. Set `updated` in `build_facts.py`.
4. Rebuild and check:

```sh
pnpm data:build
pnpm data:validate
```

`data:build` writes `src/lib/data/` from the records. `data:validate` calculates the results again,
separately. It can also check single parts: `python3 scripts/validation/validate.py sources facts mix users`.

The submarine cables are a step of their own, because it takes minutes and needs the maps in
`data/raw/cache`:

```sh
.venv/bin/python scripts/data/check_landings.py data/raw/cables/<region>.json
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 .venv/bin/python scripts/data/build_cables.py
python3 scripts/validation/validate.py network
```

See [research/cables/README.md](research/cables/README.md).

The satellites come from the catalog of one day, and the page always says which one.
`scripts/part-07/fetch_catalog.py --refresh` fetches a newer one. CelesTrak updates every two hours, and the
script refuses to ask more often. The steps after it are in
[research/part-07/satellite-catalog.md](research/part-07/satellite-catalog.md).

## Adding a sequence

A chapter is a list of steps, and a step is a set of functions of time. See
[docs/adding-a-sequence.md](docs/adding-a-sequence.md) for a worked example.

## Adding a language

English is the only language so far, and there is no language selector. See
[docs/adding-a-language.md](docs/adding-a-language.md).

## How performance is kept under control

- **Render on demand.** There is one animation loop, in `src/lib/engine/scheduler.ts`. It stops when
  nothing moves and while the tab is hidden.
- **Frame lanes.** Each kind of motion has its own limit. Interaction, passages and scenes run at up to
  60 frames per second, slow background motion at 24 or 15. Phones use 30, 20 and 12.
- **Quality levels.** `src/lib/engine/quality.ts` sets the limits for resolution, texture size,
  triangles, draw calls and shadows for `low`, `medium` and `high`. The page starts with a guess,
  steps down when frames stay slow, and climbs back carefully. Visitors can fix a level in the notes
  panel.
- **Lazy packs.** Models and maps load in groups when a step first needs them, and those of the next
  step ahead of time. The first group also loads in the background once the globe is ready, unless
  Save-Data is on. Coast tiles and cable details load when they are first shown.

`node scripts/validation/measure.mjs` measures a build and writes
`research/verification/performance.json`. The recorded values come from a machine that renders WebGL in
software. Transfer sizes, triangles and draw calls in it are valid in general. Frame times say nothing
about real graphics hardware.

It plays every step at each quality level, and ends with an error when a picture costs more than its
level allows. `node scripts/validation/measure_load.mjs --write` adds up what a visitor downloads before
the first view (limit: 3 MB) and writes `research/verification/load.json`.

## Known limitations

- Speed on real graphics hardware has not been measured.
- Without WebGL 2 or without scripts, the page shows the story as text in place of the 3D view.
- Only English is available. Languages written from right to left have not been tested.
- The few satellites around the globe in the first part are a sample and move faster than in reality. In
  "Internet from space" all satellites of the catalog are shown, as of the day that the page names.
- Not every submarine cable is shown, and most of their routes are computed and approximate. The shares
  are in [research/cables/README.md](research/cables/README.md).
- The land polygons for the coast tiles must be downloaded by hand.
- There is no licence file yet. The open questions on licences are in
  [docs/assets.md](docs/assets.md#open-questions).

The limits of the data itself are in the notes panel, under "Scientific limitations".

