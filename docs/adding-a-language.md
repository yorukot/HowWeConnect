# Adding a language

Four languages ship: English (`en`), Traditional Chinese (`zh-Hant`), Spanish (`es`) and Japanese
(`ja`). Every text has a key, every number is formatted for the locale, and each locale becomes a page
of its own in the build. A language button beside the name of the site switches between them.

## How it works

| File in `src/lib/i18n`    | Content                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `registry.ts`             | `LOCALES`, the published languages, `DEFAULT_LOCALE` and `findLocale`.                 |
| `types.ts`                | `Catalog`: what a language provides. The keys are taken from the English files.        |
| `translator.ts`           | Looks up a text, chooses the plural form and fills placeholders.                       |
| `formats.ts`              | Numbers, units, percentages, lists, months and dates, all through `Intl`.              |
| `locales/en/ui.ts`        | Buttons, labels, tables, names of chapters and of groups.                              |
| `locales/en/narrative.ts` | `cues`: the sentences of the tour. `scenes`: descriptions of the pictures.             |
| `locales/en/info.ts`      | The notes panel: sections, sources, methods and credits.                               |
| `locales/en/divide/`      | Parts 07 and 08 and the ending: one file for each scene, with its `ui`, `cues`, `scenes` and `info`, and `atlas.ts` for the Internet Atlas. `index.ts` joins them, and the three files above take them in. |

The route is `src/routes/[[locale=locale]]`. English is at the root of the site. Every other language
has its code as the address, with a slash at the end: `/zh-Hant/`, `/es/`, `/ja/`. `+page.ts` lists
the pages in `entries` and sets `trailingSlash = 'always'`, so the build writes
`build/<code>/index.html`, which every static host serves, also under a sub-path.
`src/hooks.server.ts` writes `lang` and `dir` into the page.

Only the language of the page is loaded in the browser. English is always loaded too, because it
stands behind every missing text. Another language is loaded when the visitor chooses it.

### The language button

`src/lib/ui/Language.svelte` lists `LOCALES` by `name`, with `lang` and `hreflang` on each link. A link
keeps the search and hash parts of the address, so that a link to a step or a note stays there. A click
puts the other language in place on the same page: the tour, the view and the camera stay where they
are. The tour saves the choice in `localStorage` through `src/lib/ui/prefs.svelte.ts`. The guide and
fallback article use ordinary links in `LocaleLinks.svelte`, whose clicks are saved by `src/app.html`.

Direct visits to `/` and `/guide/` start in English regardless of the browser language. Once a visitor
chooses a language, both addresses open in that language using the alternate links in `PageHead.svelte`.
Links within the site and addresses such as `/ja/` keep their own language. Opening a shared link leaves
the saved choice unchanged.

### Fonts

