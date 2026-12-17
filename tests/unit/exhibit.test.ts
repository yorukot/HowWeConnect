import { describe, expect, it, vi } from 'vitest';
import { lookOf } from '#lib/engine/director.ts';
import { Exhibit } from '#lib/engine/exhibit.ts';
import { finish, play } from '#lib/stats/choreography.ts';
import { copyField, DYE, type Field, makeField } from '#lib/stats/field.ts';
import type { Look } from '#lib/stats/show.ts';
import { ONLINE, show } from '#lib/tour/online.ts';
import { SEQUENCE, type Step } from '#lib/tour/sequence.ts';

// Every frame of many moves is looked at, which takes a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** Repeatable pseudo-random numbers from 0 to 1. */
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const step = (id: string) => SEQUENCE.find((s) => s.id === id)!;
const scene = (s: Step, time: number) => play(s.scene!().act, time, makeField());
const copy = (field: Field) => copyField(field, makeField());
const table = (look: Look) => show().arrange(look).field;
const FRAME = 1 / 60;

/** What can be seen: the place and colour of every drive that is there and not lost in the paper. */
function seen({ at, dye, present }: Field) {
	const out = new Map<number, number[]>();
	for (let i = 0; i < present.length; i++)
		if (present[i]! > 0.5 && dye[i * DYE + DYE - 1]! < 0.98)
			out.set(i, [...at.subarray(i * 3, i * 3 + 3), ...dye.subarray(i * DYE, i * DYE + DYE)]);
	return out;
}
function same(a: Field, b: Field, message?: string): void {
	const [x, y] = [seen(a), seen(b)];
	expect([...x.keys()], message).toEqual([...y.keys()]);
	for (const [i, values] of x)
		values.forEach((v, k) => {
			if (Math.abs(v - y.get(i)![k]!) > 1e-5)
				expect(v, `${message} drive ${i}`).toBeCloseTo(y.get(i)![k]!, 5);
		});
}
/** Metres that the fastest drive has moved between two pictures, among those visible in both. */
function leap(a: Field, b: Field): number {
	const after = seen(b);
	let most = 0;
	for (const [i, p] of seen(a)) {
		const q = after.get(i);
		if (q) most = Math.max(most, Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!));
	}
	return most;
}
/**
 * Drives may be quick, three metres in a second, but never start, stop or turn at once: this
 * is the most their way within a frame may differ from that in the frame before, in metres.
 */
const JERK = 0.03;

/** Runs the clock and returns the largest sudden change in the way of any drive. */
function run(e: Exhibit, seconds: number, time: ((t: number) => number) | null = null): number {
	let before = seen(e.field);
	let last = new Map<number, number[]>();
	let most = 0;
	for (let k = 1; k <= Math.round(seconds / FRAME); k++) {
		e.advance(FRAME, time ? time(k * FRAME) : null);
		const now = seen(e.field);
		const way = new Map<number, number[]>();
		for (const [i, p] of now) {
			const from = before.get(i);
			if (!from) continue;
			const step = [0, 1, 2].map((c) => p[c]! - from[c]!);
			// One that has only now become visible may already be on its way.
			const old = last.get(i) ?? (k === 1 ? [0, 0, 0] : step);
			most = Math.max(most, Math.hypot(...step.map((v, c) => v - old[c]!)));
			way.set(i, step);
		}
		[before, last] = [now, way];
	}
	return most;
}
/** An exhibit at a moment of a step, as if it had been watched up to there. */
function at(s: Step, time: number): Exhibit {
	const e = new Exhibit();
	e.follow(s, false, false, true);
	e.advance(FRAME, time);
	return e;
}
const settled = (look: Look) => {
	const e = new Exhibit();
	e.arrange(look, true);
	return e;
};

