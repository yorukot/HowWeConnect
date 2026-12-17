import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import people from '../../data/processed/space/people.json';
import space from '../../src/lib/data/space.json';
import en from '../../src/lib/i18n/locales/en';
import { narrative } from '../../src/lib/i18n/locales/en/narrative';
import { Translator } from '../../src/lib/i18n/translator';
import type { UiKey } from '../../src/lib/i18n/types';
import { nameParams } from '../../src/lib/ui/values';
import { STAGES } from '../../src/lib/space/constellation';
import { STOPS } from '../../src/lib/space/height-views';
import { footprintShare } from '../../src/lib/space/visibility';
import { arrivals, RACE, raceResult } from '../../src/lib/space/link-views';
import type { Space } from '../../src/lib/space/state';
import { makeFrame } from '../../src/lib/tour/frame';
import { REMOTE } from '../../src/lib/tour/remote';
import { ABOUT_SPACE, EPOCH, OWNER_LIST, SPACE, SPACE_STEPS } from '../../src/lib/tour/space';
import { shareOf } from '../../src/lib/space/capacity';
import { DEMAND } from '../../src/lib/space/cover-views';
import { servedBy } from '../../src/lib/remote/orbits';
import { SPACE_TOPIC } from '../../src/lib/tour/space-explore';
import { glide, pacing } from '../../src/lib/tour/space-poses';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { cameraPosition, type Pose } from '../../src/lib/world/pose';

const FRAMES = [
	makeFrame(1440, 900),
	makeFrame(390, 844),
	makeFrame(768, 1024),
	makeFrame(1024, 768),
	makeFrame(844, 390)
];
/** Six hours: beyond them the places of the catalogue are not as good as promised. */
const WINDOW = 21_600;
const at = (id: string) => SPACE.find((s) => s.id === id)!;
const moments = (end: number, step = 0.1) =>
	Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => Math.min(end, i * step));

/** How far two cameras are apart, as a share of the picture. */
function apart(a: Pose, b: Pose): number {
	const [p, q] = [cameraPosition(a, new Vector3()), cameraPosition(b, new Vector3())];
	const turn = a.quat.angleTo(b.quat);
	return (
		p.distanceTo(q) / Math.min(a.dist, b.dist) +
		turn * 2 +
		Math.hypot(a.shiftX - b.shiftX, a.shiftY - b.shiftY)
	);
}
/** Things on show whose place depends on the clock. */
const moving = ({ sky, cover, craft, heights: h, links }: Space) =>
	Math.max(sky.presence, cover.presence, craft.presence, h.low, h.medium, h.ring, h.fixed, links.net);
/** Numbers of the links that say nothing while the others are 0, as the place of a signal that is not lit. */
const needs: Record<string, readonly string[]> = {
	strength: ['route', 'cable'],
	route: ['strength'],
	cable: ['strength'],
	hop: ['space'],
	first: ['net'],
	spread: ['net'],
	beat: ['lanes'],
	elapsed: ['space', 'glass'],
	down: ['crowd'],
	run: ['crowd'],
	sent: ['message']
};
const groups = ['sky', 'heights', 'cover', 'craft', 'links'] as const;
/** The largest number by which two states differ in what can be seen of them. */
function differs(a: Space, b: Space): string[] {
	const out: string[] = [];
	for (const key of ['night', 'fill', 'stars'] as const)
		if (Math.abs(a[key] - b[key]) > 0.02 && !(key !== 'night' && a.night < 0.01)) out.push(key);
	for (const part of groups) {
		const [p, q] = [a[part], b[part]] as unknown as [Record<string, number>, Record<string, number>];
		// A group that is not there may have any numbers.
		const gone = (s: Record<string, number>) => (s.presence ?? s.line ?? 1) < 0.01;
		if (gone(p) && gone(q)) continue;
		const idle = (s: Record<string, number>, key: string) => needs[key]?.every((other) => s[other] === 0);
		for (const key of Object.keys(q).filter((k) => !(idle(p, k) && idle(q, k))))
			if (Math.abs((p[key] ?? 0) - q[key]!) > 0.02 * Math.max(1, Math.abs(q[key]!)))
				out.push(`${part}.${key}`);
	}
	return out;
}

