import type { LocaleDefinition } from './types';

export const DEFAULT_LOCALE = 'en';

/** Published locales. Adding one here gives it an address and puts it in the build. */
export const LOCALES: readonly LocaleDefinition[] = [
	{ code: 'en', name: 'English', dir: 'ltr', load: async () => (await import('./locales/en')).default }
];

export const findLocale = (code: string | undefined) =>
	LOCALES.find((l) => l.code === (code ?? DEFAULT_LOCALE));
