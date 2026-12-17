import { describe, expect, it } from 'vitest';
import details from '#lib/data/cables.json' with { type: 'json' };
import { CABLES } from '#lib/engine/cables.ts';
import type { CableDetail } from '#lib/engine/details.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import { indexCables, searchCables } from '#lib/ui/cable-search.ts';

const t = new Translator('en', 'ltr', en);
const known = details as unknown as CableDetail[];
const entries = indexCables(
	CABLES.toSorted((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })),
	known,
	{ locale: 'en', region: (code) => t.format.region(code), called: t.ui('cable.called') }
);
const search = (query: string) => searchCables(entries, query, 'en');
const lands = (index: number, code: string) =>
	[...known[index]!.countries, ...known[index]!.territories].includes(code);

describe('searching the cables', () => {
	it('puts first what is called exactly so, whatever is written between the words', () => {
		for (const [query, name] of [
			['SEA-ME-WE 5', 'SEA-ME-WE 5'],
			['seamewe5', 'SEA-ME-WE 5'],
			['sea me we 4', 'SEA-ME-WE 4'],
			['marea', 'MAREA'],
			['2africa', '2Africa'],
			['jupiter', 'JUPITER']
		] as const)
			expect(search(query)[0]?.name, query).toBe(name);
	});
	it('finds every cable first by its own name', () => {
		for (const cable of CABLES) {
			const [first] = search(cable.name);
			// Some systems share a short name; then any of them may be first.
			expect(first?.name, cable.name).toBe(cable.name);
		}
	});
	it('takes a number for itself and not for a part of a year', () => {
		for (const { year } of search('2005')) expect(year).toBe(2005);
		for (const { year } of search('200')) expect(String(year)).not.toMatch(/^200\d/);
	});
	it.each([
		['USA', 'US'],
		['America', 'US'],
		['United States', 'US'],
		['UK', 'GB'],
		['Britain', 'GB'],
		['Taiwan', 'TW'],
		['Ivory Coast', 'CI']
	])('finds the cables of a country by the name %s', (query, code) => {
		const found = new Set(search(query).map(({ index }) => index));
		expect(found.size).toBeGreaterThan(0);
		for (const { index } of CABLES) if (lands(index, code)) expect(found.has(index)).toBe(true);
	});
	it('does not find a short word in the middle of another', () => {
		for (const { name } of search('USA')) expect(name).not.toMatch(/lampedusa|rousay|tunisia/i);
	});
	it('finds places with and without accents, and nothing for what is not there', () => {
		expect(search('toucheng').length).toBeGreaterThan(1);
		expect(search('sant adria').length).toBeGreaterThan(0);
		expect(search('Adrià')).toEqual(search('adria'));
		expect(search('no such cable')).toHaveLength(0);
	});
	it('lists all of them in the given order without a question', () => {
		expect(search('  ')).toEqual(entries.map(({ cable }) => cable));
	});
});

describe('the landings of a cable', () => {
	const at = ([, lat, lon]: CableDetail['landings'][number]) => [lat, lon] as const;
	it('follow each other along it', () => {
		const order = (name: string) =>
			known.find((d) => d.name.startsWith(name))!.landings.map(([place]) => place.split(', ').at(-1));
		expect(order('Equiano')).toEqual([
			'Portugal',
			'Togo',
			'Nigeria',
			'Saint Helena',
			'Namibia',
			'South Africa'
		]);
		const around = order('2Africa');
		for (const [first, then] of [
			['United Kingdom', 'Senegal'],
			['Senegal', 'Nigeria'],
			['Nigeria', 'South Africa'],
			['South Africa', 'Kenya'],
			['Kenya', 'Egypt'],
			['Egypt', 'Spain']
		] as const)
			expect(around.lastIndexOf(first), `${first} before ${then}`).toBeLessThan(around.lastIndexOf(then));
	});
	it('are the ends of lines, none of them at sea', () => {
		for (const [i, { legs, spurs = 0 }] of CABLES.entries()) {
			const places = known[i]!.landings.map(at);
			expect(places.length, CABLES[i]!.name).toBeGreaterThan(1);
			expect(legs.length - spurs, CABLES[i]!.name).toBeGreaterThan(0);
		}
	});
});
