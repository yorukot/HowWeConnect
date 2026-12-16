import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ocean from '#lib/data/ocean.json';
import remote from '#lib/data/remote.json';
import sources from '#lib/data/sources.json';
import { en } from '#lib/i18n/locales/en/index.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { InfoBlock } from '#lib/i18n/types.ts';
import { TOTAL_LOOPS } from '#lib/ocean/lengths.ts';
import { HIGH } from '#lib/remote/places.ts';
import { cueParams, infoParams } from '#lib/ui/values.ts';

interface Figure {
	value: number;
	kind: string;
	date: string;
	sources: string[];
	scenes: string[];
}
const FIGURES: Record<'ocean' | 'remote', Record<string, Figure>> = {
	ocean: ocean.figures,
	remote: remote.figures
};

const t = new Translator('en', 'ltr', en);
const params = infoParams(t);
const strings = (block: InfoBlock): string[] => {
	if ('p' in block) return [block.p];
	if ('h' in block) return [block.h];
	if ('list' in block) return [...block.list];
	if ('table' in block) return block.table.map((row) => row.join(': '));
	return [];
};
const blocksOf = (id: string) => t.info.find((s) => s.id === id)!.blocks as readonly InfoBlock[];
const textsOf = (id: string) => blocksOf(id).flatMap(strings);
const plain = (text: string) => interpolate(text, params).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const panel = t.info.flatMap((s) => s.blocks as readonly InfoBlock[]);
const all = panel.flatMap(strings);
const listed = new Set(panel.flatMap((b) => ('sources' in b ? b.sources : [])));

/** The headings that a step of the tour can open. */
const OPENED = {
	ocean: ['crossing', 'descent', 'light', 'planet', 'records', 'above'],
	remote:
		'aloft onboard radome towers relay gateway distance sharing equipment adrift mountains ice together lookup'.split(
			' '
		)
};

/** What the research does not support, each with a pattern that finds it. */
const FORBIDDEN: Record<'ocean' | 'remote', readonly (readonly [string, RegExp])[]> = {
	ocean: [
		['The cable carries 144 terabits per second.', /\b(144|120|48) ?(terabit|tbps|tbit)/i],
		['The cable is 13,000 km long.', /13,000 (km|kilo)/i],
		['This cable carries your data.', /\bcarr(y|ies) your data\b/i],
		['There are 709 cables.', /\b(694|709)\b/],
		['571 of 607 cables are on our map.', /\b571 of\b/i],
		['The core of 2Africa is 45,000 km long.', /\bcore\b[^.]*45,000/i],
		['2Africa connects 33 countries today.', /\b(connects|reaches) 33 countries/i],
		['It holds the world record.', /(?<!not a )\bworld record\b/i],
		['The Pacific is the busiest ocean.', /\bis the busiest|\bcarries the most (data|traffic)(?!\?)/i],
		['1.5 million kilometers of fiber lie in the sea.', /million (km|kilometers) of fiber/i],
		['It is 1.46 times slower.', /\b1\.46\b/]
	],
	remote: [
		['Passengers wait 504 ms.', /\b(passengers?|you|people) (wait|notice)[^.]*504/i],
		['The connection never breaks.', /\b(never (breaks|stops)|seamless|without (any )?interruption)/i],
		['All ships are connected.', /\b(all|every) (ships?|crews?|stations?|aircraft) (is|are|has|have)\b/i],
		['The satellite takes 12.4 ms.', /\b12\.4\b/],
		['There are 10,000 satellites.', /\d[\d,]* satellites\b/i],
		['312 million people have no Internet.', /312 million[^.]*(without|no|lack) (the )?internet/i],
		['Low satellites cover all of Antarctica.', /^(?!.*\bnot\b).*\bcover all of antarctica/i],
		['Flat antennas have no moving parts.', /\bflat (antennas?|ones)\b[^.]*\bno moving/i],
		['No geostationary satellite can be seen in Antarctica.', /no geostationary satellite/i]
	]
};

describe.each(['ocean', 'remote'] as const)('notes on %s', (part) => {
	const own = textsOf(part);
	const heads = blocksOf(part).flatMap((b) => ('h' in b && b.id ? [b.id] : []));
	it('have a place for every step of the tour', () => {
		expect(new Set(heads).size).toBe(heads.length);
		for (const id of heads) expect(id).toMatch(new RegExp(`^${part}-`));
		for (const step of OPENED[part]) expect(heads).toContain(`${part}-${step}`);
		const file = `src/lib/tour/${part}.ts`;
		if (!existsSync(file)) return;
		const steps = /StepId =([^;]+);/.exec(readFileSync(file, 'utf8'))![1]!.matchAll(/'([^']+)'/g);
		expect([...steps].map((m) => m[1])).toEqual(OPENED[part]);
	});
	it('know where every figure comes from', () => {
		for (const [id, figure] of Object.entries(FIGURES[part])) {
			expect(figure.date, id).toMatch(/\d{4}|^(independent of time|constant)$/);
			if (!['calculation', 'decision'].includes(figure.kind)) expect(figure.sources, id).not.toEqual([]);
			for (const source of figure.sources) expect(listed, id).toContain(source);
		}
	});
	it('use every figure', () => {
		const used = new Set(all.flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)));
		const name = (id: string) =>
			part +
			id
				.split('-')
				.map((w) => w[0]!.toUpperCase() + w.slice(1))
				.join('');
		expect(Object.keys(FIGURES[part]).filter((id) => !used.has(name(id)))).toEqual([]);
	});
	it('cite only sources that are listed', () => {
		const cited = own.flatMap((text) => [...text.matchAll(/\]\(source:([^)]+)\)/g)].map((m) => m[1]!));
		expect(cited.length).toBeGreaterThan(40);
		for (const id of cited) {
			expect(sources).toHaveProperty([id]);
			expect(listed, id).toContain(id);
		}
	});
	it.each(FORBIDDEN[part])('never say: %s', (claim, pattern) => {
		expect(claim).toMatch(pattern);
		const sentences = own.map(plain).flatMap((text) => text.split(/(?<=[.?!])\s/));
		expect(sentences.filter((s) => !/^Not every\b/.test(s) && pattern.test(s))).toEqual([]);
	});
});