Newsreader and Instrument Sans cover the Latin text. A locale with `fonts: true` in the
registry loads `static/fonts/<code>/fonts.css`, with subsets of Chiron or Noto made by
`scripts/assets/subset_fonts.py`. That file sets `--serif`, `--sans`, `--display-weight` and
`--text-weight` for the language. The names of the languages in the menu use two small subsets in `src/lib/ui/fonts/`, so
that every page can show them. Run the script again after a change to the texts of such a language,
see [assets.md](assets.md#fonts).

## Steps

The example adds German, `de`.

### 1. Create the catalog

Make `src/lib/i18n/locales/de/` with three or four files:

```ts
// index.ts
import type { Catalog } from '../../types';
import { narrative } from './narrative';
import { ui } from './ui';

export default { ui, narrative } satisfies Catalog;
```

```ts
// ui.ts
import type { Catalog } from '../../types';

export const ui: Catalog['ui'] = {
	'tour.start': 'Tour starten',
	'tour.next': 'Weiter',
	'cable.landings': { one: '{n} Landepunkt', other: '{n} Landepunkte' }
};
```

```ts
// narrative.ts
import type { Catalog } from '../../types';

export const narrative: Catalog['narrative'] = {
	cues: { 'stack.this': 'Das ist eine Festplatte mit 1 TB.' },
	scenes: {}
};
```

Copy the keys from the English files and translate the values. A key that English does not have is
a type error.

`info` is optional, a list of `InfoSection`. Sections are matched by `id`: a section that the language
leaves out is shown in English, and all sections stand in the order of the English ones. The lists of
sources are always those of the English text. Keep every `id`, because the tour and the tests refer to
them. The published languages keep their notes in several files, `info-1.ts` to `info-7.ts` and
`divide/`, joined in `info.ts`.

### 2. Register it

In `src/lib/i18n/registry.ts`:

```ts
{
	code: 'de',
	ogLocale: 'de_DE',
	name: 'Deutsch',
	word: 'Sprache',
	dir: 'ltr',
	fonts: false,
	load: async () => (await import('./locales/de')).default
}
```

- `code` is a BCP 47 tag, such as `de` or `zh-Hant`. `Intl` uses it for all formats.
- `ogLocale` is the Open Graph language and territory, such as `de_DE` or `zh_TW`.
- `name` is the name of the language in itself, as the menu lists it.
- `word` is the word for "language" in it, which names the menu for those who hear it.
- `fonts` says whether `static/fonts/<code>/fonts.css` exists, see [Fonts](#fonts).

### 3. Change the test that names the languages

`tests/unit/i18n-locales.test.ts` states which languages are published, and in which order, so that
nothing is published by accident. Add the new code there.

The same file checks every published language against English: placeholders, `[[…]]`, links,
sections and plural forms. For a language with fonts it also checks that each of its letters has a
glyph. A text that is not translated yet is listed as a warning, not as a failure, because new English
text arrives before its translations do.

### 4. Build and look

```sh
pnpm check && pnpm test && pnpm build && pnpm preview
```

Open `http://localhost:5318/de/`. `tests/e2e/locales.spec.ts` opens every language at its own address,
checks `lang`, `dir` and the name on the language button, and tests the button with the mouse and
the keyboard. The only expected external request is the Umami script, stubbed in the tests.

## Rules for texts

- Keep `{placeholders}` as they are. Their order may change.
- `[[…]]` marks the part of a cue set in large type. Keep exactly one pair where English has one.
- `[label](source:<id>)` in `info.ts` links to a source. Translate the label only.
- Do not write numbers from the data into a text.
- Cable names and landing places come from the cable data and stay in the original language.

### Plurals

A text may be an object of plural forms in place of a string:

```ts
'cable.landings': { one: '{n} landing point', other: '{n} landing points' }
```

`Intl.PluralRules` chooses the form: `zero`, `one`, `two`, `few`, `many` or `other`. Give every form
that the language has. `other` is required and is used when a form is missing. Every text may have
plural forms in a translation, but a form other than `other` is chosen only where the code passes a
count. In the English files these are the texts that have plural forms there.

### Numbers, units and dates

`src/lib/i18n/formats.ts` writes all of them with `Intl`: among others `number`, `decimal`, `unit`,
`length`, `round` (the scale bar), `percent`, `list`, `month` and `date`. A new language needs no work
here. One exception: `Intl` has no zettabyte, so `ZB` is fixed text in `infoParams` in
`src/lib/ui/values.ts`.

## Layout

- The text column is 372 px wide on large windows (`COLUMN` in `src/lib/engine/framing.ts`). The camera
  keeps the subject clear of it. Longer text grows downwards.
- Controls must stay at least 44 px high and inside the page at all sizes.
- `src/lib/ui/fonts.css` contains Latin and Latin Extended for Newsreader and Instrument Sans,
  and the subsets for the language names. For another script, add the fonts it needs as described
  under [Fonts](#fonts) and record them in [assets.md](assets.md#fonts).
- For a language written from right to left, set `dir: 'rtl'`. Most styles use logical properties
  and the arrows are mirrored, but no such language is published. Some styles in `Notes.svelte`,
  `Tags.svelte` and `TourBar.svelte` still use `left` and `right`, and the camera assumes that the
  text is on the left.

## The pseudo-locale

`tests/support/pseudo.ts` defines `en-XA`: English with accented letters, 35 % more length and
brackets around each text. It exists only for tests.

- `tests/unit/i18n.test.ts` checks that it covers every text of the interface, and that neither its
  code nor the test folder appears in `src`.
- `tests/e2e/layout.spec.ts` and `users.spec.ts` lengthen the texts on the page and check that nothing is
  cut off or covered.

Do not register it in `registry.ts`.

## What the checks catch

| Mistake                                       | Found by                                                |
| --------------------------------------------- | ------------------------------------------------------- |
| A key that does not exist, or a misspelt one  | `pnpm check`                                            |
| Plural forms without `other`                  | `pnpm check`                                            |
| A new language that was not meant to ship     | `tests/unit/i18n-locales.test.ts`                       |
| A lost or misspelt placeholder, `[[…]]` or link | `tests/unit/i18n-locales.test.ts`                     |
| A letter that the fonts of its language lack  | `tests/unit/i18n-locales.test.ts`                       |
| A missing text                                | A warning of `tests/unit/i18n-locales.test.ts`. The page falls back to English. |
| Text in a component instead of a catalog      | Nothing. Look at the page in the new language.          |

## Search and social sharing

`src/lib/ui/PageHead.svelte` reads the locale registry for reciprocal `hreflang` links on the tour
and the reading guide. Each edition has its own canonical URL and English `x-default`.
Translate `site.topic`, `site.description`, `site.preview` and all `guide.*` texts. Regenerate
the localized JPEGs and check the published URLs following the [build instructions](development.md#search-and-link-previews).

Do not choose a language from the browser settings without showing the visitor how to change it.