describe('the steps of "Internet from space"', () => {
	it('has all of them in the order of the story, each with its sentences', () => {
		expect(SPACE.map(({ id }) => id)).toEqual([...SPACE_STEPS]);
		const cues = SPACE.flatMap((s) => s.cues.map((c) => c.id));
		const written = Object.keys(narrative.cues).filter((id) =>
			SPACE_STEPS.some((s) => id.startsWith(`${s}.`))
		);
		// A sentence may go on into the next step, so it can stand in two of them.
		expect([...new Set(cues)].sort()).toEqual(written.sort());
		expect(Object.keys(ABOUT_SPACE)).toEqual([...SPACE_STEPS]);
	});

	it('gives every sentence time to be read', () => {
		for (const { id, cues, duration, hold } of SPACE)
			for (const { id: cue, from, to = duration + hold } of cues) {
				const entry = (narrative.cues as Record<string, string | { other: string }>)[cue]!;
				const words = (typeof entry === 'string' ? entry : entry.other).split(' ').length;
				expect(from, cue).toBeGreaterThanOrEqual(0);
				expect(to, cue).toBeLessThanOrEqual(duration + hold);
				expect(to - from, `${cue} in ${id}`).toBeGreaterThanOrEqual(1.2 + words * 0.26);
			}
	});

	it('rests at the end: no name and no still lies outside the step', () => {
		for (const { stops, duration, marks } of SPACE) {
			expect([...stops]).toEqual([...stops].sort((a, b) => a - b));
			expect(stops.at(-1)).toBeLessThanOrEqual(duration + 1e-9);
			for (const { from, to } of marks) expect(to).toBeGreaterThan(from);
		}
	});

	it.each(FRAMES.map((f) => [`${f.width}x${f.height}`, f] as const))(
		'begins each step with the picture in which the one before ends, %s',
		(_, frame) => {
			const last = REMOTE.at(-1)!;
			const before = last.compose(last.duration, frame);
			const first = SPACE[0]!.compose(0, frame);
			expect(apart(before.pose, first.pose)).toBeLessThan(1e-6);
			expect(first.remote).toEqual(before.remote);
			expect(first.air).toEqual(before.air);
			expect(first.world).toEqual(before.world);
			expect(moving(first.space)).toBe(0);
			expect(first.space.night).toBe(0);
			for (let i = 1; i < SPACE.length; i++) {
				const [a, b] = [SPACE[i - 1]!, SPACE[i]!];
				const [end, begin] = [a.compose(a.duration, frame), b.compose(0, frame)];
				const seam = `${a.id} to ${b.id}`;
				expect(apart(end.pose, begin.pose), seam).toBeLessThan(1e-6);
				expect(differs(end.space, begin.space), seam).toEqual([]);
				expect(end.world, seam).toEqual(begin.world);
				const seen = Math.max(moving(end.space), end.space.night);
				if (seen > 0.01) expect(Math.abs(end.space.clock - begin.space.clock), seam).toBeLessThan(0.5);
				expect(begin.ocean?.globe.atlas ?? 0, seam).toBeCloseTo(end.ocean?.globe.atlas ?? 0, 5);
				expect(begin.remote?.marks ?? 0, seam).toBeCloseTo(end.remote?.marks ?? 0, 5);
			}
		}
	);

	it('moves without a jump, in both directions', () => {
		const frame = FRAMES[0]!;
		for (const { id, duration, compose } of SPACE) {
			const all = moments(duration);
			const forth = all.map((t) => compose(t, frame));
			// A step is a function of its time alone: asked backwards, it answers the same.
			for (let i = all.length - 1; i >= 0; i -= 37) {
				const again = compose(all[i]!, frame);
				expect(apart(again.pose, forth[i]!.pose)).toBeLessThan(1e-6);
				expect(again.space).toEqual(forth[i]!.space);
			}
			for (let i = 1; i < all.length; i++) {
				const [a, b] = [forth[i - 1]!, forth[i]!];
				const now = `${id} at ${all[i]!.toFixed(1)}`;
				// 0.1 s apart. From the aircraft to the Moon the distance grows tenfold in a third of a second.
				// A spacecraft flies on meanwhile, 7.6 km in a second, and the camera with it.
				const along = a.space.craft.presence > 0 && b.space.craft.presence > 0;
				const from = along ? { ...a.pose, focus: b.pose.focus } : a.pose;
				expect(apart(from, b.pose), now).toBeLessThan(id === 'heights' ? 1.4 : 0.9);
				expect(Math.abs(a.space.night - b.space.night), now).toBeLessThan(0.08);
				// The clock may only change while nothing moves with it and the Sun lights nothing.
				if (Math.abs(a.space.clock - b.space.clock) > 100) {
					expect(Math.max(a.space.sky.presence, b.space.sky.presence), now).toBeLessThan(0.01);
					if (Math.abs(a.space.clock - b.space.clock) > 1500) {
						expect(Math.min(moving(a.space), moving(b.space)), now).toBeLessThan(0.01);
						expect(Math.min(a.space.night, b.space.night), now).toBeLessThan(0.01);
					}
				}
			}
		}
	});

	it('shows the catalogue only within the hours for which its places are good', () => {
		for (const { id, duration, compose } of SPACE)
			for (const t of moments(duration, 0.25)) {
				const { sky, clock } = compose(t, FRAMES[0]!).space;
				if (sky.presence > 0) expect(Math.abs(clock), `${id} at ${t}`).toBeLessThanOrEqual(WINDOW);
			}
		expect(new Date(EPOCH).toISOString()).toBe(`${space.catalog.date}T16:00:00.000Z`);
	});

	it('never rests between paper and night', () => {
		for (const { id, duration, compose } of SPACE) {
			let between = 0;
			for (const t of moments(duration)) {
				const { night } = compose(t, FRAMES[0]!).space;
				between = night > 0.2 && night < 0.8 ? between + 0.1 : 0;
				expect(between, `${id} at ${t}`).toBeLessThan(2.2);
			}
			const { night } = compose(duration, FRAMES[0]!).space;
			expect(night === 0 || night === 1, id).toBe(true);
		}
	});

	it('explains on paper and shows the real sky in the dark', () => {
		const dark = ['dots', 'heights', 'orbits', 'owners', 'spacecraft', 'lasers'];
		for (const { id, duration, compose } of SPACE)
			expect(compose(duration, FRAMES[0]!).space.night, id).toBe(dark.includes(id) ? 1 : 0);
	});

	it('keeps the camera out of the Earth', () => {
		for (const frame of FRAMES)
			for (const { id, duration, compose } of SPACE)
				for (const t of moments(duration, 0.2)) {
					const { pose } = compose(t, frame);
					expect(cameraPosition(pose, new Vector3()).length(), `${id} at ${t}`).toBeGreaterThan(
						EARTH_RADIUS + 1000
					);
					expect(new Quaternion().copy(pose.quat).length()).toBeCloseTo(1, 6);
				}
	});

	it('counts with the numbers of the catalogue', () => {
		const said = (id: string, t: number) => at(id).measures!(t).figures?.map((f) => f.value);
		expect(said('dots', 8)).toEqual([space.catalog.active]);
		expect(said('dots', at('dots').duration)).toBeUndefined();
		expect(OWNER_LIST.map(({ count }) => count)).toEqual(Object.values(space.catalog.networks));
		expect(said('owners', at('owners').duration)).toEqual([12_791]);
		// How many people there are, what each of them gets, and then how many satellites serve them.
		const close = (x: number) => expect.closeTo(x, 6);
		expect(said('demand', DEMAND.more - 0.1)).toEqual([6000, close(shareOf(6000, 1))]);
		expect(said('demand', at('demand').duration)).toEqual([6000, close(shareOf(6000, 4)), 4]);
		// The rate is always that of the satellites beside it, and the first rows stay when the third comes.
		for (let t = DEMAND.more; t < DEMAND.end; t += 0.05) {
			const [users, each, serving] = said('demand', t)!;
			expect(each).toBeCloseTo(shareOf(users!, serving!), 6);
		}
		const notes = (t: number) => at('demand').measures!(t).figures!.map((f) => [f.label, f.note]);
		expect(notes(DEMAND.more).slice(0, 2)).toEqual(notes(DEMAND.more - 0.1));
	});

	it('names the operators as the notes do', () => {
		const ui: Record<string, string> = en.ui as never;
		const notes = JSON.stringify(en.info);
		for (const { id } of OWNER_LIST) {
			const [network, operator] = ui[`owner.${id}`]!.split(', by ');
			expect(network, id).toBe(ui[`network.${id}`]);
			expect(notes, id).toContain(`${network} (${operator}, `);
		}
	});

	it('shows far places only with the satellites that serve them', () => {
		const { duration, compose } = at('both');
		const { remote } = compose(12, FRAMES[0]!);
		expect(remote!.links).toBe(1);
		expect([remote!.few, remote!.second, remote!.ship, remote!.first]).toEqual([1, 1, 0, 0]);
		// One satellite for each of them as long as they are on show: no line jumps to another.
		const clocks = moments(duration)
			.map((t) => compose(t, FRAMES[0]!).remote!)
			.filter(({ links }) => links > 0.004)
			.map(({ orbit }) => orbit);
		expect(at('offline').compose(9.6, FRAMES[0]!).remote).toBeUndefined();
		for (const place of ['second', 'home'] as const)
			expect(new Set(clocks.map((orbit) => servedBy(place, orbit).join())).size, place).toBe(1);
	});

	it('compares the visible area of one satellite, then reports coverage for complete configurations', () => {
		const orbit = at('orbits');
		expect(orbit.stops).toEqual([orbit.duration]);
		expect(orbit.marks.map((m) => m.id)).toEqual(['visible-low', 'visible-medium', 'visible-geostationary']);
		const low = footprintShare(STOPS.broadband);
		const medium = footprintShare(STOPS.navigation);
		const high = footprintShare(STOPS.geostationary);
		expect(low).toBeCloseTo(STAGES[0]!.globe, 4);
		expect(low).toBeLessThan(medium);
		expect(medium).toBeLessThan(high);
		const cover = at('cover');
		const seen = new Set<number>();
		for (const t of moments(cover.duration)) {
			const { count, presence } = cover.compose(t, FRAMES[0]!).space.cover;
			const figures = cover.measures!(t).figures;
			if (!figures) continue;
			expect(presence).toBe(1);
			const stage = STAGES.find((s) => s.count === count);
			const area = figures.find((f) => f.label === 'figure.covered');
			if (!stage) expect(area).toBeUndefined();
			else {
				expect(area!.value).toBeCloseTo(stage.globe * 100);
				seen.add(count);
			}
		}
		expect([...seen]).toEqual([1, 28, 196, 616]);
	});

	it('says what a point stands for before the last question', () => {
		const { cues, measures, duration } = at('offline');
		const asked = cues.find(({ id }) => id === 'offline.question')!.from;
		for (const t of [asked, duration])
			expect(measures!(t).figures).toEqual([
				{ label: 'figure.people', value: people.each, unit: 'count', note: 'figure.people.note' }
			]);
	});

	it('says that the inside of the terminal is a model for as long as it stands open', () => {
		const { duration, measures, compose } = at('spacecraft');
		for (const t of moments(duration, 0.05)) {
			const { opened } = compose(t, FRAMES[0]!).space.craft;
			const said = measures!(t).figures?.some((f) => f.remark === 'space.inside') ?? false;
			if (opened > 0.02) expect(said, `at ${t}`).toBe(true);
			if (opened === 0) expect(said, `at ${t}`).toBe(false);
		}
	});

	it('rests with a sentence beside the spacecraft and beside the net', () => {
		for (const id of ['spacecraft', 'lasers']) expect(at(id).cues.at(-1)!.to, id).toBeUndefined();
	});

	it('states the result of the race as it was calculated', () => {
		const { length, delay, first, difference } = raceResult();
		const t = new Translator('en', 'ltr', en);
		const name = (way: string, when: string) =>
			t.ui(`space.links.${way}.${when}` as UiKey, nameParams(t)).replaceAll('\u00a0', ' ');
		expect(Math.round(length.glass / 1e5)).toBe(121);
		expect(Math.round(length.space / 1e5)).toBe(126);
		expect(name('cable', 'length')).toBe('Cable under the sea\nAbout 12,100 km');
		expect(name('space', 'length')).toBe('Illustrative route over satellites\nAbout 12,600 km');
		expect(name('cable', 'result')).toBe('Cable under the sea\nAbout 12,100 km: 59 ms');
		expect(name('space', 'result')).toBe('Illustrative route over satellites\nAbout 12,600 km: 42 ms');
		// The answer 'A longer path can still be faster.' and 'Earlier over satellites' hold only if this is so.
		expect(first).toBe('space');
		expect(length.space).toBeGreaterThan(length.glass);
		expect(difference).toBeCloseTo(delay.glass - delay.space, 12);
		const { measures, duration } = at('race');
		expect(measures!(duration).figures).toEqual([
			{ label: 'figure.lead', value: difference * 1000, unit: 'millisecond', note: 'figure.lead.note' }
		]);
	});

	it('tells the race in the order of question, race and answer', () => {
		const { measures, marks, cues, duration } = at('race');
		const cue = (id: string) => cues.find((c) => c.id === `race.${id}`)!;
		const arrived = arrivals();
		const lengths = marks.filter(({ id }) => id.endsWith('.length'));
		expect(lengths).toHaveLength(2);
		// Both lengths stand there with the question, long enough before the light sets out.
		for (const { from } of lengths) expect(RACE.real - from).toBeGreaterThan(2.5);
		expect(RACE.real - cue('longer').from).toBeGreaterThan(2.5);
		// No number before the slow race, which begins at zero.
		for (let t = 0; t < RACE.again[1]; t += 0.05) expect(measures!(t).figures, `at ${t}`).toBeUndefined();
		const values = (t: number) => measures!(t).figures!.map((f) => f.value);
		expect(values(RACE.slow - 0.1)).toEqual([0, 0]);
		expect(values(arrived.space - 1)[0]).toBeGreaterThan(30);
		// The answer comes when both have arrived, and all that belongs to it stays.
		expect(cue('answer').from).toBeGreaterThan(Math.max(arrived.space, arrived.glass));
		for (const id of ['answer', 'physics', 'more']) expect(cue(id).to, id).toBeUndefined();
		expect(cue('longer').to).toBe(cue('answer').from);
		expect(duration).toBeLessThanOrEqual(36);
	});
});

