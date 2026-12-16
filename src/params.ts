import { defineParams } from '@sveltejs/kit/params';
import { DEFAULT_LOCALE, findLocale } from '#lib/i18n/registry.ts';

export const params = defineParams({
	/** The default locale lives at the root, so its own code is not an address. */
	locale: (code: string) => (code !== DEFAULT_LOCALE && findLocale(code) ? code : undefined)
});
