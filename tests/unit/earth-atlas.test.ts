import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { ADOPTION_YEARS, ATLAS_LAYERS, type AtlasLayerId, type Regions } from '#lib/divide/atlas.ts';
import {
	adoptionOf,
	between,
	COUNTRY,
	COUNTRY_LAYERS,
	COUNTRY_SET,
	type CountryLayer,
	facePose,
	groundAt,
	METRICS,
	type Profile,
	PROFILE_LAYERS,
	readCountry,
	regionAt,
	setRegions,
	VERSUS,
	YEAR
} from '#lib/earth/atlas.ts';
import { BARE, HOME } from '#lib/earth/home.ts';
import {
	initialLayers,
	layerChoices,
	layersSeen,
	packsOf,
	paintLayers,
	type Picture,
	readChoices,
	switching
} from '#lib/earth/layers.ts';
import { Director } from '#lib/engine/director.ts';
import { View } from '#lib/engine/view.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { searchRegions, valueText, whenText } from '#lib/ui/atlas-text.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { geoToUnit } from '#lib/world/math.ts';

const FOLDER = 'static/data/divide/atlas';
const json = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T;
const layer = (id: string) => json<CountryLayer>(`${FOLDER}/${id}.json`);
const regions = json<Regions>(`${FOLDER}/regions.json`);
const profile = json<Profile>(`${FOLDER}/profile.json`);
const keys = regions.regions.map((r) => r.key);
const numberOf = (key: string) => keys.indexOf(key) + 1;
const english = new Translator('en', 'ltr', en);
const picture = (): Picture => ({ world: { ...BARE }, layers: {} });

/** A table of the research, split by commas outside quotes. */
function table(path: string): Record<string, string>[] {
	const [head, ...lines] = readFileSync(path, 'utf8').trim().split('\n');
	const split = (line: string) => {
		const cells: string[] = [];
		let cell = '';
		let quoted = false;
		for (const c of line) {
			if (c === '"') quoted = !quoted;
			else if (c === ',' && !quoted) [cells[cells.length], cell] = [cell, ''];
			else cell += c;
		}
		return [...cells, cell];
	};
	const names = split(head!);
	return lines.map((line) => Object.fromEntries(split(line).map((v, i) => [names[i]!, v])));
}

afterEach(() => setRegions(null));