const LOOKS: readonly Look[] = [
	{ by: 'plain', network: 'mobile' },
	{ by: 'content', network: 'mobile' },
	{ by: 'apps', network: 'mobile' },
	{ by: 'apps', network: 'fixed' },
	{ by: 'apps', network: 'both', focus: ['netflix'] },
	{ by: 'owners', network: 'mobile', focus: ['meta'] },
	{ by: 'owners', network: 'fixed' }
];
const titled = ({ by, network, focus = [] }: Look) => [by, network, ...focus].join(' ');

describe('the drives in the tour', () => {
	it('stand in the same places at the same time, however many frames it took', () => {
		for (const s of ONLINE)
			for (const share of [0.13, 0.5, 0.87]) {
				const time = s.duration * share;
				const [slow, quick] = [new Exhibit(), new Exhibit()];
				for (const e of [slow, quick]) e.follow(s, false, false, true);
				for (let t = 0; t < time; t += 0.21) slow.advance(0.21, t);
				for (let t = 0; t < time; t += 0.033) quick.advance(0.033, t);
				for (const e of [slow, quick]) e.advance(0.01, time);
				expect(slow.field, s.id).toEqual(quick.field);
				expect(slow.field, s.id).toEqual(scene(s, time));
			}
	});
	it('go back to exactly the earlier picture when time does', () => {
		for (const s of ONLINE) {
			const e = at(s, 0);
			const pictures = [0.2, 0.4, 0.6, 0.8].map((share) => {
				e.advance(FRAME, s.duration * share);
				return [s.duration * share, copy(e.field)] as const;
			});
			e.advance(FRAME, s.duration);
			for (const [time, picture] of pictures.reverse()) {
				e.advance(FRAME, time);
				expect(e.field, `${s.id} at ${time}`).toEqual(picture);
			}
		}
	});
	it('have nowhere to go between one step and the next', () => {
		for (const [i, s] of ONLINE.slice(1).entries()) {
			const e = at(ONLINE[i]!, ONLINE[i]!.duration);
			const before = copy(e.field);
			expect(e.follow(s, false, false, false), s.id).toBe(0);
			e.advance(0, 0);
			expect(leap(before, e.field), s.id).toBeLessThan(1e-4);
		}
	});
	it('end a step in the same picture, reached forwards or backwards', () => {
		for (const [i, s] of ONLINE.slice(0, -1).entries()) {
			const e = at(ONLINE[i + 1]!, ONLINE[i + 1]!.duration);
			expect(e.follow(s, true, false, false, s.duration), s.id).toBe(0);
			expect(
				run(e, 3, () => s.duration),
				s.id
			).toBeLessThan(JERK);
			expect(e.field, s.id).toEqual(finish(s.scene!().act));
			expect(e.opacity).toBe(1);
		}
	});
	it('set off from where they are when a step is interrupted, and arrive where the next one begins', () => {
		for (const [i, s] of ONLINE.entries())
			for (const share of [0.2, 0.6])
				for (const other of [ONLINE[i + 1], ONLINE[i - 1], s]) {
					if (!other) continue;
					const name = `${other.id} out of ${s.id} at ${share}`;
					const e = at(s, s.duration * share);
					const before = copy(e.field);
					const wait = e.follow(other, false, false, false);
					e.advance(1e-4, -wait);
					expect(leap(before, e.field), name).toBeLessThan(0.002);
					// The scene waits until they are there, and then goes on without a jump.
					expect(
						run(e, wait + 1, (t) => t - wait),
						name
					).toBeLessThan(JERK);
					same(e.field, scene(other, Math.round((wait + 1) / FRAME) * FRAME - wait), name);
				}
	});
	it('name only groups that stand where the scene has put them', () => {
		const e = at(step('companies'), 3);
		const names = () => e.tags.map((g) => g.id);
		expect(names()).toEqual(['facebook', 'instagram', 'whatsapp']);
		e.follow(step('companies'), true, false, false, step('companies').duration);
		e.advance(FRAME, step('companies').duration);
		expect(e.moving).toBe(true);
		expect(names()).toEqual([]);
		run(e, 3, () => step('companies').duration);
		expect(names()).toContain('meta');
		expect(names()).not.toContain('facebook');
	});
	it('are there at once, without a journey, when motion is reduced', () => {
		const e = new Exhibit();
		for (const s of [...ONLINE, ...[...ONLINE].reverse()])
			for (const still of s.stops) {
				expect(e.follow(s, false, true, false)).toBe(0);
				e.advance(FRAME, still);
				expect(e.moving, s.id).toBe(false);
				expect(e.opacity).toBe(1);
				expect(e.field, `${s.id} at ${still}`).toEqual(scene(s, still));
			}
	});
});

