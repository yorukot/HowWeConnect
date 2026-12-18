import { describe, expect, it } from 'vitest';
import usage from '#lib/data/users.json';
import { Director, lookOf } from '#lib/engine/director.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import type { CueKey } from '#lib/i18n/types.ts';
import { finish, play } from '#lib/stats/choreography.ts';
import { makeField } from '#lib/stats/field.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { type Look, tableOf, worldOf } from '#lib/tour/looks.ts';
import { CHAPTERS, SEQUENCE, stepIndex } from '#lib/tour/sequence.ts';
import { USERS, users } from '#lib/tour/users.ts';
import { panelOf, shareOf } from '#lib/ui/tables.ts';
import { cueParams } from '#lib/ui/values.ts';

const t = new Translator('en', 'ltr', en);
const said = (id: CueKey) => {
	const { params, count } = cueParams(t, id);
	return t.cue(id, params, count).replace(/\[\[|\]\]/g, '');
};
const SCENES = USERS.filter((s) => s.scene);
const indexOf = (id: string) => SEQUENCE.findIndex((s) => s.id === id);
const run = (d: Director, seconds: number) => {
	for (let k = 0; k < seconds * 30; k++) d.advance(1 / 30);
};
/** Plays the rest of the step, going on from each of its pictures. */
function playOut(d: Director, seconds = 30): void {
	run(d, seconds);
	while (d.machine.state.stop < d.step!.stops.length - 1) {
		d.machine.next();
		run(d, seconds);
	}
}
function atEnd(id: string): Director {
	const d = new Director(1440, 900);
	d.machine.go(indexOf(id));
	playOut(d);
	return d;
}

describe('the steps of the second part', () => {
	it('keeps old download links working without adding steps to the tour', () => {
		for (const id of ['sample', 'streaming', 'remaining', 'apps', 'companies', 'networks', 'asking']) {
			expect(indexOf(id)).toBe(-1);
			expect(stepIndex(id)).toBe(indexOf('people'));
		}
		for (const [i, step] of SEQUENCE.entries()) expect(stepIndex(step.id)).toBe(i);
		expect(stepIndex('unknown')).toBe(-1);
		expect(stepIndex(null)).toBe(-1);
	});
	it('follow the global traffic estimate and can be started on their own', () => {
		const ids = SEQUENCE.map((s) => s.id);
		const start = ids.indexOf('people');
		expect(ids[start - 1]).toBe('second');
		expect(ids.slice(start, start + USERS.length)).toEqual(USERS.map((s) => s.id));
		expect(CHAPTERS.find((c) => c.id === 'users')!.start).toBe(start);
	});
	it.each(SCENES.slice(1).map((s) => s.id))('%s starts where the scene before has ended', (id) => {
		const i = indexOf(id);
		const before = SEQUENCE[i - 1]!;
		const step = SEQUENCE[i]!;
		const was = finish(before.scene!().act);
		const is = play(step.scene!().act, 0, makeField());
		expect([...is.present]).toEqual([...was.present]);
		for (let k = 0; k < is.at.length; k++)
			if (was.present[Math.floor(k / 3)]) expect(is.at[k]).toBeCloseTo(was.at[k]!, 4);
		for (const frame of [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390)]) {
			const a = before.compose(before.duration, frame);
			const b = step.compose(0, frame);
			expect(b.pose.dist / a.pose.dist).toBeCloseTo(1, 3);
			expect(b.pose.quat.angleTo(a.pose.quat)).toBeLessThan(1e-3);
			for (const key of ['crowd', 'split', 'lit'] as const) expect(b.world[key]).toBeCloseTo(a.world[key], 6);
		}
	});
	it.each(SCENES.map((s) => s.id))('%s has come to rest at its end, with every name on show', (id) => {
		const { duration, compose, scene, stops } = SEQUENCE[indexOf(id)]!;
		const { act, labels } = scene!();
		expect(duration).toBeGreaterThanOrEqual(act.duration);
		expect(stops.at(-1)).toBe(duration);
		const end = compose(duration, makeFrame(1440, 900));
		const later = compose(duration + 5, makeFrame(1440, 900));
		expect(later.pose.quat.angleTo(end.pose.quat)).toBeLessThan(1e-6);
		expect(later.pose.dist).toBeCloseTo(end.pose.dist, 9);
		expect(later.world).toEqual(end.world);
		for (const { from, to } of labels) expect(Math.min(from, to ?? from)).toBeLessThan(duration);
	});
	it('show the same pictures forwards and backwards', () => {
		const d = atEnd('second');
		const ends: { world: object; present: number[]; dist: number }[] = [];
		const picture = () => ({
			world: { ...d.world },
			present: [...d.exhibit.field.present],
			dist: Math.round(d.pose.dist * 1e6)
		});
		for (let i = 0; i < SCENES.length; i++) {
			d.machine.next();
			playOut(d, 26);
			ends.push(picture());
		}
		for (let i = SCENES.length - 2; i >= 0; i--) {
			// Back to the last picture of the step before, one picture at a time.
			const { index } = d.machine.state;
			while (d.machine.state.index === index) d.machine.previous();
			run(d, 4);
			expect(picture()).toEqual(ends[i]);
		}
	});
});

