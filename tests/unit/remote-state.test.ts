import { describe, expect, it } from 'vitest';
import {
	blendRemote,
	cloneRemote,
	copyRemote,
	presentRemote,
	type Remote,
	REMOTE_STILL,
	remoteSignal
} from '#lib/remote/state.ts';

const make = (part: Partial<Remote>): Remote => ({ ...cloneRemote(REMOTE_STILL), ...part });
const at = (a: Remote, b: Remote, t: number) => blendRemote(a, b, t, cloneRemote(REMOTE_STILL));
const steps = Array.from({ length: 201 }, (_, i) => i / 200);

describe('the state of Part 06', () => {
	it('rests with nothing in the picture', () => {
		expect(presentRemote(REMOTE_STILL)).toBe(false);
		expect(presentRemote(make({ ship: 0.5 }))).toBe(true);
		expect(presentRemote(make({ swarm: 1 }))).toBe(true);
	});

	it('blends plain numbers evenly and ends exactly', () => {
		const a = make({ first: 1, shell: 0.2, passengers: 1 });
		const b = make({ first: 1, shell: 1, passengers: 10 });
		expect(at(a, b, 0)).toEqual(a);
		expect(at(a, b, 1)).toEqual(b);
		expect(at(a, b, 0.25).shell).toBeCloseTo(0.4, 12);
		expect(at(a, b, 0.5).passengers).toBeCloseTo(5.5, 12);
		expect(at(a, b, 0.5).first).toBe(1);
	});

	it('may write into one of the two', () => {
		const a = make({
			ship: 1,
			flown: 5,
			signals: [
				remoteSignal('ship', 0.3),
				...cloneRemote(REMOTE_STILL).signals.slice(1)
			] as unknown as Remote['signals']
		});
		const b = make({ ship: 0.4, flown: 6 });
		const apart = at(a, b, 0.3);
		expect(blendRemote(cloneRemote(a), b, 0.3, cloneRemote(a))).toEqual(apart);
		const into = cloneRemote(a);
		expect(blendRemote(into, b, 0.3, into)).toEqual(apart);
		const other = cloneRemote(b);
		expect(blendRemote(a, other, 0.3, other)).toEqual(apart);
	});

	it('copies without sharing signals', () => {
		const a = make({ station: 1 });
		const b = cloneRemote(a);
		b.signals[0].glow = 0.7;
		expect(a.signals[0].glow).toBe(0);
		copyRemote(b, a);
		expect(a.signals[0].glow).toBe(0.7);
		b.signals[0].glow = 0.1;
		expect(a.signals[0].glow).toBe(0.7);
	});
});

describe('clocks', () => {
	it('run on smoothly from one step into the next', () => {
		const a = make({ second: 1, orbit: 100 });
		const b = make({ second: 1, orbit: 110 });
		expect(at(a, b, 0.5).orbit).toBeCloseTo(105, 9);
		expect(at(a, b, 0.5).second).toBe(1);
	});

	it('never leap while something follows them', () => {
		const a = make({ second: 1, swarm: 0.5, first: 1, orbit: 10 });
		const b = make({ second: 1, swarm: 1, first: 1, orbit: 900 });
		let before = at(a, b, 0);
		for (const t of steps) {
			const now = at(a, b, t);
			const seen = Math.max(before.second, before.swarm, now.second, now.swarm);
			if (Math.abs(now.orbit - before.orbit) > 20) expect(seen).toBeLessThan(0.02);
			expect(Math.abs(now.second - before.second)).toBeLessThan(0.03);
			// What follows another clock is not disturbed.
			expect(now.first).toBe(1);
			before = now;
		}
		expect(at(a, b, 0.5).second).toBeCloseTo(0, 9);
	});

	it('are those of the one that can be seen', () => {
		const a = make({ ship: 1, flown: 300 });
		const b = make({ home: 1, flown: 0 });
		expect(at(a, b, 0.9).flown).toBe(300);
		expect(at(b, a, 0.1).flown).toBe(300);
		expect(at(a, b, 1).flown).toBe(0);
	});

	it('change the note about the time lapse at once', () => {
		const a = make({ swarm: 1, lapse: 1, orbit: 0 });
		const b = make({ swarm: 1, lapse: 10, orbit: 5 });
		expect(steps.every((t) => [1, 10].includes(at(a, b, t).lapse))).toBe(true);
	});
});

describe('signals', () => {
	const withSignal = (s: ReturnType<typeof remoteSignal>) => {
		const r = cloneRemote(REMOTE_STILL);
		Object.assign(r.signals[0], s);
		return r;
	};

	it('slide along a course over a short piece', () => {
		const now = at(withSignal(remoteSignal('first', 0.5)), withSignal(remoteSignal('first', 0.54)), 0.5);
		expect(now.signals[0]).toEqual({ on: 'first', at: 0.52, glow: 1, trail: 0, from: 0 });
	});

	it('fade out before they appear on another course, and never leap', () => {
		const a = withSignal(remoteSignal('first', 0.2, 1, 0.5));
		for (const b of [withSignal(remoteSignal('ship', 0.8)), withSignal(remoteSignal('first', 0.9))]) {
			let before = at(a, b, 0).signals[0];
			for (const t of steps) {
				const now = at(a, b, t).signals[0];
				if (now.on !== before.on || Math.abs(now.at - before.at) > 0.06) {
					expect(before.glow).toBeLessThan(0.02);
					expect(now.glow).toBeLessThan(0.02);
				}
				before = { ...now };
			}
			expect(before.glow).toBe(1);
		}
	});
});