describe('leaving the drives and coming back', () => {
	it('lets them fade where they stand, and then there are none', () => {
		const e = at(step('apps'), 12);
		const before = copy(e.field);
		e.leave();
		expect(e.tags).toEqual([]);
		e.advance(0.8, null);
		expect(e.opacity).toBeGreaterThan(0.1);
		expect(e.opacity).toBeLessThan(0.9);
		expect(e.field).toEqual(before);
		let last = e.opacity;
		for (let i = 0; i < 90; i++) {
			e.advance(FRAME, null);
			expect(e.opacity).toBeLessThanOrEqual(last);
			last = e.opacity;
		}
		expect(e.opacity).toBe(0);
		expect(e.moving).toBe(false);
		expect(Math.max(...e.field.present)).toBe(0);
	});
	it('brings back the same picture', () => {
		for (const s of ONLINE) {
			const e = at(s, s.duration);
			const before = copy(e.field);
			e.leave();
			run(e, 2);
			e.follow(s, true, false, false);
			run(e, 3, () => s.duration);
			expect(e.opacity, s.id).toBe(1);
			expect(e.moving, s.id).toBe(false);
			expect(e.field, s.id).toEqual(before);
		}
	});
	it('makes them whole again when they are called back while they fade', () => {
		const e = at(step('apps'), 12);
		e.leave();
		run(e, 0.5);
		e.follow(step('apps'), true, false, false);
		run(e, 5, () => 12);
		expect(e.opacity).toBe(1);
	});
	it('lets them finish appearing when another table is chosen meanwhile', () => {
		const e = new Exhibit();
		e.arrange({ by: 'content', network: 'mobile' }, false);
		run(e, 1);
		e.arrange({ by: 'apps', network: 'mobile' }, false);
		run(e, 6);
		expect(e.opacity).toBe(1);
	});
});

describe('leaving the tour while the drives are only beginning to appear', () => {
	const told = SEQUENCE.filter((s) => s.scene);
	it.each(told.map((s) => s.id))('%s: they are all there in the end', (id) => {
		const s = step(id);
		// They appear over 1.8 seconds, and for the first 0.45 of them nothing can be seen.
		for (const after of [0.1, 0.3, 0.6]) {
			const e = new Exhibit();
			e.follow(s, false, false, false);
			run(e, after, (t) => t);
			const look = lookOf(id, after);
			e.adopt(look);
			run(e, 4);
			expect(e.moving, `${id} after ${after} s`).toBe(false);
			expect(e.opacity, `${id} after ${after} s`).toBe(1);
		}
	});
});

