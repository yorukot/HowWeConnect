import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sources from '#lib/data/sources.json';
import users from '#lib/data/users.json';
import { en } from '#lib/i18n/locales/en/index.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { InfoBlock } from '#lib/i18n/types.ts';
import { apportion } from '#lib/stats/apportion.ts';
import { infoParams } from '#lib/ui/values.ts';

interface RawRecord {
	id: string;
	source: string;
	value: string | number | null;
	status?: string;
	group?: string | null;
}
const raw = new Map(
	['connected', 'bots']
		.flatMap(
			(name) =>
				(JSON.parse(readFileSync(`data/raw/machines/${name}.json`, 'utf8')) as { records: RawRecord[] })
					.records
		)
		.map((r) => [r.id, r])
);
const printed = (id: string) => Number(String(raw.get(id)!.value).replace(/around|[\s,]/g, ''));

type Key = keyof typeof users.distributions;
interface Row {
	record: string | null;
	source: string | null;
	amount: { value: number; scale: number; digits: number } | null;
}
const KEYS = Object.keys(users.distributions) as Key[];
const shares = (key: Key) => users.distributions[key].shares as [string, number][];
const rows = (key: Key) => users.distributions[key].rows as Record<string, Row>;
const share = (key: Key, id: string) => shares(key).find(([i]) => i === id)![1];
const units = (key: Key) => {
	const { digits, units: total } = users.distributions[key];
	const { portions } = apportion(
		shares(key).map(([id, s]) => ({ id, share: s })),
		total,
		{ precision: 10 ** -digits }
	);
	return Object.fromEntries(portions.map((p) => [p.id, p.units]));
};

describe('who is using it', () => {
	it.each(KEYS)('%s adds up to 100 percent within its rounding', (key) => {
		const { digits } = users.distributions[key];
		const sum = shares(key).reduce((total, [, s]) => total + s, 0);
		expect(Math.abs(sum - 100)).toBeLessThanOrEqual((shares(key).length * 10 ** -digits) / 2 + 1e-9);
		expect(Object.keys(rows(key))).toEqual(shares(key).map(([id]) => id));
	});
	it('keeps percentages as they are printed', () => {
		for (const key of KEYS)
			for (const [id, row] of Object.entries(rows(key)))
				if (row.record && !row.amount) expect(share(key, id), row.record).toBe(printed(row.record));
		expect(shares('page-requests').reduce((sum, [, s]) => sum + s, 0)).toBeCloseTo(100.1, 8);
	});
	it('computes the other shares from published amounts', () => {
		expect(share('mobile-connections', 'machines')).toBeCloseTo((5.0 / (9.04 + 5.0)) * 100, 8);
		expect(share('belgium-sims', 'machines')).toBeCloseTo((8.54 / (8.54 + 12.71)) * 100, 8);
		expect(share('belgium-data', 'machines')).toBeCloseTo((3.72 / (3.72 + 1318)) * 100, 8);
		for (const key of KEYS)
			for (const row of Object.values(rows(key)))
				if (row.record && row.amount) {
					const { value, scale } = row.amount;
					// Ericsson prints 9,040 million; the site says 9.04 billion.
					const factor = row.record === 'mobile-subscriptions-2026' ? 1000 : 1;
					expect((value / scale) * factor, row.record).toBeCloseTo(printed(row.record), 8);
				}
	});
	it('marks what no source prints as the rest', () => {
		const rest = KEYS.flatMap((key) =>
			Object.entries(rows(key)).flatMap(([id, row]) => (row.record ? [] : [`${key} ${id}`]))
		);
		expect(rest).toEqual(['people-online offline', 'all-requests people']);
	});
	it('never carries a record from one total into another', () => {
		const used = KEYS.flatMap((key) => Object.values(rows(key)).flatMap((r) => r.record ?? []));
		expect(new Set(used).size).toBe(used.length);
		const groups = new Set(Object.values(rows('page-requests')).map((r) => raw.get(r.record!)!.group));
		expect([...groups]).toEqual(['cf-2025-html']);
	});
	it('tells estimates from measurements and names the sources', () => {
		for (const key of KEYS) {
			const d = users.distributions[key];
			expect(sources).toHaveProperty(d.source);
			for (const row of Object.values(rows(key))) {
				if (!row.record) continue;
				const record = raw.get(row.record)!;
				expect(record.status ?? 'measured', row.record).toBe(d.kind);
				expect(row.source).toBe(record.source);
				expect(sources).toHaveProperty(record.source);
			}
		}
		const estimates = KEYS.filter((key) => users.distributions[key].kind === 'estimate');
		expect(estimates).toEqual(['people-online', 'mobile-connections']);
	});
});

