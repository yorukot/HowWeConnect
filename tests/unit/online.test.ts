import { describe, expect, it } from 'vitest';
import mix from '#lib/data/traffic-mix.json';
import { lookOf } from '#lib/engine/director.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import type { CueKey } from '#lib/i18n/types.ts';
import { finish, play } from '#lib/stats/choreography.ts';
import { DYE, makeField } from '#lib/stats/field.ts';
import type { UnitGroup } from '#lib/stats/show.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { MIX } from '#lib/tour/mix.ts';
import { isUsers, offered } from '#lib/tour/looks.ts';
import { ONLINE, show } from '#lib/tour/online.ts';
import { CHAPTERS, SEQUENCE } from '#lib/tour/sequence.ts';
import { tagName } from '#lib/ui/tables.ts';
import { cueParams } from '#lib/ui/values.ts';

const t = new Translator('en', 'ltr', en);
const step = (id: string) => ONLINE.find((s) => s.id === id)!;
const act = (id: string) => step(id).scene!().act;
const said = (id: CueKey) => {
	const { params, count } = cueParams(t, id);
	return t.cue(id, params, count);
};

type Key = keyof typeof mix.distributions;
const published = (key: Key) => new Map(mix.distributions[key].shares as [string, number][]);
const TABLE = { mobile: 'apps-mobile', fixed: 'apps-fixed' } as const;

/** Largest remainders, written down once more and independently of the code under test. */
function drives(key: Key): Map<string, number> {
	const rows = [...published(key)].map(([id, share]) => ({ id, whole: Math.floor(share), rest: share % 1 }));
	const left = 100 - rows.reduce((sum, r) => sum + r.whole, 0);
	for (const row of [...rows].sort((a, b) => b.rest - a.rest).slice(0, left)) row.whole++;
	return new Map(rows.map((r) => [r.id, r.whole]));
}

describe('the steps of the part', () => {
	it('follow the first part without a gap, and can be started on their own', () => {
		const ids = SEQUENCE.map((s) => s.id);
		const start = ids.indexOf('sample');
		expect(ids[start - 1]).toBe('second');
		expect(ids.slice(start, start + ONLINE.length)).toEqual(ONLINE.map((s) => s.id));
		expect(new Set(ids).size).toBe(ids.length);
		expect(CHAPTERS.find((c) => c.id === 'online')!.start).toBe(start);
		expect(CHAPTERS.reduce((sum, c) => sum + c.count, 0)).toBe(SEQUENCE.length);
	});
	it.each(ONLINE.map((s) => s.id))('%s lasts at least as long as the drives are on their way', (id) => {
		expect(step(id).duration).toBeGreaterThanOrEqual(act(id).duration);
	});
	it.each(ONLINE.map((s) => s.id))('%s has come to rest at its end, drives and camera', (id) => {
		const { duration, compose } = step(id);
		const end = compose(duration, makeFrame(1440, 900));
		const later = compose(duration + 5, makeFrame(1440, 900));
		expect(later.pose.dist).toBeCloseTo(end.pose.dist, 9);
		expect(later.pose.quat.angleTo(end.pose.quat)).toBeLessThan(1e-6);
		expect(later.pose.focus.distanceTo(end.pose.focus)).toBeLessThan(1e-6);
		expect(later.world).toEqual(end.world);
		expect(play(act(id), duration, makeField())).toEqual(finish(act(id)));
	});
	it.each(ONLINE.map((s) => s.id))('%s ends with its last still, and names everything before that', (id) => {
		const { stops, duration, scene } = step(id);
		expect(stops.at(-1)).toBe(duration);
		expect([...stops].sort((a, b) => a - b)).toEqual(stops);
		for (const { from, to, group } of scene!().labels) {
			expect(from, group.id).toBeLessThan(duration);
			if (to !== undefined) expect(to, group.id).toBeGreaterThan(from);
		}
	});
	it('take between one minute and a hundred seconds, not counting time to read', () => {
		const seconds = ONLINE.reduce((sum, s) => sum + s.duration, 0);
		expect(seconds).toBeGreaterThanOrEqual(60);
		expect(seconds).toBeLessThanOrEqual(100);
	});
	it('keep the hundred drives off the first block for as long as they are shown elsewhere', () => {
		for (const { id, duration, compose } of ONLINE)
			for (const time of [0, duration / 2, duration]) {
				const { world } = compose(time, makeFrame(1440, 900));
				expect(world.taken, id).toBe(100);
				if (id !== 'sample') expect(world.haze, id).toBe(1);
			}
	});
	it('turn into a table that free exploration offers', () => {
		for (const { id, duration } of ONLINE)
			for (const time of [0, duration / 2, duration]) {
				const look = lookOf(id, time);
				expect(isUsers(look), id).toBe(false);
				expect(offered(look), id).toEqual(look);
			}
		expect(Object.fromEntries(ONLINE.map((s) => [s.id, lookOf(s.id, s.duration).by]))).toMatchObject({
			sample: 'plain',
			streaming: 'content',
			remaining: 'content',
			apps: 'apps',
			companies: 'owners',
			networks: 'apps',
			asking: 'plain'
		});
	});
});

