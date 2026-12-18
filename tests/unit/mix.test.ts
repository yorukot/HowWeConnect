import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import mix from '../../data/processed/traffic-mix.json';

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
			expect(mix.distributions[key].source).toBe('sandvine-gipr-2024-traffic-mix');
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

describe('archived traffic mix', () => {
	it('are the sums of their rows', () => {
		for (const [id, figure] of Object.entries(mix.figures))
			expect(
				figure.rows.reduce((sum, row) => sum + share(figure.distribution as Key, row), 0),
				id
			).toBeCloseTo(figure.share, 8);
	});
	it('round to the archived percentages', () => {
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
