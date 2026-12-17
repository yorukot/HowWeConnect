import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import data from '#lib/data/divide-cost.json';
import { costCueParams, costInfoParams, costNameParams, duration } from '#lib/divide/cost-values.ts';
import { COST_LAYOUT } from '#lib/ui/layouts/divide-cost.ts';
import { cueParams, infoParams, nameParams } from '#lib/ui/values.ts';
import { MONEY_STILL } from '#lib/divide/money.ts';
import { BAR, barLength, barZ, targetX, WORK } from '#lib/divide/money-layout.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { InfoBlock } from '#lib/i18n/types.ts';
import { COST, COST_TIMES } from '#lib/tour/divide-cost.ts';
import { hub } from '#lib/tour/divide-common.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { fromFloor } from '#lib/stats/floor.ts';
import { cameraPosition, type Pose } from '#lib/world/pose.ts';
import { Vector3 } from 'three';

vi.setConfig({ testTimeout: 60_000 });

const t = new Translator('en', 'ltr', en);
const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];

/** Rows of a CSV file of the research, with quoted fields. */
function csv(path: string): Record<string, string>[] {
	const text = readFileSync(path, 'utf8');
	const rows: string[][] = [];
	let row: string[] = [];
	let field = '';
	let quoted = false;
	for (let i = 0; i < text.length; i++) {
		const c = text[i]!;
		if (quoted) {
			if (c === '"' && text[i + 1] === '"') {
				field += '"';
				i++;
			} else if (c === '"') quoted = false;
			else field += c;
		} else if (c === '"') quoted = true;
		else if (c === ',' || c === '\n') {
			row.push(field);
			field = '';
			if (c === '\n') {
				rows.push(row);
				row = [];
			}
		} else if (c !== '\r') field += c;
	}
	if (field || row.length) rows.push([...row, field]);
	const [head, ...body] = rows;
	return body.map((r) => Object.fromEntries(head!.map((h, k) => [h, r[k] ?? ''])));
}

const PRICING = 'data/processed/part-08/pricing';
const AFFORD = 'data/processed/part-08/affordability';
/** ITU's price tables are not shipped (its terms do not allow it); they are checked where they are kept. */
const ITU = '.work/part-08/pricing/processed';
const records = new Set(
	readdirSync('data/sources')
		.filter((f) => f.endsWith('.json') && f !== 'manifest.json')
		.flatMap((f) =>
			(JSON.parse(readFileSync(`data/sources/${f}`, 'utf8')) as { id: string }[]).map((r) => r.id)
		)
);