describe('free exploration', () => {
	const views = SPACE_TOPIC.groups.flatMap((g) => [...g.views]);
	it('has views with different names, whose choices begin with one of their values', () => {
		expect(new Set(views.map(({ id }) => id)).size).toBe(views.length);
		for (const { choices = [] } of views)
			for (const { values, initial } of choices) expect(values).toContain(initial);
	});

	it('composes every view with every choice', () => {
		for (const frame of FRAMES)
			for (const { id, choices = [], compose, measures } of views) {
				const start = Object.fromEntries(choices.map((c) => [c.id, c.initial]));
				for (const made of [start, ...choices.flatMap((c) => c.values.map((v) => ({ ...start, [c.id]: v })))])
					for (const t of [0, 2, 9]) {
						const { pose, space: state } = compose(frame, t, made);
						expect(Number.isFinite(pose.dist + pose.shiftX + pose.shiftY + pose.focus.length()), id).toBe(
							true
						);
						for (const part of groups)
							for (const value of Object.values(state[part])) expect(Number.isFinite(value), id).toBe(true);
						for (const f of measures?.(t, made).figures ?? [])
							expect(Number.isFinite(f.value), id).toBe(true);
					}
			}
	});

	it('looks at the whole Earth where satellites can be chosen, within the hours of the catalogue', () => {
		const open = views.filter((v) => v.catalog);
		expect(open.map(({ id }) => id)).toEqual(['all-satellites', 'constellations']);
		for (const { compose } of open) {
			const { pose, space: state } = compose(FRAMES[0]!, 0, {});
			expect(pose.focus.length()).toBe(0);
			expect(Math.abs(state.clock)).toBeLessThan(WINDOW);
			expect(state.sky.presence).toBe(1);
		}
	});
});

describe('time', () => {
	it('glides from 0 to 1 without turning back', () => {
		expect([glide(0), glide(0.5), glide(1)]).toEqual([0, 0.5, 1]);
		for (let k = 0; k < 1; k += 0.01) expect(glide(k + 0.01)).toBeGreaterThan(glide(k) - 1e-12);
	});
	it('changes the pace of a clock softly', () => {
		expect(pacing(0, 60, 1, 3)).toBe(0);
		expect(pacing(5, 60, 1, 3) - pacing(4, 60, 1, 3)).toBeCloseTo(1, 9);
		expect(pacing(0.01, 60, 1, 3)).toBeCloseTo(0.6, 2);
	});
});
