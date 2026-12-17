import { DEFAULT_LOCALE, findLocale, LOCALES } from '#lib/i18n/registry.ts';
import type { EntryGenerator, PageLoad } from './$types';

/** One static page per locale: English at the root, every other one under its own code. */
export const entries: EntryGenerator = () =>
	LOCALES.map((l) => (l.code === DEFAULT_LOCALE ? {} : { locale: l.code as never }));

/** `/zh-Hant/` is written as `zh-Hant/index.html`, which every static host serves. */
export const trailingSlash = 'always';

export const load: PageLoad = async ({ params }) => {
	const { load, ...locale } = findLocale(params.locale)!;
	return { ...locale, catalog: await load() };
};