describe('the tables of free exploration', () => {
	it('are reached from every other table, without a jump and exactly', () => {
		for (const from of LOOKS)
			for (const to of LOOKS) {
				const name = `${titled(from)} to ${titled(to)}`;
				const e = settled(from);
				const seconds = e.arrange(to, false);
				expect(e.moving, name).toBe(true);
				expect(run(e, seconds + 0.1), name).toBeLessThan(JERK);
				expect(e.moving, name).toBe(false);
				same(e.field, table(to), name);
				expect(e.groups.map((g) => g.id)).toEqual(
					show()
						.arrange(to)
						.groups.map((g) => g.id)
				);
			}
	});
	it('show plain drives in between when nobody has matched the two tables', () => {
		const strength = (e: Exhibit) => Math.max(...[...seen(e.field).values()].map((v) => v[3 + 3]!));
		const faintest = (from: Look, to: Look) => {
			const e = settled(from);
			const seconds = e.arrange(to, false);
			let least = Infinity;
			for (let t = 0; t < seconds; t += FRAME) {
				e.advance(FRAME, null);
				least = Math.min(least, strength(e));
			}
			return least;
		};
		const [content, apps, owners, fixed] = [LOOKS[1]!, LOOKS[2]!, LOOKS[5]!, LOOKS[3]!];
		for (const [a, b] of [
			[content, apps],
			[apps, content],
			[owners, content],
			[apps, fixed]
		] as const)
			expect(faintest(a, b), `${titled(a)} to ${titled(b)}`).toBeLessThan(0.03);
		// Applications and their companies are a real relation, and so are the same drives again.
		expect(faintest(apps, owners)).toBeGreaterThan(0.2);
		expect(faintest(owners, apps)).toBeGreaterThan(0.2);
	});
	it('can be exchanged at any moment of the move before', () => {
		const next = random(7);
		const e = settled(LOOKS[1]!);
		for (let i = 0; i < 60; i++) {
			const look = LOOKS[Math.floor(next() * LOOKS.length)]!;
			const before = copy(e.field);
			e.arrange(look, false);
			e.advance(1e-4, null);
			expect(leap(before, e.field), `move ${i}`).toBeLessThan(0.002);
			expect(run(e, next() * 2), `move ${i}`).toBeLessThan(JERK);
		}
		e.arrange(LOOKS[2]!, false);
		run(e, 5);
		same(e.field, table(LOOKS[2]!));
		expect(e.opacity).toBe(1);
	});
	it('can be formed again and again', () => {
		for (const look of LOOKS.slice(1)) {
			const next = random(11);
			const e = settled(look);
			const seconds = e.regroup();
			for (let i = 0; i < 12; i++) {
				expect(run(e, next() * seconds), titled(look)).toBeLessThan(JERK);
				const before = copy(e.field);
				// It never takes longer, however often it is asked for.
				expect(e.regroup(), titled(look)).toBeCloseTo(seconds, 1);
				e.advance(1e-4, null);
				expect(leap(before, e.field), titled(look)).toBeLessThan(0.002);
			}
			run(e, seconds + 0.1);
			expect(e.moving).toBe(false);
			same(e.field, table(look), titled(look));
		}
	});
	it('have names only while everything stands still', () => {
		const e = settled(LOOKS[2]!);
		expect(e.tags).toHaveLength(11);
		const seconds = e.regroup();
		e.advance(FRAME, null);
		expect(e.tags).toEqual([]);
		expect(e.groups).toHaveLength(11);
		run(e, seconds + 0.1);
		expect(e.tags).toHaveLength(11);
	});
	it('are simply there when motion is reduced', () => {
		const e = settled(LOOKS[1]!);
		for (const look of LOOKS) {
			expect(e.arrange(look, true)).toBe(0);
			e.advance(FRAME, null);
			expect(e.moving).toBe(false);
			expect(e.opacity).toBe(1);
			same(e.field, table(look), titled(look));
		}
	});
	it('start from the picture of the tour when the visitor leaves it', () => {
		const e = at(step('networks'), step('networks').duration);
		const before = copy(e.field);
		e.adopt({ by: 'apps', network: 'both' });
		run(e, 2);
		expect(e.field).toEqual(before);
		expect(e.tags).toHaveLength(22);
		e.arrange({ by: 'apps', network: 'mobile' }, false);
		expect(run(e, 4)).toBeLessThan(JERK);
		same(e.field, table({ by: 'apps', network: 'mobile' }));
	});
});