describe('the numbers of "How much does the Internet cost?"', () => {
	it('are those of the USD 10 test', () => {
		const table = csv(`${PRICING}/ten-dollars.csv`);
		for (const c of data.ten) {
			const own = table.filter((r) => r.iso3 === c.iso3);
			const role = (name: string) => own.find((r) => r.role === name);
			const check = (
				offer: (typeof data.ten)[number]['headline'],
				row: Record<string, string> | undefined
			) => {
				if (!row) return expect(offer, c.iso3).toBeNull();
				expect(offer!.gb, c.iso3).toBe(Number(row.role === 'headline' ? row.total_gb : row.data_gb));
				expect(offer!.days, c.iso3).toBe(Number(row.validity_days));
				expect(offer!.price, c.iso3).toBe(Number(row.price_local));
				expect(offer!.usd, c.iso3).toBe(Number(row.price_usd));
			};
			check(c.headline, role('headline'));
			check(c.next, role('next-step'));
			expect(c.largest, c.iso3).toBe(own[0]!.operator_is_itu_reference === 'yes');
			if (c.headline) {
				expect(c.headline.usd).toBeLessThanOrEqual(data.budget.usd);
				expect(c.headline.days).toBeGreaterThanOrEqual(data.rule.minDays);
			}
			if (c.next) expect(c.next.usd).toBeGreaterThan(data.budget.usd);
		}
		expect(data.ten.map((c) => c.iso3)).toEqual([...new Set(table.map((r) => r.iso3))]);
		// Not the largest operator, which the notes must say.
		expect(data.ten.filter((c) => !c.largest).map((c) => c.iso3)).toEqual(['MEX', 'BRA']);
	});
	it('take the exchange rate of one day', () => {
		const fx = csv(`${PRICING}/fx-h10-2026-12-11.csv`);
		expect(Number(fx.find((r) => r.currency === 'USD')!.usd10_in_local)).toBe(data.budget.usd);
		expect(data.budget.rateDate).toBe(fx[0]!.date);
	});
	it('keep fixed-line comparisons grouped by speed in the notes', () => {
		const plans = data.home.filter((h) => h.cap === null);
		expect(new Set(plans.map((h) => h.group)).size).toBe(2);
		expect(plans.every((h) => h.tier)).toBe(true);
		const notes = costInfoParams(t);
		for (const h of data.home) expect(notes[`costHomeTable${h.iso3}`]).toBeTruthy();
	});
	it.skipIf(!existsSync(`${ITU}/itu-baskets.csv`))('take the home connections of ITU as they are', () => {
		const table = csv(`${ITU}/itu-baskets.csv`).filter((r) => r.basket === 'fixed-broadband-5gb');
		for (const h of data.home) {
			const row = table.find((r) => r.iso3 === h.iso3)!;
			expect(h.usd, h.iso3).toBe(Number(row.price_usd));
			expect(h.mbps, h.iso3).toBe(Number(row.fixed_speed_mbps));
			expect(h.group, h.iso3).toBe(row.fixed_comparability_group);
		}
		const prices = csv(`${ITU}/itu-baskets.csv`).filter((r) => r.basket === 'mobile-data-5gb' && r.price_usd);
		expect(prices.length).toBe(data.worldMedian.economies);
	});
	it('take the medians of ITU for the monthly income comparison', () => {
		const table = csv(`${AFFORD}/income-groups.csv`);
		const names = ['High-income', 'Upper-middle-income', 'Lower-middle-income', 'Low-income'];
		data.income.groups.forEach((g, i) => {
			const row = table.find(
				(r) => r.basket === 'mobile-data-only-5gb' && r.group === names[i] && r.year === '2026'
			)!;
			expect(g.pct).toBe(Number(row.median_pct_of_monthly_gni_pc));
			expect(g.units).toBe(Number(row.units_of_1000));
		});
		expect(data.income.groups.map((g) => g.units)).toEqual([4, 12, 28, 80]);
		for (const g of data.income.groups) expect(g.units).toBe(Math.round(g.pct * 10));
		expect(data.income.target.pct).toBe(2);
		expect(data.income.ratio.value).toBe(20);
		expect(data.income.ratio.min).toBeLessThan(20);
		expect(data.income.ratio.max).toBeGreaterThan(20);
	});
	it('take the working time of the eight economies', () => {
		const table = csv(`${AFFORD}/working-time.csv`);
		expect(WORK.map((w) => w.iso3).sort()).toEqual(table.map((r) => r.iso3).sort());
		expect(WORK.some((w) => w.iso3 === 'TWN')).toBe(false);
		for (const w of WORK) {
			const row = table.find((r) => r.iso3 === w.iso3)!;
			expect(w.minutes).toBe(Number(row.working_time_minutes));
			expect(Math.abs((w.price / w.wage) * 60 - w.minutes)).toBeLessThan(1);
			// Rounded as said, never by more than half the step.
			expect(Math.abs(w.shown - w.minutes)).toBeLessThanOrEqual(w.minutes < 600 ? 2.5 : 30);
		}
		expect(duration(t, WORK[0]!.shown)).toBe('35 min');
		expect(duration(t, WORK.at(-1)!.shown)).toBe('17 hours');
	});
	it('give every value its sources', () => {
		const owners: { sources: string[] }[] = [
			data.budget,
			data.rule,
			data.worldMedian,
			...data.ten,
			...data.home,
			...data.income.groups,
			data.income.world,
			data.income.ratio,
			data.income.target,
			...data.work
		];
		for (const owner of owners) {
			expect(owner.sources.length).toBeGreaterThan(0);
			for (const id of owner.sources) expect(records, id).toContain(id);
		}
		const panel = t.info.flatMap((s) => s.blocks as readonly InfoBlock[]);
		const listed = new Set(panel.flatMap((b) => ('sources' in b ? b.sources : [])));
		for (const owner of owners) for (const id of owner.sources) expect(listed, id).toContain(id);
	});
});

