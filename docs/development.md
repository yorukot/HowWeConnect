# Developing How We Connect

[Explore the story](../README.md) · [Run the tests](#tests-and-checks) · [Build the site](#build) · [Update the data](#refreshing-and-validating-data) · [Add a scene](#adding-a-sequence)

SvelteKit builds the static site and three.js draws the scenes in the browser. The repository
includes the prepared data, maps, fonts and models. You only need Node.js and pnpm to run the site
locally. Run all commands from the repository root.

## Requirements and installation

- Node.js 22.17 or later and pnpm 11.9.
- Python 3 for checking and rebuilding the core data. The Python scripts for those tasks use the standard library.
- Python 3.11 in `.venv`, only for rebuilding maps, models, fonts, the submarine cables, the satellites
  and the data of Parts 07 and 08. Blender's `bpy` 4.5 accepts no other version. Install
  `scripts/assets/requirements.txt`.
- Chrome or Chromium for the end-to-end tests.

```sh
pnpm install
```

## Development

```sh
pnpm dev
```

Open <http://localhost:5317>. The command fails if port 5317 is in use.

### Useful addresses

| Address           | Effect                                                            |
| ----------------- | ----------------------------------------------------------------- |
| `/?step=<id>`     | Opens the tour at a step, such as `stack`, `descent` or `paths`   |
| `/?cable=<id>`    | Shows one submarine cable, by its `id` in `network.json`          |
| `/?inspect`       | Exposes the running page as `window.hwc`, which the tests use     |
| `/#<id>`          | Opens the notes panel at a section, such as `#sources`            |

### Repository layout

| Folder                        | Content                                                             |
| ----------------------------- | ------------------------------------------------------------------- |
| `src/lib/tour`                | Tour steps, timing, camera and world state                          |
| `src/lib/stats`               | Arrangements of the hundred drives, and of what stands beside them  |
| `src/lib/travel`, `ocean`, `remote`, `space` | The physics, geometry and state of Parts 03 to 06   |
| `src/lib/divide`              | The state of the pictures of Parts 07 and 08 and of the ending (the layer `divide`) |
| `src/lib/earth`               | Globe layers and the Internet Atlas for free exploration             |
| `src/lib/engine`              | Rendering, loading, frame scheduling, quality, camera control       |
| `src/lib/ui`, `src/lib/i18n`  | Interface and texts                                                 |
| `src/lib/data`                | Data for the site. Written by scripts, do not edit                  |
| `static/assets`, `static/data` | Models, maps, and data files that load when a picture needs them. Written by scripts |
| `data`, `scripts`             | Raw records, sources, and the scripts that process and check them   |
| `research`                    | Notes behind the numbers, and measurements                          |

## Tests and checks

| Command              | What it checks                                                               |
| -------------------- | ---------------------------------------------------------------------------- |
| `pnpm check`         | Types, in TypeScript and Svelte                                              |
| `pnpm lint`          | Formatting (Prettier) and code rules (ESLint). `pnpm format` repairs the first |
| `pnpm test`          | Unit tests for timing, camera, arithmetic, text and scheduling               |
| `pnpm data:validate` | Sources, sums, models and file sizes                                         |
| `pnpm test:e2e`      | The built site in a browser. Run `pnpm build` first                          |
| `pnpm verify`        | All of these, one after the other                                            |

The end-to-end tests render WebGL in software. They check behavior and run three browsers at once.
Use `pnpm test:e2e --workers=1` when memory is short. Set `CHROME` to the path of an installed browser.

```sh
CHROME=/usr/bin/google-chrome pnpm test:e2e
```

## Build

```sh
pnpm build
pnpm preview
```

`pnpm build` writes the site to `build/`. `pnpm preview` serves the last build on
<http://localhost:5318>. Each language also has a static reading guide at `guide/` under its
tour URL. The guides include all nine chapters, calculations and sources without loading the 3D engine.

### Search and link previews

The canonical URLs, language alternates, Open Graph cards, JSON-LD, `sitemap.xml` and `robots.txt`
use `https://howweconnect.yorukot.me/` by default. Make sure the host has a valid certificate before
publishing. Set `VITE_SITE_URL` to the full HTTPS base including any path for another deployment.
The host must serve `/robots.txt` at its root. See the [SEO audit and release checks](seo.md).

After changing a title, logo, opening globe, font or language, regenerate the share cards with
Chromium and rebuild to include the new files.

```sh
pnpm build
node scripts/assets/render_share.mjs
pnpm build
pnpm test:e2e tests/e2e/seo.spec.ts
```

## Static deployment

The [GitHub Pages workflow](../.github/workflows/pages.yml) builds the site and publishes `build/` on
every push to `main`. To redeploy the same version, run the workflow manually on `main` from the
Actions tab.

Copy the content of `build/` to any static host. All site assets, including fonts, are served
locally. The page also loads Umami from `umami.yorukot.me` for analytics. For a separate deployment,
update the website ID and script URL in `src/app.html` or remove the script.

- **Sub-path.** Local links and assets use relative addresses. The address of the page must end in
  `/`. For example, run `VITE_SITE_URL=https://example.org/story/ pnpm build` for a site under `/story/`.
- **Caching.** Names in `_app/immutable/` contain a hash, so these files may be cached for good. The
  files in `assets/` keep their names when they change, so give them a short lifetime or revalidate.
- Opening `index.html` from the disk does not work. Use a server.

## Licenses and terms of the data

The original software, including the application, build scripts and tests, is available under the
[MIT License](../LICENSE). Keep the copyright and permission notice with copies or substantial portions
of that software. The site includes it in [licenses.txt](../static/licenses.txt) with the dependency notices.

The MIT grant excludes datasets (including data embedded in code), story text and translations, models,
artwork, logos, fonts and third-party material. See [data licenses](../DATA-LICENSES.md) and
[asset licenses](../ASSETS-LICENSES.md) before reusing those materials or publishing a copy of the site.

- **Non-commercial.** ITU's Facts and Figures are under CC BY-NC-SA 3.0 IGO, Ookla's open data under
  CC BY-NC-SA 4.0, and the data files of Cloudflare Radar under CC BY-NC 4.0. None of them allows
  commercial use. The speed layers derived from Ookla's data, `static/data/divide/atlas/speed-*.json`,
  carry its license and its attribution text.
- **CAIDA.** The graph of networks in "The shape of the Internet" is derived from CAIDA's AS
  Relationships and AS Organizations datasets, under CAIDA's Acceptable Use Agreement. The agreement
  requires citation and [reporting each publication](https://www.caida.org/catalog/datasets/publications/report-publication/),
  including web pages. The site cites the datasets. The repository also contains derived files.
  See [the open questions](assets.md#open-questions) before redistributing them.
- **Credits.** The page names its sources and their licenses in the section `credits` of
  `src/lib/i18n/locales/en/info.ts` and in the notes of each scene. The origin and license of every
  shipped file, and the open questions, are in [assets.md](assets.md).

## The tour and free exploration

| Part                  | What it shows                                                                  |
| --------------------- | ------------------------------------------------------------------------------ |
| How much is a zettabyte? | One zettabyte as a stack of hard drives, and the traffic of one second      |
| Who is using it?      | People, connections, requests and crawlers                                      |
| How data travels      | From a home in Taipei through street ducts, a provider and an exchange to the coast |
| Beneath the ocean     | Down to a submarine cable, into one of its fibers, and all 593 systems on the map |
| Beyond the reach of cables | Aircraft, ship, mountain cabin and polar station, linked by satellite      |
| Internet from space   | 16,962 satellites at their calculated places, coverage, lasers, and a race between glass and space |
| The digital divide    | Who is online and who is not, from 1990 to today, how fast their connections are, what data costs, and why people are still offline |
| The shape of the Internet | How networks connect to one another, starting with Google's, and how IPv4 and IPv6 addresses work |
| The Internet is us    | Back to the home of "How data travels", the traffic of the world during the visit, and the whole Earth |

The titles are those of `chapter.*` in `src/lib/i18n/locales/en/ui.ts`. The site is in English,
Traditional Chinese, Spanish and Japanese.

- **Stops.** Next and Previous move between the `stops` of each step
  (`StepTiming` in `src/lib/tour/machine.ts`). Pressing Next during a transition skips to its end.
  The right and left arrow keys and the space bar also work.
- **Autoplay** is on by default because `src/lib/engine/experience.ts` sets
  `TourMachine.wantsAutoplay`. The tour then plays on by itself and stops at its end. The switch in the
  tour bar turns it off. The choice is kept while the visitor explores freely and when the tour is taken
  up again.
- **Reduced motion** shows only the finished pictures, each for as long as its sentences take to read.
- **Free exploration** has its home at the Earth. The site opens there, and leaving the tour at a picture
  of the Earth that belongs to no topic leads there too. Leaving it at any other picture keeps that
  picture. At the Earth the visitor switches layers on and off and colors the countries by the data of
  the Internet Atlas, see [earth-layers.md](earth-layers.md).
- **Languages.** The language button lists the languages of `LOCALES` in `src/lib/i18n/registry.ts`.
  Another language is put in place on the same page, and the choice is remembered, see
  [adding-a-language.md](adding-a-language.md).

## Regenerating assets

The finished models and maps are in `static/assets`, so this is only needed to change them. The order
of the scripts, what they need, and the origin and license of each asset are in
[assets.md](assets.md#making-the-assets-again).

## Refreshing and validating data

1. Change the records in `data/raw/` or the measurements in `scripts/data/build_facts.py`.
2. Record the source in `data/sources/`, with the date of retrieval and the license.
3. Set `updated` in `build_facts.py`.
4. Run both commands to rebuild and check the data.

```sh
pnpm data:build
pnpm data:validate
```

`data:build` writes `src/lib/data/` from the records. `data:validate` calculates the results again,
separately. It can also check individual parts with `python3 scripts/validation/validate.py sources facts mix users`.
The parts are `sources`, `facts`, `mix`, `users`, `travel`, `ocean`, `remote`, `network`, `people`,
`delhi` and `part08`. The `mix` checks cover the archived calculations in
`data/processed/traffic-mix.json`, which are excluded from the site.

### How a source reaches the notes panel

1. Each record in `data/sources/*.json` has at least `id`, `title`, `publisher`, `url`, `published`,
   `retrieved`, `license`, `redistributable` and `verifiedBy`.
2. `scripts/data/build_facts.py` reads the files named in `SECTIONS`, and every `part08-*.json`. It writes
   all records to `data/sources/manifest.json`. It also writes the cited records to
   `src/lib/data/sources.json`. These include the IDs listed in `scripts/data/cited.json` and those in
   the English texts of Parts 07 and 08 (`src/lib/i18n/locales/en/divide/`) or `src/lib/data/divide-*.json`.
3. `validate.py sources` checks that every source that the notes cite or list has a record, and that
   every record on the page is listed in the notes. `validate.py part08` checks the records of Parts 07
   and 08, and that every source that their processed data name has one.

### Submarine cables

Rebuilding the cable routes takes several minutes and requires the maps in `data/raw/cache`.
Replace `<region>` with a region name before running the first command.

```sh
.venv/bin/python scripts/data/check_landings.py data/raw/cables/<region>.json
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 .venv/bin/python scripts/data/build_cables.py
python3 scripts/validation/validate.py network
```

See [research/cables/README.md](../research/cables/README.md).

### Satellites

The satellites come from the catalog of one day, and the page always says which one.
`scripts/part-07/fetch_catalog.py --refresh` fetches a newer one. CelesTrak updates every two hours, and the
script refuses to ask more often. The steps after it are in
[research/part-07/satellite-catalog.md](../research/part-07/satellite-catalog.md).

### The data of Parts 07 and 08

These are not part of `data:build`. Their scripts are in `scripts/part-08/`, and the header of each
script names what it reads and writes and how to run it, with `.venv/bin/python -I`.

- The `fetch_*` and `prepare_*` scripts download the sources into `.work/part-08/`, which is not in the
  repository, and make the tables in `data/processed/part-08/` from them. Copies that may be kept are in
  `data/raw/part-08/`. The records of the sources are in `data/sources/part08-*.json`, the notes in
  `research/part-08/`.
- `build_*` scripts read those tables, and for the points of people and the graph of networks files
  in `.work/part-08/`. They write what the page loads when a picture needs it to `static/data/divide/`,
  and the numbers that the texts say, each with the ids of its sources, to `src/lib/data/divide-*.json`.
- `build_atlas_layers.py` needs `static/data/divide/atlas/regions.json`, which `build_speed_atlas.py`
  writes.
- `check_addresses.py` checks the address tables a second time.

## Adding a sequence

A chapter is a list of steps, and a step is a set of functions of time. See
[adding-a-sequence.md](adding-a-sequence.md) for a worked example.

Parts 07 and 08 and the ending are made of scenes, each in files of its own, that meet at one picture of
the Earth, `hub`. See [Parts 07 and 08 and the ending](adding-a-sequence.md#parts-07-and-08-and-the-ending).

## Adding a language

The site is in English, Traditional Chinese, Spanish and Japanese. Each language has its own address,
English at the root. See [adding-a-language.md](adding-a-language.md).

## How performance is kept under control

- **Render on demand.** There is one animation loop, in `src/lib/engine/scheduler.ts`. It stops when
  nothing moves and while the tab is hidden.
- **Frame lanes.** Each kind of motion has its own limit. Interaction, passages and scenes run at up to
  60 frames per second, slow background motion at 24 or 15. Phones use 30, 20 and 12.
- **Quality levels.** `src/lib/engine/quality.ts` sets the limits for resolution, texture size,
  triangles, draw calls and shadows for `low`, `medium` and `high`. The page starts with a guess,
  steps down when frames stay slow, and climbs back carefully. Visitors can fix a level in the notes
  panel.
- **Loading assets.** Each step loads its models and maps in groups and preloads the assets for the
  next step while it plays. Coast tiles and cable details load when they are first shown.

`node scripts/validation/measure.mjs` measures a build and writes
`research/verification/performance.json`. The recorded values come from a machine that renders WebGL in
software. Transfer sizes, triangles and draw calls in it are valid in general. Frame times say nothing
about real graphics hardware.

It plays every step at each quality level, and ends with an error when a picture costs more than its
level allows. `node scripts/validation/measure_load.mjs --write` adds up what a visitor downloads before
the first view (up to 3 MB) and writes `research/verification/load.json`.

## Known limitations

- Speed on real graphics hardware has not been measured.
- Without WebGL 2 or without scripts, the page shows the story as text in place of the 3D view.
- Text that a language has not translated yet is shown in English. No language written from right to
  left is published, and some styles still assume left to right, see
  [adding-a-language.md](adding-a-language.md#layout).
- The few satellites around the globe in the first part are a sample and move faster than in reality. In
  "Internet from space" 16,962 of the 16,963 active satellites of the catalog are shown, as of the day
  that the page names.
- Not every submarine cable is shown, and most of their routes are computed and approximate. The shares
  are in [research/cables/README.md](../research/cables/README.md).
- The land polygons for the coast tiles must be downloaded by hand.
- Some data and asset permissions still need confirmation. See [open questions](assets.md#open-questions).

The limits of the data itself are in the notes panel, under "Scientific limitations".
