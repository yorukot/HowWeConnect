import { describe, expect, it } from 'vitest';
import stored from '../../src/lib/data/ocean-profile.json';
import { CABLES } from '../../src/lib/engine/cables';
import {
	atDepth,
	COMPRESSION,
	DEEP,
	DEPTH_MARKS,
	depthAt,
	descent,
	DRAWN_WAY,
	drawnAt,
	firstAt,
	LEFT_OUT,
	LENGTH,
	LENGTH_KM,
	PROFILE,
	shareOfCourse,
	SHORE_KM,
	slopeAt
} from '../../src/lib/ocean/profile';
import { PACIFIC_LINE } from '../../src/lib/ocean/pacific';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { DEG, geoToUnit } from '../../src/lib/world/math';

const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe('the stored profile', () => {
	it('belongs to the course that the globe draws', () => {
		expect(CABLES.some((c) => c.id === stored.cable)).toBe(true);
		const line = (PACIFIC_LINE.length * EARTH_RADIUS) / 1000;
		expect(Math.abs(line - LENGTH_KM - SHORE_KM)).toBeLessThan(5);
		// The deep place lies on the line, and the share of the course leads there.
		const deep = geoToUnit(DEEP.lat, DEEP.lon);
		expect(PACIFIC_LINE.point(shareOfCourse(DEEP.km)).angleTo(deep) / DEG).toBeLessThan(0.03);
	});

	it('runs from the waterline to California', () => {
		const { km, depth } = PROFILE;
		for (let i = 1; i < km.length; i++) expect(km[i]).toBeGreaterThan(km[i - 1]!);
		expect(km.at(-1)).toBeCloseTo(LENGTH_KM, 0);
		expect(depth[0]).toBeLessThan(0);
		expect(Math.abs(depthAt(0))).toBeLessThan(3);
		expect(depthAt(-1)).toBeLessThan(0);
		expect(shareOfCourse(LENGTH_KM)).toBe(1);
	});

	it('agrees with what is known of the sea floor on the way', () => {
		const most = (from: number, to: number) =>
			Math.max(...PROFILE.km.flatMap((k, i) => (k >= from && k <= to ? PROFILE.depth[i]! : [])));
		// Shelf off Yilan, southern Okinawa Trough, Shikoku Basin.
		expect(depthAt(10)).toBeGreaterThan(40);
		expect(depthAt(10)).toBeLessThan(120);
		expect(most(0, 600)).toBeGreaterThan(1500);
		expect(most(0, 600)).toBeLessThan(2300);
		expect(DEEP.depth).toBeGreaterThan(4500);
		expect(DEEP.depth).toBeLessThan(4900);
		// The trench east of Japan is the deepest part of the course.
		expect(most(0, LENGTH_KM)).toBeGreaterThan(6500);
		expect(most(0, LENGTH_KM)).toBeLessThan(9000);
	});

	it('is flat around the deep place', () => {
		for (const km of [-8, -4, 4, 8]) expect(Math.abs(depthAt(DEEP.km + km) - DEEP.depth)).toBeLessThan(25);
		expect(Math.abs(slopeAt(DEEP.km, 10))).toBeLessThan(0.004);
	});
});

describe('firstAt', () => {
	it('is the inverse of the depth on the first descent', () => {
		for (const depth of [1, 37, 100, 500, 1000, 2000, 2500, 4000, 4690, 5000, 6000]) {
			const km = firstAt(depth)!;
			expect(depthAt(km)).toBeCloseTo(depth, 3);
			for (const t of steps(40).slice(0, -1)) expect(depthAt(km * t)).toBeLessThan(depth);
		}
		expect(firstAt(0)).toBe(0);
		expect(firstAt(20_000)).toBeUndefined();
	});

	it('gives marks that the way really passes', () => {
		expect(DEPTH_MARKS.map((m) => m.depth)).toEqual([0, 100, 500, 1000, 2000, 4000]);
		for (const { depth, km } of DEPTH_MARKS) expect(Math.abs(depthAt(km) - depth)).toBeLessThan(3);
		expect(firstAt(5000)!).toBeGreaterThan(DEEP.km);
	});
});

describe('the way down', () => {
	it('only grows, and always tells the true depth at its distance', () => {
		let last = descent(0);
		expect(last).toMatchObject({ depth: 0, km: 0, along: 0, x: 0 });
		for (const t of steps(1000).slice(1)) {
			const now = descent(t);
			expect(now.depth).toBeGreaterThan(last.depth);
			expect(now.km).toBeGreaterThanOrEqual(last.km);
			expect(now.along).toBeGreaterThan(last.along);
			expect(now.slope).toBeGreaterThanOrEqual(0);
			expect(Math.abs(depthAt(now.km) - now.depth)).toBeLessThan(1e-6 + (now.km === 0 ? 3 : 0));
			last = now;
		}
		expect(last).toMatchObject({ depth: DEEP.depth, km: DEEP.km, along: 1, slope: 0 });
		expect(atDepth(-5).depth).toBe(0);
		expect(atDepth(1e5).depth).toBe(DEEP.depth);
	});

	it('says what it leaves out', () => {
		const [arc] = LEFT_OUT;
		// The rise over the Ryukyu Arc.
		expect(arc!.toKm - arc!.fromKm).toBeGreaterThan(500);
		expect(depthAt(arc!.fromKm)).toBeCloseTo(arc!.depth, 3);
		expect(depthAt(arc!.toKm)).toBeCloseTo(arc!.depth, 3);
		const gaps = LEFT_OUT.reduce((sum, s) => sum + s.toKm - s.fromKm, 0);
		expect((COMPRESSION.shown / COMPRESSION.all) * DEEP.km).toBeCloseTo(DEEP.km - gaps, 0);
	});
});

describe('the drawing', () => {
	it('keeps heights and shortens the way', () => {
		for (const t of steps(50)) {
			const { x, depth } = descent(t);
			expect(Math.abs(drawnAt(x) - depth)).toBeLessThan(0.05);
		}
		expect(COMPRESSION.all).toBeGreaterThan(40);
		expect(COMPRESSION.all).toBeLessThan(200);
		expect(COMPRESSION.shown).toBeLessThan(COMPRESSION.all);
	});

	it('has land behind the beach, slopes for the eye, and a level plain at the end', () => {
		const { depthAt: drawn, length } = DRAWN_WAY;
		expect(length).toBe(LENGTH);
		expect(drawn(-500)).toBeLessThan(-3);
		expect(drawn(length + 4000)).toBe(DEEP.depth);
		let last = drawn(-900);
		for (let x = -880; x <= length + 200; x += 20) {
			const now = drawn(x);
			const slope = (now - last) / 20;
			expect(slope).toBeGreaterThanOrEqual(0);
			expect(slope).toBeLessThan(0.62);
			last = now;
		}
		expect((drawn(length) - drawn(length - 40)) / 40).toBeLessThan(0.05);
	});
});
