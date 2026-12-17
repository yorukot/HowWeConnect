import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sources from '#lib/data/sources.json';
import travel from '#lib/data/travel.json';
import { en } from '#lib/i18n/locales/en/index.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { InfoBlock } from '#lib/i18n/types.ts';
import { choicesFor, namesOf } from '#lib/tour/explore.ts';
import { TRAVEL } from '#lib/tour/travel.ts';
import { TRAVEL_TOPIC } from '#lib/tour/travel-explore.ts';
import { infoParams } from '#lib/ui/values.ts';

interface Figure {
	value: number;
	unit: string;
	digits: number;
	kind: string;
	date: string;
	sources: string[];
	records: string[];
	layout: string[];
	part?: number;
	whole?: number;
}
const figures = Object.entries(travel.figures as Record<string, Figure>);

interface Fact {
	id: string;
	value: string | number;
	source: string;
}
const FOLDER = 'data/raw/connectivity';
const facts = new Map(
	readdirSync(FOLDER)
		.flatMap(
			(file) => (JSON.parse(readFileSync(`${FOLDER}/${file}`, 'utf8')) as { facts?: Fact[] }).facts ?? []
		)
		.map((fact) => [fact.id, fact])
);

const t = new Translator('en', 'ltr', en);
const params = infoParams(t);
const blocks = (section: { blocks: readonly unknown[] }) => section.blocks as readonly InfoBlock[];
const strings = (block: InfoBlock): string[] => {
	if ('p' in block) return [block.p];
	if ('h' in block) return [block.h];
	if ('list' in block) return [...block.list];
	if ('table' in block) return block.table.map((row) => row.join(': '));
	return [];
};
const section = t.info.find((s) => s.id === 'travel')!;
const panel = t.info.flatMap((s) => blocks(s));
const own = blocks(section).flatMap(strings);
const plain = (text: string) => interpolate(text, params).replace(/\[([^\]]+)\]\(source:[^)]+\)/g, '$1');

describe('how data travels', () => {
	it('knows where every figure comes from', () => {
		for (const [id, figure] of figures) {
			expect(figure.date, id).toMatch(/\d{4}/);
			expect(figure.sources.length + figure.layout.length, id).toBeGreaterThan(0);
			for (const source of figure.sources) expect(sources, id).toHaveProperty(source);
			for (const record of figure.records) expect(figure.sources, id).toContain(facts.get(record)!.source);
		}
	});
	it('prints shares that follow from their two counts', () => {
		const shares = figures.filter(([, f]) => f.part !== undefined);
		expect(shares.map(([id]) => id)).toContain('lines-fttx');
		for (const [id, f] of shares) {
			expect(f.value, id).toBeCloseTo((f.part! / f.whole!) * 100, 6);
			expect([f.part, f.whole]).toEqual(f.records.map((r) => Number(facts.get(r)!.value)));
		}
	});
	it('rounds counts that change every day', () => {
		expect(params.travelNetworks).toBe('80,000');
		expect(params.travelExchangePoints).toBe('900');
		expect(params.travelLicences5g).toBe('68,000');
	});
	it('formats numbers for the locale', () => {
		const german = infoParams(new Translator('de', 'ltr', en));
		expect(german.travelNetworks).toBe('80.000');
		expect(german.travelLinesFttx).toBe('63,9 %');
	});
});

describe('notes on how data travels', () => {
	it('have a part for every topic', () => {
		const ids = blocks(section).flatMap((b) => ('h' in b && b.id ? [b.id] : []));
		expect(new Set(ids).size).toBe(ids.length);
		for (const id of ids) expect(id).toMatch(/^travel-/);
		const topics =
			'signal ethernet wifi router terminal fiber cellular station backhaul backhaul-other ducts provider internet peering transit exchange-point bgp backbone coast views assumptions';
		for (const topic of topics.split(' ')) expect(ids).toContain(`travel-${topic}`);
	});
	it('fill every placeholder', () => {
		for (const text of own) expect(plain(text)).not.toMatch(/\{\w+\}|undefined|NaN/);
		for (const block of panel) if ('h' in block) expect(block.h).not.toMatch(/\{\w+\}/);
	});
	it('cite only sources that are listed', () => {
		const listed = new Set(panel.flatMap((b) => ('sources' in b ? b.sources : [])));
		const cited = own.flatMap((text) => [...text.matchAll(/\]\(source:([^)]+)\)/g)].map((m) => m[1]!));
		expect(cited.length).toBeGreaterThan(40);
		for (const id of cited) {
			expect(sources).toHaveProperty(id);
			expect(listed, id).toContain(id);
		}
	});
	it('say plainly what is invented', () => {
		const text = own.map(plain).join('\n');
		expect(text).toContain('The street, the provider and the networks are invented.');
		expect(text).toContain('Nothing here shows where equipment really stands or where a cable really runs.');
		expect(text).toContain('It is not a measurement of your own connection');
		expect(text).toContain('The six networks in the picture are invented.');
	});
});

