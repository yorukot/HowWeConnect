import type { LocaleDefinition } from './types';

export const DEFAULT_LOCALE = 'en';

/**
 * Published locales. Adding one here gives it an address and puts it in the build. Each catalog
 * is a chunk of its own, loaded only on its own page.
 */
export const LOCALES: readonly LocaleDefinition[] = [
	{
		code: 'en',
		ogLocale: 'en_US',
		name: 'English',
		word: 'Language',
		dir: 'ltr',
		fonts: false,
		load: async () => (await import('./locales/en')).default
	},
	{
		code: 'zh-Hant',
		ogLocale: 'zh_TW',
		name: '繁體中文',
		word: '語言',
		dir: 'ltr',
		fonts: true,
		load: async () => (await import('./locales/zh-Hant')).default
	},
	{
		code: 'es',
		ogLocale: 'es_ES',
		name: 'Español',
		word: 'Idioma',
		dir: 'ltr',
		fonts: false,
		load: async () => (await import('./locales/es')).default
	},
	{
		code: 'ja',
		ogLocale: 'ja_JP',
		name: '日本語',
		word: '言語',
		dir: 'ltr',
		fonts: true,
		load: async () => (await import('./locales/ja')).default
	}
];

export const findLocale = (code: string | undefined) =>
	LOCALES.find((l) => l.code === (code ?? DEFAULT_LOCALE));
