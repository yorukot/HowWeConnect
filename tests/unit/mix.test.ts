import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sources from '#lib/data/sources.json';
import mix from '#lib/data/traffic-mix.json';
import { en } from '#lib/i18n/locales/en/index.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { InfoBlock } from '#lib/i18n/types.ts';
import { apportion } from '#lib/stats/apportion.ts';
import { infoParams } from '#lib/ui/values.ts';

interface RawRow {
	id: string;
	share: string;
	perSubscriberMB: number;
}
interface RawTable {
	id: string;
	reference: string;
	rows: RawRow[];
}
const raw = <T>(name: string) => JSON.parse(readFileSync(`data/raw/traffic-mix/${name}.json`, 'utf8')) as T;
const tables = new Map(raw<{ tables: RawTable[] }>('sandvine-gipr-2024').tables.map((t) => [t.id, t]));
const ownership = raw<{ id: string; parentId: string | null }[]>('ownership');

type Key = keyof typeof mix.distributions;
const KEYS = Object.keys(mix.distributions) as Key[];
const RAW: Record<Key, string> = {
	'content-mobile': 'content-mobile-downstream',
	'apps-mobile': 'application-mobile-downstream',
	'apps-fixed': 'application-fixed-downstream'
};
const TOTAL_MB: Record<Key, number> = { 'content-mobile': 1575, 'apps-mobile': 1575, 'apps-fixed': 14_500 };
const shares = (key: Key) => mix.distributions[key].shares as [string, number][];
const share = (key: Key, id: string) => shares(key).find(([i]) => i === id)![1];

describe('shares of downloads', () => {
	it.each(KEYS)('%s adds up to 100 percent, with the rest last', (key) => {
		expect(shares(key).reduce((sum, [, s]) => sum + s, 0)).toBeCloseTo(100, 8);
		expect(shares(key).at(-1)![0]).toBe(mix.residual);
		expect(new Set(shares(key).map(([id]) => id)).size).toBe(shares(key).length);
	});
	it.each(KEYS)('%s is the printed volume over all downloads', (key) => {
		const rows = new Map(tables.get(RAW[key])!.rows.map((r) => [r.id, r]));
		const listed = shares(key).filter(([id]) => id !== mix.residual);
		for (const [id, s] of listed)
			expect(s, id).toBeCloseTo((rows.get(id)!.perSubscriberMB / TOTAL_MB[key]) * 100, 8);
		const rest = TOTAL_MB[key] - listed.reduce((sum, [id]) => sum + rows.get(id)!.perSubscriberMB, 0);
		expect(share(key, mix.residual)).toBeCloseTo((rest / TOTAL_MB[key]) * 100, 8);
	});
	it('uses the total of each network, in the unit it is known in', () => {
		expect(mix.distributions['apps-mobile'].total).toMatchObject({ value: 1575, unit: 'megabyte' });
		expect(mix.distributions['apps-fixed'].total).toMatchObject({ value: 14.5, unit: 'gigabyte' });
		expect(mix.distributions['content-mobile'].total).toEqual(mix.distributions['apps-mobile'].total);
		const added = tables.get('category-mobile-downstream')!.rows.reduce((n, r) => n + r.perSubscriberMB, 0);
		expect(Math.round(added)).toBe(1575);
	});
	it('agrees with the printed percentages of content, and not with those of applications', () => {
		const printed = (key: Key) =>
			Object.entries(mix.distributions[key].volumes).flatMap(([id, v]) =>
				v.printedShare === null ? [] : [[id, Number(v.printedShare)] as const]
			);
		for (const [id, p] of printed('content-mobile'))
			expect(Math.round(share('content-mobile', id)), id).toBe(p);
		for (const key of ['apps-mobile', 'apps-fixed'] as const)
			for (const [id, p] of printed(key)) expect(share(key, id), id).toBeLessThan(p);
	});
	it('drops no row without counting it in the rest', () => {
		for (const key of KEYS) {
			const shown = new Set(shares(key).map(([id]) => id));
			const missing = tables.get(RAW[key])!.rows.filter((r) => !shown.has(r.id));
			expect(missing.map((r) => r.id)).toEqual(
				key === 'content-mobile' ? ['machine-to-machine', 'ar-vr'] : []
			);
			for (const r of missing) expect(r.perSubscriberMB / TOTAL_MB[key]).toBeLessThan(0.0001);
		}
		expect(mix.distributions['content-mobile'].volumes.other.printedShare).toBeNull();
	});
	it('names its source and table', () => {
		for (const key of KEYS) {
			expect(sources).toHaveProperty(mix.distributions[key].source);
			expect(mix.distributions[key].table).toBe(tables.get(RAW[key])!.reference);
		}
	});
});

