import { describe, expect, it } from 'vitest';
import {
	BYTES,
	countToReach,
	devicesFor,
	meanBytesPerSecond,
	rowLength,
	secondsInYear,
	zettabytes
} from '#lib/physics/quantities.ts';
import { SessionClock, transferredGigabytes } from '#lib/physics/session.ts';

const HDD_UM = 19_990n;

describe('decimal byte conversions', () => {
	it('uses powers of ten', () => {
		expect(BYTES.TB).toBe(1_000_000_000_000n);
		expect(BYTES.ZB / BYTES.TB).toBe(1_000_000_000n);
	});
	it('parses decimal zettabytes exactly', () => {
		expect(zettabytes('1')).toBe(10n ** 21n);
		expect(zettabytes('9.2')).toBe(9_200_000_000_000_000_000_000n);
		expect(zettabytes('7.5') + zettabytes('1.7')).toBe(zettabytes('9.2'));
		expect(zettabytes('9.2') / BYTES.GB).toBe(9_200_000_000_000n);
		expect(() => zettabytes('9,2')).toThrow(RangeError);
	});
});

describe('hard drives', () => {
	it('needs one billion 1 TB drives for a zettabyte', () => {
		expect(devicesFor(zettabytes('1'), BYTES.TB)).toBe(1_000_000_000n);
		expect(devicesFor(zettabytes('9.2'), BYTES.TB)).toBe(9_200_000_000n);
	});
	it('stacks to 19,990 km, and 183,908 km for 9.2 ZB', () => {
		expect(rowLength(1_000_000_000n, HDD_UM)).toBe(19_990_000);
		expect(rowLength(9_200_000_000n, HDD_UM)).toBe(183_908_000);
		expect(rowLength(100n, HDD_UM)).toBeCloseTo(1.999, 9);
	});
	it('reaches each milestone with the stated number of drives', () => {
		expect(countToReach(508, HDD_UM)).toBe(25_413);
		expect(countToReach(11_000, HDD_UM)).toBe(550_276);
		expect(countToReach(400_000, HDD_UM)).toBe(20_010_006);
		expect(countToReach(2_000_000, HDD_UM)).toBe(100_050_026);
	});
});

describe('the drives of a whole year', () => {
	it('are 9.2 billion, in a stack of 183,908 km', () => {
		const drives = devicesFor(zettabytes('9.2'), BYTES.TB);
		expect(drives).toBe(9_200_000_000n);
		expect(rowLength(drives, HDD_UM)).toBe(183_908_000);
	});
	it('rounds a partly filled device up', () => {
		expect(devicesFor(BYTES.TB + 1n, BYTES.TB)).toBe(2n);
	});
});

describe('traffic rate', () => {
	it('averages 291.73 TB per second over 2026', () => {
		expect(secondsInYear(2026)).toBe(31_536_000);
		expect(secondsInYear(2028)).toBe(31_622_400);
		const rate = meanBytesPerSecond(zettabytes('9.2'), 2026);
		expect(rate / 1e12).toBeCloseTo(291.7301, 4);
		expect(Math.round(rate / 1e12)).toBe(292);
	});
});

describe('session clock', () => {
	const fake = () => {
		const t = { mono: 5000, wall: 1_000_000 };
		return { t, clock: { monotonic: () => t.mono, wall: () => t.wall } };
	};
	it('measures from arrival', () => {
		const { t, clock } = fake();
		const session = new SessionClock(clock);
		t.mono += 12_500;
		t.wall += 12_500;
		expect(session.elapsed()).toBe(12.5);
		expect(transferredGigabytes(10, 291.73e12)).toBeCloseTo(2_917_300, 3);
	});
	it('counts time the monotonic clock slept through', () => {
		const { t, clock } = fake();
		const session = new SessionClock(clock);
		t.mono += 1000;
		t.wall += 600_000;
		expect(session.elapsed()).toBe(600);
	});
	it('ignores wall-clock corrections and never runs backwards', () => {
		const { t, clock } = fake();
		const session = new SessionClock(clock);
		t.mono += 60_000;
		t.wall += 60_000;
		expect(session.elapsed()).toBe(60);
		t.wall -= 3_600_000;
		t.mono += 1000;
		expect(session.elapsed()).toBe(61);
		t.wall += 400 * 86_400_000;
		expect(session.elapsed()).toBe(61);
	});
});
