import { describe, expect, it } from 'vitest';
import {
	activeAt,
	CAPACITY,
	DEMONSTRATION,
	Flow,
	glowOf,
	MEGABITS_PER_UNIT,
	orderOf,
	PASSAGE,
	type Schedule,
	type Seat,
	shareOf,
	STATES,
	UNIT_SPEED,
	UNITS_PER_SECOND,
	withActive
} from '#lib/remote/sharing.ts';

/** A cabin for the tests: 31 rows with two aisles, 2 + 4 + 2. */
const ACROSS = [-2.5, -2, -0.85, -0.3, 0.3, 0.85, 2, 2.5];
const ROWS = 31;
const SEATS: readonly Seat[] = Array.from({ length: ROWS * 8 }, (_, i) => ({
	x: 12 - Math.floor(i / 8) * 0.81,
	z: ACROSS[i % 8]!
}));
const ORDER = orderOf(SEATS, 123);
/** From the antenna at the crown to a place above the aisle, then to the seat. */
const REACH = ORDER.map((i) => 4 + Math.abs(SEATS[i]!.x) + Math.abs(SEATS[i]!.z));

const constant = (active: number): Schedule => [{ from: 0, active }];
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

describe('the share of each passenger', () => {
	it('is the capacity divided by the number of active ones', () => {
		expect(STATES.map(shareOf)).toEqual([200, 20, 4, 2, 1]);
		expect(UNITS_PER_SECOND * MEGABITS_PER_UNIT).toBe(CAPACITY);
	});

	it('is what arrives at each device, counted unit by unit', () => {
		for (const n of STATES) {
			const flow = new Flow(constant(n), REACH);
			// Whole rounds: 10 s bring 400 units, two to each of 200 devices.
			const [from, to] = [20, 30];
			const [a, b] = [flow.received(from), flow.received(to)];
			const got = b.map((x, i) => x - a[i]!);
			for (let rank = 0; rank < REACH.length; rank++) {
				const megabits = (got[rank]! * MEGABITS_PER_UNIT) / (to - from);
				expect(megabits, `${n}, rank ${rank}`).toBeCloseTo(rank < n ? shareOf(n) : 0, 9);
			}
			expect((sum(got) * MEGABITS_PER_UNIT) / (to - from)).toBeCloseTo(CAPACITY, 9);
		}
	});
});

describe('seats', () => {
	it('come each exactly once, our passenger first', () => {
		expect(ORDER[0]).toBe(123);
		expect([...ORDER].sort((a, b) => a - b)).toEqual(SEATS.map((_, i) => i));
		expect(orderOf(SEATS, 123)).toEqual(ORDER);
	});

	it('that are active contain those of every smaller number', () => {
		for (const [i, n] of STATES.entries()) {
			const active = SEATS.map((_, seat) => glowOf(ORDER.indexOf(seat), n) === 1);
			expect(active.filter(Boolean)).toHaveLength(n);
			const fewer = STATES[i - 1];
			if (fewer) for (const seat of ORDER.slice(0, fewer)) expect(active[seat]).toBe(true);
		}
	});

	it('are spread over the whole cabin', () => {
		for (const n of [10, 50, 100, 200]) {
			const active = ORDER.slice(0, n).map((i) => SEATS[i]!);
			// Five stretches of the cabin, and its two sides: none has much more than its share.
			const stretches = [0, 0, 0, 0, 0];
			for (const s of active) stretches[Math.min(4, Math.floor((12.01 - s.x) / ((ROWS * 0.81) / 5)))]!++;
			for (const count of stretches) {
				expect(count / n, `${n}: ${stretches.join()}`).toBeGreaterThanOrEqual(0.1);
				expect(count / n, `${n}: ${stretches.join()}`).toBeLessThanOrEqual(0.3);
			}
			const port = active.filter((s) => s.z < 0).length;
			expect(port / n, `${n}`).toBeGreaterThan(0.35);
			expect(port / n, `${n}`).toBeLessThan(0.65);
		}
	});
});

