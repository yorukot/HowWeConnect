import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import speed from '#lib/data/divide-speed.json';
import {
	ATLAS_LAYERS,
	ATLAS_STILL,
	type Atlas,
	type AtlasLayer,
	blendAtlas,
	classOf,
	legendOf,
	placeOf,
	readingOf
} from '#lib/divide/atlas.ts';

const FOLDER = 'static/data/divide/atlas';
const PERF = 'data/processed/part-08/performance';
const json = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T;
const speedLayers = ATLAS_LAYERS.filter((id) => id.startsWith('speed-'));
const layer = (id: string) => json<AtlasLayer>(`${FOLDER}/${id}.json`);
const regions = json<{ sizes: [number, number][]; regions: { key: string; iso2: string | null; name: string }[] }>(
	`${FOLDER}/regions.json`
);

/** The rows of the research table: country, metric, statistic, value, status. */
const rows = (() => {
	const [head, ...lines] = readFileSync(`${PERF}/countries.csv`, 'utf8').trim().split('\n');
	const names = head!.split(',');
	return lines.map((line) => {
		// Names with commas are quoted; the fields that we need are not.
		const cells: string[] = [];
		let cell = '';
		let quoted = false;
		for (const c of line) {
			if (c === '"') quoted = !quoted;
			else if (c === ',' && !quoted) [cells[cells.length], cell] = [cell, ''];
			else cell += c;
		}
		cells.push(cell);
		return Object.fromEntries(names.map((n, i) => [n, cells[i]!])) as Record<string, string>;
	});
})();

/** What the table says of a key for a layer: its state and its value. */
function expected(id: string, key: string): { state: string; value: number | null } {
	const [, net, metric] = id.split('-');
	const statistic = metric === 'latency' ? 'test_weighted_median_of_tile_means' : 'mean_of_tests';
	const row = rows.find((r) => r.iso3 === key && r.metric === `${net}_${metric}` && r.statistic === statistic);
	if (!row) return { state: 'none', value: null };
	const state = { measured: 'measured', low_sample: 'few', not_covered: 'none', no_data: 'none' }[row.status!]!;
	return { state, value: state === 'none' ? null : Number(row.value) };
}

describe('the shapes of the atlas', () => {
	it('has one region for each key and fits into bytes', () => {
		const keys = regions.regions.map((r) => r.key);
		expect(new Set(keys).size).toBe(keys.length);
		expect(keys.length).toBeLessThan(255);
		expect(regions.sizes).toEqual([
			[2048, 1024],
			[4096, 2048]
		]);
		for (const [w] of regions.sizes) expect(statSync(`${FOLDER}/regions-${w}.webp`).size).toBeLessThan(80_000);
	});
	it('draws what the tables count together as one region, and the rest apart', () => {
		const keys = new Set(regions.regions.map((r) => r.key));
		// Somaliland and Northern Cyprus have no region of their own; Åland and Norfolk Island do.
		for (const k of ['SOL', 'CYN', 'IOA', 'ATC']) expect(keys).not.toContain(k);
		for (const k of ['SOM', 'CYP', 'AUS', 'FRA', 'ALA', 'NFK', 'XKX', 'TWN']) expect(keys).toContain(k);
		// Every key of the tables has a region, but two that are too small for these shapes.
		const tabled = new Set(rows.map((r) => r.iso3!));
		expect([...tabled].filter((k) => !keys.has(k)).sort()).toEqual(['GIB', 'UMI']);
	});
});

