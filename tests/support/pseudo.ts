import { en } from '#lib/i18n/locales/en/index.ts';
import type { Catalog, LocaleDefinition, Plural } from '#lib/i18n/types.ts';

const MARKS: Record<string, string> = {
	a: 'á',
	e: 'ë',
	i: 'ï',
	o: 'ø',
	u: 'ü',
	n: 'ñ',
	c: 'ç',
	A: 'Å',
	E: 'É',
	S: 'Š'
};

/** Accents letters and adds 35 % length, leaving {placeholders}, [[emphasis]] and links alone. */
export function accent(text: string): string {
	const body = text
		.split(/(\{\w+\}|\[\[|\]\]|\]\([^)]*\))/)
		.map((part, i) => (i % 2 ? part : part.replace(/[a-zA-Z]/g, (c) => MARKS[c] ?? c)))
		.join('');
	return `⟦${body}${'~'.repeat(Math.ceil(text.length * 0.35))}⟧`;
}

const each = <T extends Record<string, string | Plural>>(entries: T) =>
	Object.fromEntries(
		Object.entries(entries).map(([k, v]) => [
			k,
			typeof v === 'string'
				? accent(v)
				: Object.fromEntries(Object.entries(v).map(([p, s]) => [p, accent(s)]))
		])
	);

/**
 * A made-up language for finding text that is not in the catalogs and layouts that break
 * when text grows. It exists only for tests and is never registered in src.
 */
export const pseudoCatalog: Catalog = {
	ui: each(en.ui) as Catalog['ui'],
	narrative: {
		cues: each(en.narrative.cues) as Catalog['narrative']['cues'],
		scenes: each(en.narrative.scenes) as Catalog['narrative']['scenes']
	}
};

export const pseudoLocale: LocaleDefinition = {
	code: 'en-XA',
	ogLocale: 'en_XA',
	name: 'Pseudo',
	word: 'Ļåñgüågë',
	dir: 'ltr',
	fonts: false,
	load: async () => pseudoCatalog
};