describe('the steps of "How much does the Internet cost?"', () => {
	const ids = COST.map((s) => s.id);
	it('are in the tour, one after the other', () => {
		const at = SEQUENCE.findIndex((s) => s.id === ids[0]);
		expect(at).toBeGreaterThan(0);
		expect(SEQUENCE.slice(at, at + COST.length).map((s) => s.id)).toEqual(ids);
	});
	it('stop at finished pictures in order, the last at the end', () => {
		for (const step of COST) {
			expect(
				[...step.stops].sort((a, b) => a - b),
				step.id
			).toEqual(step.stops);
			expect(new Set(step.stops).size).toBe(step.stops.length);
			expect(step.stops[0]!).toBeGreaterThan(0);
			expect(step.stops.at(-1), step.id).toBe(step.duration);
		}
	});
	it('show every sentence at a stop, with its text, place and numbers', () => {
		for (const step of COST)
			for (const cue of step.cues) {
				const seen = step.stops.some((s) => s >= cue.from && s < (cue.to ?? Infinity));
				expect(seen, cue.id).toBe(true);
				expect(en.narrative.cues).toHaveProperty([cue.id]);
				expect(COST_LAYOUT).toHaveProperty([cue.id]);
				const { params } = costCueParams(t, cue.id)!;
				// The interface asks `values.ts`, which must hand over the same.
				expect(cueParams(t, cue.id as keyof typeof en.narrative.cues).params, cue.id).toEqual(params);
				const text = interpolate(
					en.narrative.cues[cue.id as keyof typeof en.narrative.cues] as string,
					params
				);
				expect(text, cue.id).not.toMatch(/\{\w+\}|undefined|NaN/);
			}
		const cues = COST.flatMap((s) => s.cues.map((c) => c.id));
		expect(Object.keys(COST_LAYOUT).sort()).toEqual([...cues].sort());
	});
	it('name things with words of the locale and numbers of the data', () => {
		const names = costNameParams(t);
		expect(nameParams(t)).toMatchObject(names);
		for (const step of COST)
			for (const mark of step.marks ?? []) {
				const key = `divide.${mark.id}` as keyof typeof en.ui;
				expect(en.ui, mark.id).toHaveProperty([key]);
				expect(interpolate(en.ui[key] as string, names), mark.id).not.toMatch(/\{\w+\}|undefined|NaN/);
				expect(mark.from).toBeLessThan(mark.to);
			}
		expect(names.costGroupLow).toBe('8%');
		expect(names.costGroupHigh).toBe('0.4%');
		expect(names.costTarget).toBe('2%');
	});
	it('fill every placeholder of the notes', () => {
		const params = costInfoParams(t);
		expect(infoParams(t)).toMatchObject(params);
		const section = t.info.find((s) => s.id === 'divide-cost')!;
		const texts = section.blocks.flatMap((b: InfoBlock) =>
			'p' in b ? [b.p] : 'list' in b ? [...b.list] : 'table' in b ? b.table.flat() : 'h' in b ? [b.h] : []
		);
		for (const text of texts) {
			const filled = interpolate(text, params);
			expect(filled, text).not.toMatch(/\{\w+\}|undefined|NaN/);
			// Values that end a sentence are not set inside another one.
			expect(filled, text).not.toMatch(/\.\)|\.\s*[,;:]|[^.!?]\s+Next:/);
		}
		// Where the budget buys nothing, the table says so and gives the next step.
		for (const c of data.ten) expect(c.headline ?? c.next, c.iso3).toBeTruthy();
		expect(params.costTableSGP).toMatch(/^USD\u00a010: nothing\. Next: 500 GB for /);
		for (const step of COST) {
			const anchors = section.blocks.flatMap((b: InfoBlock) => ('h' in b && b.id ? [b.id] : []));
			expect([section.id, ...anchors]).toContain(step.topic);
		}
	});
	it('compares four independent percentages without a budget or fixed line detour', () => {
		expect(ids).toEqual(['cost-income', 'cost-work']);
		const step = COST[0]!;
		expect(step.stops).toEqual([step.duration]);
		const end = step.compose(step.duration, frames[0]!).divide!.money;
		expect(end).toMatchObject({ bars: 1, target: 1 });
		expect(targetX).toBeCloseTo(BAR.left + barLength(data.income.target.pct));
	});
	it('wind every clock to its own time before the picture stops', () => {
		const { WORK_AT, woundAt, windsTo } = COST_TIMES;
		expect(woundAt(WORK_AT.stop)).toBeGreaterThanOrEqual(Math.max(...WORK.map((w) => w.minutes)));
		for (const w of WORK) expect(windsTo(w.minutes)).toBeLessThan(WORK_AT.stop);
		// Minutes become hours slowly enough to be seen: the shortest takes more than a second.
		expect(windsTo(WORK[0]!.minutes) - WORK_AT.from).toBeGreaterThan(1);
	});
	it('count the economies of the world median as ITU\u2019s country sheet does', () => {
		const m = data.worldMedian;
		expect(m.below + m.at + m.above).toBe(m.economies);
		expect(m.economies).toBe(217);
		expect([m.below, m.at, m.above]).toEqual([106, 3, 108]);
	});
});

