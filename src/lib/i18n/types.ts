import type { info } from './locales/en/info';
import type { narrative } from './locales/en/narrative';
import type { ui } from './locales/en/ui';

export type InfoBlock =
	| { p: string }
	| { h: string; id?: string }
	| { list: readonly string[] }
	| { table: readonly (readonly [string, string])[] }
	| { sources: readonly string[] };

export interface InfoSection {
	id: string;
	title: string;
	blocks: readonly InfoBlock[];
}

/** Text that depends on a number, keyed by plural category. */
export type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export type UiKey = keyof typeof ui;
export type CueKey = keyof typeof narrative.cues;
export type SceneKey = keyof typeof narrative.scenes;

/** What a locale must or may provide. Anything left out falls back to English. */
export interface Catalog {
	ui: Partial<Record<UiKey, string | Plural>>;
	narrative: {
		cues: Partial<Record<CueKey, string | Plural>>;
		scenes: Partial<Record<SceneKey, string>>;
	};
	info?: typeof info;
}

export interface LocaleDefinition {
	/** BCP 47 tag, also the first part of the address for every locale but the default. */
	code: string;
	/** Open Graph uses language_TERRITORY, distinct from HTML's language tag. */
	ogLocale: string;
	/** Name in its own language. */
	name: string;
	/** The word for "language" in it, which names the menu of languages for those who hear it. */
	word: string;
	dir: 'ltr' | 'rtl';
	/** Letters that Instrument Sans and Newsreader do not have come from `static/fonts/<code>/`. */
	fonts: boolean;
	load(): Promise<Catalog>;
}