describe('the figures of the part', () => {
	/** Every name a scene shows, with the table it is taken from. */
	const named = (id: string): [UnitGroup, Key][] =>
		step(id).scene!().labels.map(({ group }) => [
			group,
			['streaming', 'remaining'].includes(id) ? 'content-mobile' : TABLE[group.network]
		]);
	const groups = ONLINE.flatMap((s) => named(s.id).map(([g, key]) => [s.id, g, key] as const));

	it('are the shares in the data file, for every name in every scene', () => {
		expect(groups.length).toBeGreaterThan(50);
		for (const [scene, group, key] of groups) {
			const rows = published(key);
			const ids = group.parts ?? [group.id];
			for (const id of ids) expect([...rows.keys()], `${scene} ${group.id}`).toContain(id);
			const share = ids.reduce((sum, id) => sum + rows.get(id)!, 0);
			expect(group.share, `${scene} ${group.id}`).toBeCloseTo(share, 5);
		}
	});
	it('are shown by as many drives as the largest remainders give them', () => {
		for (const [scene, group, key] of groups) {
			const count = (group.parts ?? [group.id]).reduce((sum, id) => sum + drives(key).get(id)!, 0);
			expect(group.units, `${scene} ${group.id}`).toHaveLength(count);
			expect(new Set(group.units).size).toBe(count);
		}
		for (const key of Object.keys(mix.distributions) as Key[])
			expect([...drives(key).values()].reduce((a, b) => a + b, 0)).toBe(100);
	});
	it('stay apart by network: the first hundred drives are mobile, the others fixed', () => {
		for (const [scene, { network, units, id }] of groups)
			for (const u of units) expect(u >= 100 ? 'fixed' : 'mobile', `${scene} ${id}`).toBe(network);
	});
	it('are the totals that are set in large type', () => {
		const printed = (id: CueKey) => Number(/\[\[(\d+)%\]\]/.exec(said(id))![1]);
		const total = (scene: string, id: string) =>
			step(scene).scene!().labels.find((l) => l.sum && l.group.id === id)!.group;
		for (const [cue, scene, id, figure] of [
			['streaming.share', 'streaming', 'streaming', 'streaming'],
			['apps.share', 'apps', 'largest', 'top-apps'],
			['companies.share', 'companies', 'largest', 'top-companies']
		] as const) {
			expect(printed(cue), cue).toBe(Math.round(mix.figures[figure].share));
			expect(total(scene, id).share, cue).toBeCloseTo(mix.figures[figure].share, 5);
			// What is printed is also what can be counted.
			expect(total(scene, id).units, cue).toHaveLength(printed(cue));
		}
	});
	it('names only the apps counted, including after the drives regroup by owner', () => {
		const labels = step('companies').scene!().labels;
		const group = (id: string) => labels.find((l) => l.group.id === id)!.group;
		for (const [owner, app, name] of [
			['alphabet', 'youtube', 'YouTube'],
			['bytedance', 'tiktok', 'TikTok'],
			['snap', 'snapchat', 'Snapchat']
		] as const) {
			expect(group(owner).parts).toEqual([app]);
			expect(tagName(t, group(owner), false, null)).toBe(name);
		}
		expect(tagName(t, group('meta'), false, null)).toBe('Meta (3 apps)');
		expect([...group('largest').parts!].sort()).toEqual([
			'facebook',
			'instagram',
			'tiktok',
			'whatsapp',
			'youtube'
		]);
		expect(said('companies.share')).toContain('713 MB / 1,575 MB');
		expect(said('apps.share')).toContain('607 MB / 1,575 MB');
	});
	it('agree with the sentences', () => {
		const { streaming, messaging } = mix.figures;
		expect(said('streaming.most')).toContain('Nearly two-thirds');
		expect(streaming.share).toBeGreaterThan(60);
		expect(streaming.share).toBeLessThan(200 / 3);
		expect(mix.figures['on-demand'].share).toBeGreaterThan(streaming.share / 2);
		expect(said('remaining.question')).toBe(`And the remaining ${100 - Math.round(streaming.share)} GB?`);
		expect(said('remaining.messaging')).toContain(`${Math.round(messaging.share)}%`);

		expect(said('apps.largest')).toContain('more than a third');
		expect(mix.figures['top-apps'].share).toBeGreaterThan(100 / 3);
		expect(said('companies.largest')).toContain('nearly half');
		expect(mix.figures['top-companies'].share).toBeGreaterThan(45);
		expect(mix.figures['top-companies'].share).toBeLessThan(50);

		expect(mix.figures['netflix-fixed'].share).toBeGreaterThan(mix.figures['netflix-mobile'].share);
		expect(mix.figures['social-mobile'].share).toBeGreaterThan(mix.figures['social-fixed'].share);
	});
	it('are told in the same numbers to those who cannot see the drives', () => {
		const words: Record<number, string> = {
			7: 'seven',
			36: 'thirty-six',
			57: 'fifty-seven',
			64: 'sixty-four'
		};
		const kinds = drives('content-mobile');
		const [demand, live] = [kinds.get('on-demand-streaming')!, kinds.get('live-streaming')!];
		const { streaming, remaining } = en.narrative.scenes;
		for (const n of [demand + live, demand, live])
			expect(streaming.toLowerCase()).toContain(words[n] ?? `no word for ${n}`);
		expect(remaining).toContain(words[100 - demand - live] ?? 'no word');
	});
	it('compare what the data file compares, on both networks at once', () => {
		const sums = step('networks').scene!().labels.filter((l) => l.sum);
		const figures: Record<string, { share: number }> = mix.figures;
		expect(sums.map((l) => `${l.group.id} ${l.group.network}`)).toEqual(
			MIX.compared!.flatMap((c) => [`${c.id} mobile`, `${c.id} fixed`])
		);
		for (const { group, from, to } of sums) {
			expect(group.share).toBeCloseTo(figures[`${group.id}-${group.network}`]!.share, 5);
			const twin = sums.find((l) => l.group.id === group.id && l.group.network !== group.network)!;
			expect([twin.from, twin.to]).toEqual([from, to]);
		}
	});
	it('give an application the same colour on both networks', () => {
		const { field, groups: both } = show().arrange({ by: 'apps', network: 'both' });
		const colour = (g: UnitGroup) => [...field.dye.subarray(g.units[0]! * DYE, g.units[0]! * DYE + DYE)];
		const shared = both.filter((g) => g.network === 'mobile' && published('apps-fixed').has(g.id));
		expect(shared.length).toBeGreaterThan(5);
		for (const g of shared)
			expect(colour(g), g.id).toEqual(colour(both.find((o) => o.id === g.id && o.network === 'fixed')!));
	});
});