describe('the panel', () => {
	it('fills every placeholder and has none in a heading', () => {
		for (const text of all) expect(plain(text)).not.toMatch(/\{\w+\}|undefined|NaN/);
		for (const block of panel) if ('h' in block) expect(block.h).not.toMatch(/[{}]/);
	});
	it('uses American spelling', () => {
		for (const text of all)
			if (!text.includes('Open Government Licence'))
				expect(plain(text)).not.toMatch(
					/\b(fibres?|kilomet(re|res)|met(res)|colou?rs?(?<!colors?)|licence[sd]?|centre)\b/i
				);
	});
	it('says the same numbers as the tour', () => {
		const said = (id: 'light.speed' | 'light.example' | 'planet.circle') =>
			Object.values(cueParams(t, id)?.params ?? {}).map(String);
		expect(said('light.speed')[0]).toContain(params.oceanRoundSpeed!.toString().split(' ')[0]);
		expect(said('light.example')[0]).toContain(params.oceanExample!.toString().split(' ')[0]);
		expect(params.oceanTime).toBe('60 ms');
		expect(said('planet.circle')).toEqual([params.oceanTrips]);
		expect(params.oceanTrips).toBe(String(TOTAL_LOOPS.whole));
		expect(params.remoteHighAltitude).toBe(`${(HIGH.up / 1000).toLocaleString('en')} km`);
		expect([params.remoteHighTime, params.remoteLowTime]).toEqual(['504 ms', '9.8 ms']);
	});
	it('says plainly what is invented', () => {
		const text = [...textsOf('ocean'), ...textsOf('remote')].map(plain).join('\n');
		for (const sentence of [
			'The landing station, the beach and much of what you see underwater are invented.',
			'Only the town is real here.',
			'A moving pulse in the picture is a marker.',
			'All lines are drawn far wider than the cables.',
			'No cable really lies like this.',
			'Nobody has published an answer.',
			'All four are invented. So are the satellites, the towers and the ground stations.',
			'We do not claim that low satellites cover all of Antarctica all the time.',
			'Please do not count the satellites in the picture.'
		])
			expect(text).toContain(sentence);
	});
});

describe('credits', () => {
	const credits = textsOf('credits').join('\n');
	it('name the data that ask for it', () => {
		for (const name of [
			'© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)',
			'https://opendatacommons.org/licenses/odbl/1-0/',
			'by Mapzen',
			'SRTM data courtesy of the U.S. Geological Survey',
			'GMTED2010 data courtesy of the U.S. Geological Survey',
			'Open Government Licence – Canada',
			'GEBCO Bathymetric Compilation Group 2026',
			'ETOPO 2022',
			'Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018',
			'2025年版全臺灣20公尺網格數值地形模型DTM資料',
			'Natural Earth',
			'NASA’s Scientific Visualization Studio',
			'GeoNames'
		])
			expect(credits).toContain(name);
	});
	it('name every chart that a line of the map follows', () => {
		const NAMES: Record<string, string> = {
			osm: 'OpenStreetMap contributors',
			'noaa-marine-cadastre': 'Office for Coastal Management',
			'acma-ga-2021': 'Australian Communications and Media Authority',
			'linz-hydro': 'Land Information New Zealand',
			'khoa-enc': 'Korea Hydrographic and Oceanographic Agency',
			'emodnet-sigcables': 'SIGCables (Orange ©)',
			'emodnet-bsh': 'Bundesamt für Seeschifffahrt und Hydrographie',
			'emodnet-malta': 'University of Malta',
			'emodnet-cica': 'CICA',
			'emodnet-nsta': 'North Sea Transition Authority'
		};
		const file = 'src/lib/data/cable-facts.json';
		if (!existsSync(file)) return;
		const { chartedKm } = JSON.parse(readFileSync(file, 'utf8')) as { chartedKm: Record<string, number> };
		for (const id of Object.keys(chartedKm))
			expect(credits, id).toContain(NAMES[id] ?? `unknown chart ${id}`);
		expect(credits, 'the ODbL asks to offer the derived lines').toContain(
			'(asset:assets/cables/openstreetmap.geojson)'
		);
	});
	it('link only to files that exist', () => {
		const files = all.flatMap((text) => [...text.matchAll(/\]\(asset:([^)]+)\)/g)].map((m) => m[1]!));
		expect(files).toContain('licenses.txt');
		for (const file of files) expect(existsSync(`static/${file}`), file).toBe(true);
	});
});