describe('the layers of the Internet Atlas', () => {
	const years = Array.from(
		{ length: ADOPTION_YEARS[1] - ADOPTION_YEARS[0] + 1 },
		(_, i) => ADOPTION_YEARS[0] + i
	);
	const all = [...ATLAS_LAYERS, ...years.map((y) => adoptionOf(y))];

	it('are each a file of the atlas with a value and a state for every region, and their text', () => {
		const ui = english.ui.bind(english) as (key: string) => string;
		for (const id of all) {
			const data = layer(id);
			expect(data.id, id).toBe(id);
			expect(Object.keys(data.states).sort(), id).toEqual([...keys].sort());
			for (const key of keys) {
				// A colour of the scale only for a measured value; nothing missing is ever zero.
				if (data.states[key] === 'measured') expect(typeof data.values[key], `${id} ${key}`).toBe('number');
				else if (!id.startsWith('speed-') && id !== 'ipv6')
					expect(data.values[key], `${id} ${key}`).toBeNull();
			}
			for (const k of ['title', 'unit', 'few', 'none'] as const)
				expect(ui(data.legend[k]), `${id} ${k}`).not.toBe('');
			expect(data.license, id).toBeTruthy();
			expect(data.derivedFrom, id).toContain('natural-earth-admin0-50m');
		}
	});
	it('offer every layer of the atlas in one set of colourings, none at first', () => {
		expect(COUNTRY_LAYERS.map((l) => l.id).sort()).toEqual([...ATLAS_LAYERS].sort());
		expect(COUNTRY_LAYERS.every((l) => l.set === COUNTRY_SET && l.kind === 'colouring' && !l.initial)).toBe(
			true
		);
		expect(initialLayers()).toMatchObject({ atlas: 0, country: 0, versus: 0, year: 0 });
		const ids = layerChoices().map((c) => c.id);
		expect(new Set(ids).size).toBe(ids.length);
	});
	it('show Internet use only where a value was published, with its year, never an interpolated one', () => {
		const rows = table('data/processed/part-08/adoption/country-year.csv');
		const latest = layer('adoption');
		const published = new Map<string, Record<string, string>>();
		for (const r of rows) if (r.flag === 'published' && r.share) published.set(`${r.iso3} ${r.year}`, r);
		for (const year of years) {
			const data = layer(adoptionOf(year));
			for (const key of keys) {
				const row = published.get(`${key} ${year}`);
				if (key === 'TWN') continue;
				if (row) expect(data.values[key], `${key} ${year}`).toBe(Number(row.share));
				else expect(data.states[key], `${key} ${year}`).toBe('none');
			}
		}
		for (const key of keys) {
			if (key === 'TWN' || latest.states[key] !== 'measured') continue;
			const year = latest.years![key]!;
			expect(published.get(`${key} ${year}`)?.share, key).toBe(String(latest.values[key]));
			// No later year has a published value.
			for (let y = year + 1; y <= 2025; y++) expect(published.has(`${key} ${y}`), `${key} ${y}`).toBe(false);
		}
		// Interpolated years stay empty: Aruba has none published between 1990 and 1996.
		expect(rows.find((r) => r.iso3 === 'ABW' && r.year === '1993')?.flag).toBe('interpolated');
		expect(layer(adoptionOf(1993)).states.ABW).toBe('none');
	});
	it('take Taiwan from its own survey, marked as not an ITU value', () => {
		const moda = table('data/processed/part-08/adoption/taiwan-moda.csv');
		const latest = moda.at(-1)!;
		const data = layer('adoption');
		expect(data.values.TWN).toBe(Number(latest.used_last_3_months_pct));
		expect(data.years!.TWN).toBe(Number(latest.year));
		expect(data.marks).toEqual({ TWN: 'atlas.adoption.taiwan' });
		expect(english.ui('atlas.adoption.taiwan')).toMatch(/MODA.*12.*not an ITU value/);
		// A year without a survey has no value for Taiwan.
		expect(layer(adoptionOf(2021)).states.TWN).toBe('none');
		expect(layer(adoptionOf(2022)).values.TWN).toBe(
			Number(moda.find((r) => r.year === '2022')!.used_last_3_months_pct)
		);
	});
	it('show coverage as the table has it, with the year of each country', () => {
		const rows = table('data/processed/part-08/divide/country-coverage.csv');
		for (const g of ['3g', '4g']) {
			const data = layer(`coverage-${g}`);
			for (const key of keys) {
				const row = rows.find((r) => r.iso3 === key);
				const cell = row?.[`covered_${g}_pct`];
				if (cell)
					expect([data.values[key], data.years![key]], key).toEqual([Number(cell), Number(row!.year)]);
				else expect(data.states[key], key).toBe('none');
			}
		}
	});
	it('give no IPv4 per person where addresses belong to companies registered there, and say so', () => {
		const data = layer('ipv4-per-person');
		for (const key of ['SYC', 'MUS']) {
			expect([data.states[key], data.values[key]], key).toEqual(['few', null]);
			expect(data.notes![key]).toBe('atlas.ipv4.elsewhere');
			expect(data.counts![key]).toBeGreaterThan(1e6);
		}
		expect(data.values.USA).toBeCloseTo(4.6, 1);
		expect(english.ui('atlas.ipv4.note')).toMatch(/registered, not where they are used/);
	});
});

