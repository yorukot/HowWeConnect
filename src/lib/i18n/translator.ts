import { en } from './locales/en';
import { Formats } from './formats';
import type { Catalog, CueKey, InfoSection, Plural, SceneKey, UiKey } from './types';

export type Params = Record<string, string | number>;

/** Replaces {name} with its value; unknown names stay visible, so a mistake is noticed. */
export function interpolate(text: string, params: Params = {}): string {
	return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

/** Text and number formats of one locale, with English behind every missing entry. */
export class Translator {
	readonly format: Formats;
	readonly #plural: Intl.PluralRules;

	constructor(
		readonly locale: string,
		readonly dir: 'ltr' | 'rtl',
		readonly catalog: Catalog
	) {
		this.format = new Formats(locale);
		this.#plural = new Intl.PluralRules(locale);
	}

	/** @param count chooses between the plural forms of the text, if it has any */
	ui = (key: UiKey, params?: Params, count?: number): string =>
		this.#form(this.catalog.ui[key] ?? en.ui[key], params, count);

	cue = (key: CueKey, params?: Params, count?: number): string =>
		this.#form(this.catalog.narrative.cues[key] ?? en.narrative.cues[key], params, count);

	#form = (entry: string | Plural, params?: Params, count?: number): string => {
		if (typeof entry === 'string') return interpolate(entry, params);
		const form = count === undefined ? 'other' : this.#plural.select(count);
		return interpolate(entry[form] ?? entry.other, params);
	};

	scene = (key: SceneKey): string => this.catalog.narrative.scenes[key] ?? en.narrative.scenes[key];

	get info(): readonly InfoSection[] {
		return this.catalog.info ?? en.info;
	}
}
