# Adding a language

English is the only language that ships. There is no language selector. The code is ready for
more languages: every text has a key, every number is formatted for the locale, and each locale
becomes a page of its own in the build.

## How it works

| File in `src/lib/i18n`    | Content                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `registry.ts`             | `LOCALES`, the published languages, and `DEFAULT_LOCALE`.                              |
| `types.ts`                | `Catalog`: what a language provides. The keys are taken from the English files.        |
| `translator.ts`           | Looks up a text, chooses the plural form and fills placeholders.                       |
| `formats.ts`              | Numbers, units, percentages, lists, months and dates, all through `Intl`.              |
| `locales/en/ui.ts`        | Buttons, labels, tables, names of chapters and of groups.                              |
| `locales/en/narrative.ts` | `cues`: the sentences of the tour. `scenes`: descriptions of the pictures.             |
| `locales/en/info.ts`      | The notes panel: sections, sources, methods and credits.                               |

The route is `src/routes/[[locale=locale]]`. English is at the root of the site. Every other
language has its code as the address. `src/hooks.server.ts` writes `lang` and `dir` into the page.

Only the language of the page is loaded in the browser. English is always loaded too, because it
stands behind every missing text.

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

`info` is optional. It is replaced as a whole: without it the panel is English, and with it every
section must be there. Its type is taken from the literal English file, so a translated `info` does
not fit the type yet. Change `info?: typeof info` in `types.ts` to `info?: readonly InfoSection[]`
first. Keep all `id`s, because the tour and the tests refer to them.

### 2. Register it

In `src/lib/i18n/registry.ts`:

```ts
{ code: 'de', name: 'Deutsch', dir: 'ltr', load: async () => (await import('./locales/de')).default }
```

`code` is a BCP 47 tag, such as `de` or `zh-Hant`. `Intl` uses it for all formats.

### 3. Change the test that allows only English

`tests/unit/i18n.test.ts` states that the published languages are `['en']`, so that nothing is
published by accident. Add the new code there.

### 4. Add a test for completeness

Missing texts do not fail anything by themselves. The page shows English instead. Add this file
with the first language, for example as `tests/unit/locales.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { en } from '#lib/i18n/locales/en/index.ts';
import { DEFAULT_LOCALE, LOCALES } from '#lib/i18n/registry.ts';

const placeholders = (text: unknown) => new Set(JSON.stringify(text).match(/\{\w+\}/g));

describe.each(LOCALES.filter((l) => l.code !== DEFAULT_LOCALE))('$code', (locale) => {
	it('has every text, with the same placeholders', async () => {
		const { ui, narrative } = await locale.load();
		const parts: [Record<string, unknown>, Record<string, unknown>][] = [
			[en.ui, ui],
			[en.narrative.cues, narrative.cues],
			[en.narrative.scenes, narrative.scenes]
		];
		for (const [ours, theirs] of parts) {
			expect(Object.keys(ours).filter((key) => !(key in theirs))).toEqual([]);
			for (const key of Object.keys(ours))
				expect(placeholders(theirs[key]), key).toEqual(placeholders(ours[key]));
		}
	});
});
```

### 5. Give the page an address that every host serves

Add this line to `src/routes/+layout.ts` with the first language:

```ts
export const trailingSlash = 'always';
```

The build then writes `build/de/index.html`, and the address is `/de/`. This works on any static host
and under a sub-path. Without the line the build writes `build/de.html`, whose address is `/de`. Many
hosts do not serve that. Do not link to `/de.html`: the page loads, but switches to English as soon as
its scripts run.

### 6. Build and look

```sh
pnpm check && pnpm test && pnpm build && pnpm preview
```

Open `http://localhost:5318/de/`.

## Rules for texts

- Keep `{placeholders}` as they are. Their order may change.
- `[[…]]` marks the part of a cue set in large type. Keep exactly one pair where English has one.
- `[label](source:<id>)` in `info.ts` links to a source. Translate the label only.
- Do not write numbers from the data into a text.
- Names of products and companies come from `src/lib/data/traffic-mix.json`. Names of cables and
  landing places come from the cable data. Neither is translated.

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

`src/lib/i18n/formats.ts` writes all of them with `Intl`: `number`, `decimal`, `unit`, `length`,
`round` (the scale bar), `percent`, `list`, `month` and `date`. A new language needs no work here.
One exception: `Intl` has no zettabyte, so `ZB` is fixed text in `infoParams` in
`src/lib/ui/values.ts`.

## Layout

- The text column is 372 px wide on large windows (`COLUMN` in `src/lib/tour/plates.ts`). The camera
  keeps the subject clear of it. Longer text grows downwards.
- Controls must stay at least 44 px high and inside the page at all sizes.
- `src/lib/ui/fonts.css` contains Latin and Latin Extended for Inter and Instrument Serif, and Latin
  only for IBM Plex Mono. Other scripts need further font files there, with their `unicode-range`.
  The installed packages have Cyrillic, Greek and Vietnamese for Inter, and Cyrillic and Vietnamese
  for IBM Plex Mono. Instrument Serif has only Latin, so another typeface is needed for headings.
  Record new fonts in [assets.md](assets.md#fonts).
- For a language written from right to left, set `dir: 'rtl'`. Most styles use logical properties
  and the arrows are mirrored, but no such language has been tested. Some styles in `Notes.svelte`,
  `Tags.svelte` and `TourBar.svelte` still use `left` and `right`, and the camera assumes that the
  text is on the left.

## The pseudo-locale

`tests/support/pseudo.ts` defines `en-XA`: English with accented letters, 35 % more length and
brackets around each text. It exists only for tests.

- `tests/unit/i18n.test.ts` checks that it covers every text of the interface, and that neither its
  code nor the test folder appears in `src`.
- `tests/e2e/layout.spec.ts` and `online.spec.ts` lengthen the texts on the page and check that nothing is
  cut off or covered.

Do not register it in `registry.ts`.

## What the checks catch

| Mistake                                       | Found by                                                |
| --------------------------------------------- | ------------------------------------------------------- |
| A key that does not exist, or a misspelt one  | `pnpm check`                                            |
| Plural forms without `other`                  | `pnpm check`                                            |
| A new language that was not meant to ship     | `tests/unit/i18n.test.ts`                               |
| A missing text                                | Only the test from step 4. The page falls back to English. |
| A lost or misspelt placeholder                | Only the test from step 4. The page shows `{name}`.     |
| Text in a component instead of a catalog      | Nothing. Look at the page in the new language.          |

## Adding a language selector

None of this exists yet:

1. A component in `src/lib/ui` that lists `LOCALES` by `name`, with `lang` on each entry, and links
   to the address of each. Keep the search and hash parts, so that a link to a step or a note stays
   there. Links must be relative, so that the site still works under a sub-path. The rule about base
   paths in `eslint.config.js` is written for one page per locale and needs another look.
2. Its label in `ui.ts`.
3. `<link rel="alternate" hreflang="…">` for every language, and `x-default`, in the head of
   `src/routes/[[locale=locale]]/+page.svelte`. These need the full public address of the site, which
   the project does not know yet.
4. End-to-end tests: the selector can be used with the keyboard, is 44 px high, keeps the step, and
   loads no text of another language.

Do not choose a language from the browser settings without showing the visitor how to change it.