describe('a colouring on the globe', () => {
	it('draws its layer of the atlas, and outlines the countries picked out', () => {
		setRegions(regions);
		const adoption = COUNTRY_LAYERS.find((l) => l.id === 'adoption')!;
		const [set, value] = switching(adoption, true);
		const state = { ...initialLayers(), [set]: value, [COUNTRY]: numberOf('TWN'), [VERSUS]: numberOf('JPN') };
		expect(packsOf(state)).toContain('divide-atlas');
		let atlas = paintLayers(picture(), state, 0).layers.divide!.atlas;
		expect(atlas).toMatchObject({ presence: 1, layer: 'adoption', highlight: ['TWN', 'JPN'], legend: 0 });
		expect(atlas.focus).toBeGreaterThan(0.3);
		atlas = paintLayers(picture(), { ...state, [YEAR]: 2003, [VERSUS]: 0 }, 0).layers.divide!.atlas;
		expect(atlas).toMatchObject({ layer: 'adoption-2003', highlight: ['TWN'] });
		// Nothing picked out: no country steps back.
		atlas = paintLayers(picture(), { ...state, [COUNTRY]: 0, [VERSUS]: 0 }, 0).layers.divide!.atlas;
		expect([atlas.focus, atlas.highlight]).toEqual([0, undefined]);
	});
	it('is seen again in a picture of the tour that shows the layer, a year of Internet use as Internet use', () => {
		const seen = (layerId: AtlasLayerId) => {
			const q = picture();
			paintLayers(q, { ...initialLayers(), atlas: 1 }, 0);
			q.layers.divide!.atlas.layer = layerId;
			return layersSeen(q);
		};
		expect(seen('ipv6').atlas).toBe(COUNTRY_LAYERS.findIndex((l) => l.id === 'ipv6') + 1);
		expect(seen('adoption-2010').atlas).toBe(1);
	});
	it('is remembered by the director with the countries picked out', () => {
		setRegions(regions);
		const d = new Director(1440, 900);
		d.choose('atlas', 1);
		d.choose(COUNTRY, numberOf('BRA'));
		for (let i = 0; i < 4000 && d.flying; i++) d.advance(1 / 30);
		expect(d.layers.divide.atlas).toMatchObject({ layer: 'adoption', highlight: ['BRA'] });
		d.open('metro');
		for (let i = 0; i < 4000 && d.flying; i++) d.advance(1 / 30);
		d.visit('earth');
		expect(d.view?.id).toBe(HOME);
		expect(
			readChoices(
				Object.entries(d.choices)
					.map(([k, v]) => `${k}:${v}`)
					.join(' ')
			)
		).toMatchObject({
			atlas: 1,
			country: numberOf('BRA')
		});
	});
	it('is what the countries of the menu open, by Internet use unless another coloring was on', () => {
		// What `Experience.exploreCountries` asks of the director.
		const countries = (on: Record<string, number>) => (on.atlas ? on : { ...on, atlas: 1 });
		const d = new Director(1440, 900);
		d.open('metro');
		for (let i = 0; i < 4000 && d.flying; i++) d.advance(1 / 30);
		d.visitHome(countries);
		expect(d.view?.id).toBe(HOME);
		expect(d.choices).toMatchObject({ atlas: 1, cables: 1 });
		for (let i = 0; i < 4000 && d.flying; i++) d.advance(1 / 30);
		expect(d.layers.divide.atlas.layer).toBe('adoption');
		expect(d.layers.divide.atlas.presence).toBeCloseTo(1);
		const ipv6 = COUNTRY_LAYERS.findIndex((l) => l.id === 'ipv6') + 1;
		d.choose('atlas', ipv6);
		d.open('metro');
		d.visitHome(countries);
		expect(d.choices.atlas).toBe(ipv6);
	});
});

describe('picking a country', () => {
	it('finds the ground under a point of the window, as the view projects it', () => {
		const view = new View();
		Object.assign(view, { width: 1440, height: 900 });
		view.update({ ...facePose(makeFrame(1440, 900), { dist: 2.2e7 }, 23.7, 121) });
		const out = new Vector3();
		for (const [lat, lon] of [
			[23.7, 121],
			[35, 139],
			[10, 100],
			[-5, 120]
		] as const) {
			view.project(geoToUnit(lat, lon).multiplyScalar(EARTH_RADIUS), out);
			const ground = groundAt(view, out.x, out.y)!;
			expect(ground.lat).toBeCloseTo(lat, 4);
			expect(ground.lon).toBeCloseTo(lon, 4);
		}
		// Beside the globe there is no ground.
		expect(groundAt(view, 2, 2)).toBeNull();
	});
	it('reads the region of a cell, or the nearest one within reach', () => {
		const ids = new Uint8Array(8 * 4);
		ids[1 * 8 + 6] = 7;
		const raster = { width: 8, height: 4, ids };
		// Cell (6, 1): 90° to 135° E, 0° to 45° N.
		expect(regionAt(raster, 20, 100)).toBe(7);
		expect(regionAt(raster, 20, 150, 0)).toBe(0);
		expect(regionAt(raster, 20, 150, 1)).toBe(7);
		expect(regionAt(raster, -60, -170, 2)).toBe(0);
	});
	it('turns the globe to a country beside its column, and to the middle of two', () => {
		const wide = facePose(makeFrame(1440, 900), { dist: 2e7 }, 23.7, 121);
		expect(wide.shiftX).toBeGreaterThan(0.05);
		expect(wide.dist).toBe(2e7);
		const tall = facePose(makeFrame(390, 844), { dist: 2e7 }, 23.7, 121);
		expect(tall.shiftY).toBeGreaterThan(0.1);
		const [lat, lon] = between([0, 170], [0, -170]);
		expect([lat, Math.abs(lon)].map((v) => Math.round(v))).toEqual([0, 180]);
		expect(profile.centres.TWN![0]).toBeCloseTo(23.7, 0);
	});
});