const close = (a: Pose, b: Pose) => {
	expect(a.focus.distanceTo(b.focus)).toBeLessThan(1e-3);
	expect(Math.abs(a.dist / b.dist - 1)).toBeLessThan(1e-9);
	expect(Math.abs(a.quat.dot(b.quat))).toBeCloseTo(1, 9);
	expect(a.shiftX).toBeCloseTo(b.shiftX, 9);
	expect(a.shiftY).toBeCloseTo(b.shiftY, 9);
};

describe('the camera and layers of "How much does the Internet cost?"', () => {
	it.each(frames.map((f) => [`${f.width}×${f.height}`, f] as const))(
		'start and end at the hub, %s',
		(_, frame) => {
			const between = hub(frame);
			const first = COST[0]!.compose(0, frame);
			const last = COST.at(-1)!.compose(COST.at(-1)!.duration, frame);
			for (const ends of [first, last]) {
				close(ends.pose, between.pose);
				expect(ends.world).toEqual(between.world);
				expect(ends.space).toEqual(between.space);
				expect(ends.ocean).toEqual(between.ocean);
				expect(ends.remote).toEqual(between.remote);
				expect(ends.divide?.money.presence).toBe(0);
			}
			expect(last.divide?.money).toEqual(MONEY_STILL);
		}
	);
	it.each(frames.map((f) => [`${f.width}×${f.height}`, f] as const))(
		'hand over without a jump, %s',
		(_, frame) => {
			for (let i = 1; i < COST.length; i++) {
				const a = COST[i - 1]!.compose(COST[i - 1]!.duration, frame);
				const b = COST[i]!.compose(0, frame);
				close(a.pose, b.pose);
				expect(b.divide?.money, COST[i]!.id).toEqual(a.divide?.money);
				expect(b.space, COST[i]!.id).toEqual(a.space);
			}
		}
	);
	it.each(frames.map((f) => [`${f.width}×${f.height}`, f] as const))(
		'project all four bars on a single linear scale, %s',
		(_, frame) => {
			const income = COST[0]!;
			const { pose } = income.compose(income.duration, frame);
			const eye = cameraPosition(pose, new Vector3());
			const inverse = pose.quat.clone().invert();
			const project = (i: number, pct: number) => {
				const p = fromFloor(BAR.left + barLength(pct), BAR.height, barZ(i, frame.portrait));
				p.sub(eye).applyQuaternion(inverse);
				return { x: p.x / -p.z, y: p.y / -p.z };
			};
			const origin = project(0, 0).x;
			const scale = project(0, 1).x - origin;
			expect(scale).toBeGreaterThan(0);
			for (const [i, group] of data.income.groups.entries()) {
				expect(project(i, 0).x).toBeCloseTo(origin, 7);
				expect(project(i, group.pct).x - origin).toBeCloseTo(group.pct * scale, 7);
				if (i) expect(project(i, 0).y).toBeLessThan(project(i - 1, 0).y);
			}
		}
	);
});
