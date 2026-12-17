/** Finding cables by what people call them: names, years, places and countries. */
import type { Cable } from '../engine/cables';
import type { CableDetail } from '../engine/details';

export interface Entry {
	readonly cable: Cable;
	/** Every name of the cable: its words with single spaces between them, and without any. */
	readonly names: readonly string[];
	readonly joined: readonly string[];
	/** Words of its names and its year, and words of the places and countries where it lands. */
	readonly own: ReadonlySet<string>;
	readonly places: ReadonlySet<string>;
}

export interface Words {
	readonly locale: string;
	/** Name of a country or territory by its ISO code. */
	readonly region: (code: string) => string;
	/** Other names of countries: "US USA America; GB UK Britain". */
	readonly called: string;
}

/** Small letters and digits without accents, word by word. */
export const wordsOf = (text: string, locale: string): string[] =>
	text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLocaleLowerCase(locale)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);

export function indexCables(
	cables: readonly Cable[],
	details: readonly CableDetail[] | null,
	{ locale, region, called }: Words
): Entry[] {
	const others = new Map(
		called.split(';').map((entry) => {
			const [code = '', ...names] = entry.trim().split(/\s+/);
			return [code, names.join(' ')];
		})
	);
	return cables.map((cable) => {
		const d = details?.[cable.index];
		const names = [cable.name, ...(d ? [d.name, ...d.aliases] : [])].map((name) => wordsOf(name, locale));
		const codes = [...(d?.countries ?? []), ...(d?.territories ?? [])];
		const where = [
			...(d?.landings.map(([place]) => place) ?? []),
			...codes.flatMap((code) => [region(code), others.get(code) ?? ''])
		];
		return {
			cable,
			names: [...new Set(names.map((words) => words.join(' ')))],
			joined: [...new Set(names.map((words) => words.join('')))],
			own: new Set([...names.flat(), ...(cable.year ? [String(cable.year)] : [])]),
			places: new Set(where.flatMap((text) => wordsOf(text, locale)))
		};
	});
}

/** The beginning of a word will do, but of a number only all of it. */
const begins = (words: ReadonlySet<string>, part: string): boolean => {
	if (words.has(part)) return true;
	if (/^\p{N}+$/u.test(part)) return false;
	for (const word of words) if (word.startsWith(part)) return true;
	return false;
};

/** How well an entry answers: 0 is called exactly so, larger is farther off, null is not found. */
function distance(entry: Entry, parts: readonly string[]): number | null {
	const { names, joined, own, places } = entry;
	const phrase = parts.join(' ');
	const tight = parts.join('');
	if (names.includes(phrase) || joined.includes(tight)) return 0;
	if (names.some((name) => name.startsWith(phrase)) || joined.some((name) => name.startsWith(tight)))
		return 1;
	if (names.some((name) => name.includes(` ${phrase}`))) return 2;
	if (parts.every((part) => begins(own, part))) return 3;
	if (parts.every((part) => own.has(part) || places.has(part))) return 4;
	return parts.every((part) => begins(own, part) || begins(places, part)) ? 5 : null;
}

/** The cables that answer a search, the best answers first and otherwise in the given order. */
export function searchCables(entries: readonly Entry[], query: string, locale: string): Cable[] {
	const parts = wordsOf(query, locale);
	if (!parts.length) return entries.map(({ cable }) => cable);
	const found: Cable[][] = [];
	for (const entry of entries) {
		const at = distance(entry, parts);
		if (at !== null) (found[at] ??= []).push(entry.cable);
	}
	return found.flat();
}