describe('the profile of a country', () => {
	const layers = new Map(PROFILE_LAYERS.map((id) => [id, layer(id)] as const));
	const read = (key: string) =>
		Object.fromEntries(readCountry(key, layers, profile).map((r) => [r.metric, r]));

	it('says a few things first and the rest on demand, each with its year or period', () => {
		expect(METRICS.filter((m) => 'first' in m).map((m) => m.id)).toEqual([
			'population',
			'adoption',
			'speed-fixed-download',
			'speed-mobile-download',
			'ipv6'
		]);
		const twn = read('TWN');
		expect(twn.population).toMatchObject({ value: 23011292, when: 2026 });
		expect(twn.adoption).toMatchObject({ mark: 'atlas.adoption.taiwan', when: 2025 });
		expect(twn['speed-fixed-download']).toMatchObject({ when: '2026-Q3' });
		expect(twn.ipv6!.when).toBe('2026-10-17/2026-11-15');
		for (const r of Object.values(twn)) if (r.value !== null) expect(r.when, r.metric).not.toBeNull();
	});
	it('says why a value is missing, and never gives a number in its place', () => {
		const rus = read('RUS');
		expect(rus['speed-fixed-download']).toMatchObject({ value: null, missing: 'atlas.none' });
		const syc = read('SYC');
		expect(syc['ipv4-per-person']).toMatchObject({ value: null, missing: 'atlas.ipv4.elsewhere' });
		expect(syc['ipv4-count']!.value).toBeGreaterThan(1e6);
		expect(read('FRA')['working-time']).toMatchObject({ value: null, missing: 'atlas.working.none' });
		expect(read('IND')['working-time']!.value).toBeGreaterThan(60);
	});
	it('writes values, years and periods as the locale does', () => {
		expect(valueText(english, { value: 89.9, unit: 'percent' })).toBe('89.9%');
		expect(valueText(english, { value: 260.4, unit: 'megabits' })).toBe('260 Mbps');
		expect(valueText(english, { value: 23011292, unit: 'people' })).toBe('23 million');
		expect(valueText(english, { value: 97, unit: 'minutes' })).toBe('97 min');
		expect(valueText(english, { value: 1019, unit: 'minutes' })).toBe('17.0 hr');
		expect(whenText(english, '2026-Q3')).toBe('Q3 2026');
		expect(whenText(english, 2024)).toBe('2024');
		expect(whenText(english, '2026-10-17/2026-11-15')).toMatch(/Oct 17.*Nov 15, 2026/);
		expect(whenText(english, '1990/2025')).toBe('1990–2025');
	});
	it('finds countries by their name, Natural Earth’s or their code', () => {
		const rows = regions.regions.map((region) => ({
			name: english.format.region(region.iso2 ?? 'ZZ'),
			region
		}));
		expect(searchRegions(rows, 'taiw', 'en')[0]!.region.key).toBe('TWN');
		expect(searchRegions(rows, 'côte', 'en').map((r) => r.region.key)).toContain('CIV');
		expect(searchRegions(rows, 'USA', 'en')[0]!.region.key).toBe('USA');
	});
});