describe('owners', () => {
	const owners: Record<string, string> = mix.owners;
	const apps = new Set([...shares('apps-mobile'), ...shares('apps-fixed')].map(([id]) => id));
	it('follow the ownership records', () => {
		for (const app of apps) {
			if (app === mix.residual) continue;
			const record = ownership.find((r) => r.id === app);
			expect(record, app).toBeDefined();
			expect(owners[app] ?? null, app).toBe(record!.parentId);
		}
		expect(Object.keys(owners).every((id) => apps.has(id))).toBe(true);
	});
	it('are not invented for collective or unnamed groups', () => {
		expect(owners).not.toHaveProperty('operator-content');
		expect(owners).not.toHaveProperty(mix.residual);
	});
	it('have names, as their applications do', () => {
		for (const [app, company] of Object.entries(owners)) {
			expect(mix.names, app).toHaveProperty(app);
			expect(mix.names, company).toHaveProperty(company);
		}
	});
	it('add up to the stated company shares', () => {
		const sums = new Map<string, number>();
		for (const [id, s] of shares('apps-mobile'))
			if (owners[id]) sums.set(owners[id], (sums.get(owners[id]) ?? 0) + s);
		const largest = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 3);
		expect(largest.map(([id]) => id)).toEqual(['meta', 'alphabet', 'bytedance']);
		for (const id of ['meta', 'alphabet', 'bytedance'] as const)
			expect(mix.figures[id].share).toBeCloseTo(sums.get(id)!, 8);
		expect(mix.figures['top-companies'].share).toBeCloseTo(
			largest.reduce((sum, [, s]) => sum + s, 0),
			8
		);
	});
});

describe('figures of the story', () => {
	it('are the sums of their rows', () => {
		for (const [id, figure] of Object.entries(mix.figures))
			expect(
				figure.rows.reduce((sum, row) => sum + share(figure.distribution as Key, row), 0),
				id
			).toBeCloseTo(figure.share, 8);
	});
	it('read as the text says', () => {
		const shown = Object.fromEntries(
			Object.entries(mix.figures).map(([id, f]) => [id, f.share.toFixed(f.digits)])
		);
		expect(shown).toEqual({
			streaming: '64',
			'on-demand': '57',
			live: '7',
			messaging: '2',
			'top-apps': '38.5',
			meta: '19.4',
			alphabet: '14.8',
			bytedance: '11.1',
			'top-companies': '45.3',
			'netflix-mobile': '5',
			'netflix-fixed': '10',
			'social-mobile': '34',
			'social-fixed': '17'
		});
	});
});

describe('a hundred drives', () => {
	const drives = (key: Key) => {
		const { portions } = apportion(
			shares(key).map(([id, s]) => ({ id, share: s })),
			100,
			{ residual: mix.residual }
		);
		return Object.fromEntries(portions.map((p) => [p.id, p.units]));
	};
	it.each(KEYS)('%s uses all of them and loses no group', (key) => {
		const counts = Object.values(drives(key));
		expect(counts.reduce((a, b) => a + b, 0)).toBe(100);
		expect(Math.min(...counts)).toBeGreaterThan(0);
	});
	it('gives streaming 64 of them', () => {
		const counts = drives('content-mobile');
		expect(counts['on-demand-streaming']).toBe(57);
		expect(counts['live-streaming']).toBe(7);
	});
	it('gives Disney+ one, the example in the notes', () => {
		expect(drives('apps-mobile')['disney-plus']).toBe(1);
		expect(share('apps-mobile', 'disney-plus').toFixed(1)).toBe('1.6');
	});
});

describe('notes', () => {
	const t = new Translator('en', 'ltr', en);
	const params = infoParams(t);
	const blocks = t.info.flatMap((s) => s.blocks as readonly InfoBlock[]);
	it('have a part for every step', () => {
		const ids = [...t.info.map((s) => s.id), ...blocks.flatMap((b) => ('h' in b && b.id ? [b.id] : []))];
		expect(new Set(ids).size).toBe(ids.length);
		for (const id of ['online', 'online-streaming', 'online-apps', 'online-companies', 'online-networks'])
			expect(ids).toContain(id);
	});
	it('show every row with its volume', () => {
		const rows = blocks.flatMap((b) =>
			'table' in b ? b.table.map((r) => r.map((c) => interpolate(c, params))) : []
		);
		expect(rows).toContainEqual(['YouTube', '233 MB, 14.8% (printed 21%)']);
		expect(rows).toContainEqual(['YouTube', '1.9 GB, 13% (printed 16%)']);
		expect(rows).toContainEqual(['Live streaming', '107 MB, 6.8% (printed 7%)']);
		expect(rows).toContainEqual(['All other apps', '6.0 GB, 41%']);
		const text = JSON.stringify(blocks);
		for (const key of KEYS) {
			const group = key === 'content-mobile' ? 'content' : mix.distributions[key].network;
			for (const [id] of shares(key)) {
				const name = id.replace(/(?:^|-)(\w)/g, (_, c: string) => c.toUpperCase());
				expect(text, `${key} ${id}`).toContain(`{${group}${name}Volume}, {${group}${name}}`);
			}
		}
	});
	it('format numbers for the locale', () => {
		const german = infoParams(new Translator('de', 'ltr', en));
		expect(german.mobileTotal).toBe('1.575 MB');
		expect(german.figureTopApps).toBe('38,5 %');
	});
	it('cite only sources on record', () => {
		const cited = [...JSON.stringify(t.info).matchAll(/\]\(source:([a-z0-9-]+)\)/g)].map((m) => m[1]!);
		expect(cited.length).toBeGreaterThan(10);
		for (const id of cited) expect(sources, id).toHaveProperty(id);
		for (const b of blocks)
			if ('sources' in b) for (const id of b.sources) expect(sources, id).toHaveProperty(id);
	});
});