describe('the number of active passengers', () => {
	it('passes through all states and rests at each', () => {
		DEMONSTRATION.forEach(({ from, active }, i) => {
			expect(active).toBe(STATES[i]);
			expect(activeAt(DEMONSTRATION, from + PASSAGE)).toBe(active);
			const next = DEMONSTRATION[i + 1];
			if (next) expect(activeAt(DEMONSTRATION, next.from)).toBe(active);
		});
		expect(activeAt(DEMONSTRATION, 1e4)).toBe(200);
		expect(activeAt(DEMONSTRATION, -3)).toBe(1);
	});

	it('changes smoothly and only upwards', () => {
		let before = 1;
		for (let t = 0; t < 24; t += 1 / 60) {
			const now = activeAt(DEMONSTRATION, t);
			expect(now).toBeGreaterThanOrEqual(before - 1e-9);
			expect(now / before).toBeLessThan(1.11);
			before = now;
		}
	});

	it('can be chosen at any moment, even within a passage', () => {
		let schedule = withActive(constant(10), 5, 200);
		schedule = withActive(schedule, 5.8, 50);
		const turning = activeAt(schedule, 5.8);
		expect(turning).toBeGreaterThan(10);
		expect(turning).toBeLessThan(200);
		expect(activeAt(schedule, 5.8 - 1e-6)).toBeCloseTo(turning, 3);
		expect(activeAt(schedule, 5.8 + 1e-6)).toBeCloseTo(turning, 3);
		expect(activeAt(schedule, 8)).toBe(50);
	});

	it('lights devices one after the other', () => {
		expect(glowOf(0, 1)).toBe(1);
		expect(glowOf(1, 1)).toBe(0);
		expect(glowOf(12, 12.4)).toBeCloseTo(0.4, 9);
	});
});

describe('units of data', () => {
	const SCHEDULES: Record<string, Schedule> = {
		demonstration: DEMONSTRATION,
		falling: [
			{ from: 0, active: 200 },
			{ from: 3.3, active: 10 },
			{ from: 6, active: 1 }
		],
		hasty: withActive(withActive(withActive(constant(1), 2, 200), 2.7, 5), 3.1, 120)
	};

	it.each(Object.keys(SCHEDULES))('%s: what enters either is on its way or has arrived', (id) => {
		const flow = new Flow(SCHEDULES[id]!, REACH);
		for (let t = 0; t < 26; t += 0.317) {
			const way = flow.underway(t);
			expect(way.length + sum(flow.received(t)), `${t}`).toBe(flow.entered(t));
			expect(new Set(way.map((u) => u.number)).size).toBe(way.length);
		}
		expect(flow.entered(-0.1)).toBe(0);
		expect(flow.underway(-0.1)).toEqual([]);
	});

	it('enter at the same rate and move at the same speed, however many share them', () => {
		for (const n of STATES) {
			const flow = new Flow(constant(n), REACH);
			for (const t of [5, 11.3, 20]) {
				expect(flow.entered(t + 2) - flow.entered(t)).toBe(2 * UNITS_PER_SECOND);
				const later = new Map(flow.underway(t + 0.1).map((u) => [u.number, u.at]));
				for (const { number, at } of flow.underway(t))
					if (later.has(number)) expect(later.get(number)! - at).toBeCloseTo(0.1 * UNIT_SPEED, 9);
				// On the first metres, before anything branches off, they follow at equal distances.
				const start = flow.underway(t).filter((u) => u.at < 3);
				for (let i = 1; i < start.length; i++)
					expect(start[i]!.at - start[i - 1]!.at).toBeCloseTo(UNIT_SPEED / UNITS_PER_SECOND, 9);
			}
		}
	});

	it('go to active devices only, in turn', () => {
		for (const n of STATES) {
			const flow = new Flow(constant(n), REACH);
			for (let unit = 0; unit < 3 * n; unit++) expect(flow.rankOf(unit)).toBe(unit % n);
		}
		const flow = new Flow(DEMONSTRATION, REACH);
		for (let unit = 0; unit < 24 * UNITS_PER_SECOND; unit++)
			expect(flow.rankOf(unit)).toBeLessThan(activeAt(DEMONSTRATION, unit / UNITS_PER_SECOND));
	});

	it('are the same whatever was asked before', () => {
		const [a, b] = [new Flow(DEMONSTRATION, REACH), new Flow(DEMONSTRATION, REACH)];
		b.underway(23);
		b.received(2);
		for (const t of [17.2, 3, 9.99]) expect(a.underway(t)).toEqual(b.underway(t));
	});

	it('make the device light up when they arrive, and fade between', () => {
		const flow = new Flow(constant(50), REACH);
		const arrival = 7 / UNITS_PER_SECOND + REACH[7]! / UNIT_SPEED;
		expect(flow.pulse(7, arrival - 0.01)).toBe(0);
		expect(flow.pulse(7, arrival + 1e-6)).toBeCloseTo(1, 4);
		expect(flow.pulse(7, arrival + 0.25)).toBeCloseTo(0.5, 4);
		expect(flow.pulse(7, arrival + 0.6)).toBe(0);
		expect(flow.pulse(60, 12)).toBe(0);
	});
});