/** Claims that the research does not support, with a pattern that finds them. The lists are in the README files under `research/`. */
const FORBIDDEN: readonly (readonly [string, RegExp])[] = [
	[
		'Most homes in Taiwan have fibre to the home.',
		/\b(most|all) (homes|households|flats)\b[^.]*\bfib(re|er)/i
	],
	['Every home needs a terminal.', /\bevery (home|connection|flat)\b[^.]*\b(terminal|fib(re|er))/i],
	['Wi-Fi is a kind of Internet connection.', /\bwi-fi is (the|a kind of|an?) internet/i],
	['The laptop sends a beam to the router.', /\bbeam/i],
	['Ethernet is a copper cable.', /\bethernet (is|always)[^.]*\bcopper/i],
	['The fibre carries electricity.', /fib(re|er)s? (carr(y|ies)|brings?) (electricity|power)/i],
	['Up to 64 homes share one fibre here.', /\b64 (homes|subscribers)[^.]*\b(here|this street)\b|17,408/i],
	['Taiwan has 68,000 base stations.', /128,349|[\d,]+ (sites|masts|towers|base stations)\b/i],
	[
		'Every base station has a fibre.',
		/\b(every|all) base stations?\b[^.]*\b(has|have|uses?) (a |optical )?fib(re|er)/i
	],
	['In Taiwan 6% microwave is used.', /taiwan[^.]*\d+\s?% (microwave|fib(re|er))/i],
	['Microwave is used at 75% of the sites.', /\b75\s?%/],
	[
		'Thousands of providers form the Internet.',
		/\bthousands of (internet service )?providers|80,000 (companies|providers)/i
	],
	['BGP finds the shortest route.', /\bfinds? the (best|shortest|fastest)/i],
	['Peering is free.', /\bpeering is (always )?free/i],
	['Peering makes a connection faster.', /\b(peering|exchange points?) makes?[^.]*\bfaster/i],
	['The Internet runs through exchange points.', /\binternet runs through|exchange points? controls?/i],
	['400 gigabits per second flow between the cities.', /400 ?(gbit|gigabit)/i],
	['Taiwan has 2.97 million km of cable.', /2\.97 million|fib(re|er) kilomet/i],
	['All data cross the ocean.', /\ball (the )?data\b[^.]*\b(coast|ocean)/i],
	['A submarine cable starts here.', /\b(submarine|undersea|subsea|landing station)/i],
	['The ducts lie 1.2 m below the road.', /\bducts?\b[^.]*\d+(\.\d+)? ?(m|cm)\b/i],
	[
		'The operator’s name stands beside the chamber: Chunghwa.',
		/\b(chamber|manhole|cover)\b[^.]*\b(chunghwa|far ?eastone|taiwan mobile)/i
	],
	['The radiation is harmful.', /\b(health|radiation|harmful)/i]
];
describe('claims without evidence', () => {
	const interfaceTexts = Object.entries(en.ui).filter(([key]) => key.startsWith('travel.'));
	const texts = [...own.map(plain), ...interfaceTexts.map(([, text]) => String(text))];
	it.each(FORBIDDEN)('nothing says: %s', (claim, pattern) => {
		expect(claim).toMatch(pattern);
		// "Not every base station has a fibre" is the opposite of the claim.
		const found = texts
			.flatMap((text) => text.split(/(?<=[.?!:])\s/))
			.filter((sentence) => !/^Not (every|all)\b/.test(sentence) && pattern.test(sentence));
		expect(found).toEqual([]);
	});
	it('limits the half of microwave to the world without North East Asia', () => {
		const half = own.filter((text) => text.includes('half microwave'));
		expect(half).toHaveLength(1);
		expect(half[0]).toContain('in the world without North East Asia');
	});
	it('names an operator only where a source is cited', () => {
		for (const [, text] of interfaceTexts)
			expect(String(text)).not.toMatch(/chunghwa|hinet|far ?eastone|taiwan mobile|tpix|twix/i);
	});
});

describe('names in the neighbourhood', () => {
	it('exist for every annotation of the tour, and for every part named in a view', () => {
		const views = TRAVEL_TOPIC.groups.flatMap((group) => group.views);
		const named = views.flatMap((view) => namesOf(view, choicesFor(view, {})));
		const ids = [...TRAVEL.flatMap((step) => step.marks), ...named].map((mark) => mark.id);
		expect(new Set(ids).size).toBeGreaterThan(15);
		for (const id of ids) expect(en.ui).toHaveProperty([`travel.${id}`]);
		expect(en.ui).toHaveProperty(['chapter.travel']);
		expect(en.ui).toHaveProperty(['explore.travel']);
	});
});
