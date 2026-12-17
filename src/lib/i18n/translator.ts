import { createSubscriber } from 'svelte/reactivity';
import { en } from './locales/en';
import { Formats } from './formats';
import type { Catalog, CueKey, InfoSection, Plural, SceneKey, UiKey } from './types';

export type Params = Record<string, string | number>;

/** Replaces {name} with its value; unknown names stay visible, so a mistake is noticed. */
export function interpolate(text: string, params: Params = {}): string {
	return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

/**
 * Text and number formats of one locale, with English behind every missing entry. Another language
 * can be put in its place while the page stays open; whatever reads text in an effect or a template
 * reads it again then.
 */
export class Translator {
	#locale!: string;
	#dir!: 'ltr' | 'rtl';
	#catalog!: Catalog;
	#format!: Formats;
	#plural!: Intl.PluralRules;
	#info: readonly InfoSection[] | undefined;
	#changed: (() => void) | undefined;
	readonly #subscribe = createSubscriber((update) => {
		this.#changed = update;
		return () => (this.#changed = undefined);
	});

	/** @param locale BCP 47 tag of the language */
	constructor(locale: string, dir: 'ltr' | 'rtl', catalog: Catalog) {
		this.#take(locale, dir, catalog);
	}

	/** Puts another language in place of this one. */
	change(locale: string, dir: 'ltr' | 'rtl', catalog: Catalog): void {
		if (locale === this.#locale && catalog === this.#catalog) return;
		this.#take(locale, dir, catalog);
		this.#changed?.();
	}

	#take(locale: string, dir: 'ltr' | 'rtl', catalog: Catalog): void {
		this.#locale = locale;
		this.#dir = dir;
		this.#catalog = catalog;
		this.#format = new Formats(locale);
		this.#plural = new Intl.PluralRules(locale);
		this.#info = undefined;
	}

	get locale(): string {
		this.#subscribe();
		return this.#locale;
	}

	get dir(): 'ltr' | 'rtl' {
		this.#subscribe();
		return this.#dir;
	}

	get catalog(): Catalog {
		this.#subscribe();
		return this.#catalog;
	}

	get format(): Formats {
		this.#subscribe();
		return this.#format;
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

	/**
	 * The sections of the notes panel in the order of the English ones; a missing one is English.
	 * Lists of sources hold ids, not words, so those of the English text are always the ones shown.
	 */
	get info(): readonly InfoSection[] {
		const own = this.catalog.info;
		if (!own) return en.info;
		this.#info ??= mergeInfo(own);
		return this.#info;
	}
}

function mergeInfo(own: readonly InfoSection[]): readonly InfoSection[] {
	const byId = new Map(own.map((section) => [section.id, section]));
	return en.info.map((english) => {
		const section = byId.get(english.id);
		if (!section) return english;
		const lists = english.blocks.filter((b) => 'sources' in b);
		let k = 0;
		return {
			...section,
			blocks: section.blocks.map((block) => ('sources' in block ? (lists[k++] ?? block) : block))
		};
	});
}