describe('the layers of speed', () => {
	it.each(speedLayers)('%s says what the research table says, key by key', (id) => {
		const data = layer(id);
		expect(data.id).toBe(id);
		for (const { key } of regions.regions) {
			const want = expected(id, key);
			expect(data.states[key], `${id} ${key}`).toBe(want.state);
			expect(data.values[key], `${id} ${key}`).toBe(want.value);
		}
		expect(Object.keys(data.values).sort()).toEqual(regions.regions.map((r) => r.key).sort());
	});
	it.each(speedLayers)('%s carries the licence and the attribution of its source', (id) => {
		const data = layer(id);
		const global = json<{ attribution: string }>(`${PERF}/global.json`);
		expect(data.license).toBe('CC BY-NC-SA 4.0');
		expect(data.attribution).toBe(global.attribution);
		expect(data.attribution).toContain('Ookla trademarks used under license and reprinted with permission.');
		expect(data.statistic).toBe(id.endsWith('latency') ? 'test_weighted_median_of_tile_means' : 'mean_of_tests');
		expect(data.period).toBe('2026-Q3');
	});
	it('never gives a colour of the scale to a country without a measured value', () => {
		for (const id of speedLayers) {
			const data = layer(id);
			for (const { key } of regions.regions) {
				const r = readingOf(data, key);
				if (r.state === 'measured') expect(r.colour).toBe(classOf(data.scale, r.value!));
				else expect(r.colour, `${id} ${key}`).toBeNull();
				if (r.state === 'none') expect(r.value).toBeNull();
			}
			// A key that the layer does not know is without data, not slow.
			expect(readingOf(data, 'XXX')).toEqual({ state: 'none', value: null, colour: null });
		}
		// The countries that the release does not cover are without data, whatever their tests were.
		const fixed = layer('speed-fixed-download');
		for (const k of speed.notCovered) expect(fixed.states[k]).toBe('none');
	});
	it('puts the countries into classes that double, on a logarithmic scale', () => {
		const data = layer('speed-fixed-download');
		expect(data.scale.kind).toBe('log');
		expect(data.scale.stops).toEqual([25, 50, 100, 200, 400]);
		const { stops } = data.scale;
		expect(classOf(data.scale, 0)).toBe(0);
		expect(classOf(data.scale, 24.99)).toBe(0);
		expect(classOf(data.scale, 25)).toBe(1);
		expect(classOf(data.scale, 399.99)).toBe(4);
		expect(classOf(data.scale, 400)).toBe(5);
		expect(classOf(data.scale, 1e6)).toBe(5);
		for (let i = 1; i < stops.length; i++) {
			expect(stops[i]).toBe(2 * stops[i - 1]!);
			expect(placeOf(data.scale, stops[i]!) - placeOf(data.scale, stops[i - 1]!)).toBeCloseTo(0.25, 12);
		}
		// The classes hold what the research counts, less Gibraltar (318.8 Mbps), which is too small to draw.
		const counts = [0, 0, 0, 0, 0, 0];
		for (const [k, v] of Object.entries(data.values))
			if (data.states[k] === 'measured') counts[classOf(data.scale, v!)]!++;
		expect(counts).toEqual(speed.classes.fixed.map((n, i) => n - (i === classOf(data.scale, 318.8) ? 1 : 0)));
	});
	it('has one colour more than stops, ordered by lightness, for paper and for the dark', () => {
		const luminance = (hex: string) => {
			const [r, g, b] = [1, 3, 5].map((i) => {
				const c = parseInt(hex.slice(i, i + 2), 16) / 255;
				return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
			});
			return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
		};
		for (const id of speedLayers) {
			const { scale } = layer(id);
			for (const [tone, colours] of Object.entries(scale.colours)) {
				expect(colours.length, `${id} ${tone}`).toBe(scale.stops.length + 1);
				const l = colours.map(luminance);
				for (let i = 1; i < l.length; i++)
					// Darker on paper, lighter in the dark, for larger values.
					expect(tone === 'paper' ? l[i]! < l[i - 1]! : l[i]! > l[i - 1]!, `${id} ${tone} ${i}`).toBe(true);
			}
		}
		const { colourCheck } = speed;
		for (const check of Object.values(colourCheck))
			for (const delta of Object.values(check.leastDeltaE)) expect(delta).toBeGreaterThanOrEqual(9);
	});
	it('gives a legend with its classes and texts', () => {
		const legend = legendOf(layer('speed-fixed-download'));
		expect(legend.classes.map((c) => c.from)).toEqual([null, 25, 50, 100, 200, 400]);
		expect([legend.title, legend.unit, legend.few, legend.none]).toEqual([
			'atlas.speed.fixed.download',
			'unit.megabits',
			'atlas.few',
			'atlas.none'
		]);
	});
});

describe('the state of the atlas', () => {
	it('blends numbers and takes the layers of the end', () => {
		const a: Atlas = { ...ATLAS_STILL };
		const b: Atlas = { ...ATLAS_STILL, presence: 1, layer: 'speed-fixed-download', legend: 1 };
		const half = blendAtlas(a, b, 0.5, { ...ATLAS_STILL });
		expect(half.presence).toBe(0.5);
		expect(half.layer).toBe('speed-fixed-download');
		const back = blendAtlas(b, { ...ATLAS_STILL, layer: undefined }, 1, { ...ATLAS_STILL });
		expect(back.presence).toBe(0);
		expect(back.layer).toBeUndefined();
	});
});