describe('people, drives and blocks', () => {
	it.each([
		['people-online', { online: 76, offline: 24 }],
		['mobile-connections', { personal: 64, machines: 36 }],
		['belgium-sims', { machines: 40, personal: 60 }],
		['belgium-data', { machines: 3, personal: 997 }],
		['page-requests', { people: 43, 'other-bots': 48, googlebot: 5, 'ai-bots': 4 }],
		['all-requests', { machines: 30, people: 70 }],
		['crawler-purpose', { training: 80, search: 18, 'user-action': 2 }]
	] as const)('%s fills the units that the story names', (key, expected) => {
		expect(units(key)).toEqual(expected);
	});
	it('uses small blocks only where a drive would be too coarse', () => {
		const fine = KEYS.filter((key) => users.distributions[key].units !== 100);
		expect(fine).toEqual(['belgium-data']);
		expect(share('belgium-data', 'machines')).toBeLessThan(0.5);
	});
});

describe('notes', () => {
	const t = new Translator('en', 'ltr', en);
	const params = infoParams(t);
	const blocks = t.info.flatMap((s) => s.blocks as readonly InfoBlock[]);
	it('have a part for every step', () => {
		const ids = [...t.info.map((s) => s.id), ...blocks.flatMap((b) => ('h' in b && b.id ? [b.id] : []))];
		expect(new Set(ids).size).toBe(ids.length);
		for (const id of ['users', 'users-people', 'users-connections', 'users-pages', 'users-crawlers'])
			expect(ids).toContain(id);
	});
	it('have no placeholder in a heading, where none is filled in', () => {
		for (const b of blocks) if ('h' in b) expect(b.h).not.toMatch(/\{\w+\}/);
	});
	it('show the numbers of the data file', () => {
		const tableRows = blocks.flatMap((b) =>
			'table' in b ? b.table.map((r) => r.map((c) => interpolate(c, params))) : []
		);
		expect(tableRows).toContainEqual(['SIM cards in machines', '8.54 million, 40%']);
		expect(tableRows).toContainEqual(['Data of machines', '3.72 million GB, 0.28%']);
		expect(tableRows).toContainEqual([
			'Machines among mobile connections, world',
			'5.0 ÷ (9.04 + 5.0) billion = 36%'
		]);
		expect(tableRows).toContainEqual(['Machines in requests for web pages', '47.9% + 4.5% + 4.2% = 56.6%']);
		expect(tableRows).toContainEqual(['Because someone asked', '2%']);
	});
	it('mention every row of every total', () => {
		const text = JSON.stringify(blocks);
		const pascal = (id: string) => id.replace(/(?:^|-)(\w)/g, (_, c: string) => c.toUpperCase());
		const unused = KEYS.flatMap((key) =>
			shares(key).flatMap(([id]) => {
				const name = `{users${pascal(key)}${pascal(id)}}`;
				return text.includes(name) ? [] : [name];
			})
		);
		// 64 % follows from the 36 % beside it.
		expect(unused).toEqual(['{usersMobileConnectionsPersonal}']);
		for (const id of Object.keys(users.context)) expect(text, id).toContain(`{users${pascal(id)}}`);
	});
	it('format numbers for the locale', () => {
		const german = infoParams(new Translator('de', 'ltr', en));
		expect(german.usersPeopleOnline).toBe('6,3');
		expect(german.usersBelgiumDataPersonalAmount).toBe('1.318');
		expect(german.usersBelgiumDataMachines).toBe('0,28 %');
	});
});