describe('the sentences of the second part', () => {
	it('say what the sources say', () => {
		expect(said('people.online')).toBe('76 out of every 100 people worldwide.');
		expect(said('people.offline')).toBe('The other 24 are offline. That’s about 2 billion people.');
		expect(said('connections.machines')).toBe('We estimate that 36% connect machines.');
		expect(said('quiet.cards')).toBe('In Belgium, machines used about 40% of all SIM cards in 2024.');
		expect(said('quiet.thousand')).toBe('For every 1,000 gigabytes of mobile data used in Belgium,');
		expect(said('quiet.data')).toBe('machines used about 3 GB.');
		expect(said('pages.share')).toBe('57%');
		expect(said('counting.files')).toMatch(
			/separate estimate for all web requests puts bots at about 30%\.$/
		);
		expect(said('crawlers.training')).toMatch(
			/^Cloudflare linked 80 of every 100 AI crawler requests to model training/
		);
		expect(said('crawlers.asked')).toMatch(/^Only 2 were/);
	});
	it('agree with what is standing on the floor', () => {
		expect(said('people.online').startsWith(`${users().online} `)).toBe(true);
		expect(said('quiet.data')).toContain(` ${users().lit.length} `);
		const share = (id: string) =>
			users()
				.labels('connections')
				.find((l) => l.group.id === id)!.group;
		expect(share('machines').units).toHaveLength(36);
	});
	it('have a name for every group, with the digits of the source', () => {
		for (const { scene, id } of SCENES)
			for (const { group } of scene!().labels) {
				expect(t.ui(`users.${group.id}` as never), `${id}: ${group.id}`).not.toMatch(/^users\./);
				expect(shareOf(t, group)).toMatch(/^\d+(\.\d+)?%$/);
			}
		const shares = users()
			.labels('pages')
			.map(({ group }) => shareOf(t, group));
		expect(shares).toEqual(expect.arrayContaining(['56.6%', '43.5%', '47.9%', '4.5%', '4.2%']));
		expect(
			users()
				.labels('crawlers')
				.map(({ group }) => shareOf(t, group))
		).toEqual(expect.arrayContaining(['80%', '18%', '2%']));
	});
});

describe('the tables of the second part', () => {
	const ALL = ['people', 'connections', 'sims', 'data', 'pages', 'files', 'both', 'crawlers'] as const;
	it('can all be reached from the panel, and say what they count', () => {
		const seen = new Set<string>();
		const queue: Look[] = [{ by: 'people' }];
		while (queue.length) {
			const look = queue.pop()!;
			if (seen.has(look.by)) continue;
			seen.add(look.by);
			const panel = panelOf(t, look);
			expect(
				panel.tables.filter((o) => o.on),
				look.by
			).toHaveLength(1);
			expect(panel.about, look.by).toMatch(/20\d\d/);
			for (const option of [...panel.tables, ...panel.variants]) queue.push(option.look);
		}
		expect([...seen].sort()).toEqual([...ALL].sort());
	});
	it.each(ALL)('%s prints shares that make a whole', (by) => {
		const { rows, columns } = panelOf(t, { by });
		columns.forEach((_, i) => {
			const sum = rows.reduce((total, row) => total + (row.shares[i] ?? 0), 0);
			expect(sum).toBeGreaterThan(99.85);
			expect(sum).toBeLessThan(100.15);
		});
	});
	it('name the published amounts', () => {
		const notes = (by: (typeof ALL)[number]) =>
			Object.fromEntries(panelOf(t, { by }).rows.map((r) => [r.id, r.notes[0]]));
		expect(notes('people')).toEqual({ online: '6.3 billion people', offline: '2 billion people' });
		expect(notes('connections')).toEqual({
			personal: '9.04 billion connections',
			machines: '5 billion connections'
		});
		expect(notes('sims')).toEqual({
			machines: '8.54 million SIM cards',
			personal: '12.71 million SIM cards'
		});
		expect(notes('data')).toEqual({
			machines: '3.72 million gigabytes',
			personal: '1.318 billion gigabytes'
		});
	});
	it('are what a step turns into when the visitor leaves the tour there', () => {
		for (const { id, duration } of SCENES)
			for (const time of [0, duration / 3, duration]) {
				const look = lookOf(id, time);
				expect(tableOf(look).field).toBeDefined();
				if (id === 'people') expect(look).toEqual({ by: 'people' });
			}
	});
	it.each(SCENES.map((s) => s.id))('are completed when %s is left halfway', (id) => {
		for (const part of [0.15, 0.4, 0.7]) {
			const d = atEnd('second');
			while (d.step!.id !== id) d.machine.next();
			// The visitor goes on from every picture on the way.
			while (d.machine.state.time < d.step!.duration * part) {
				if (!d.machine.animating) d.machine.next();
				d.advance(1 / 30);
			}
			d.release();
			run(d, 5);
			const { look, field } = d.exhibit;
			expect(d.transitioning, `${id} at ${part}`).toBe(false);
			const { crowd, split, lit } = worldOf(look!);
			expect(d.world).toMatchObject({ crowd, split, lit, blocks: 0 });
			if (d.exhibit.tags.length) continue;
			// Without names nothing may have stopped on its way.
			const to = tableOf(look!).field;
			expect([...field.present]).toEqual([...to.present]);
		}
	});
	it('cover every table of the data file', () => {
		expect(Object.keys(usage.distributions)).toHaveLength(7);
	});
});
