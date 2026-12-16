import type { Handle } from '@sveltejs/kit/hooks';
import { DEFAULT_LOCALE, findLocale } from '#lib/i18n/registry.ts';

/** Writes the language and direction of the page into the static document. */
export const handle: Handle = ({ event, resolve }) => {
	const locale = findLocale(event.params.locale ?? DEFAULT_LOCALE)!;
	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', locale.code).replace('%dir%', locale.dir)
	});
};
