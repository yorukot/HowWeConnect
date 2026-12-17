import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import region from '../../data/processed/ocean/region.json';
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

/**
 * Depth below the course in the relief from Taiwan to the deep place. It comes from ETOPO 2022, the profile from
 * GEBCO_2026, so each checks the other.
 */
const relief = (() => {
	const file = readFileSync(new URL('../../data/processed/ocean/region.npz', import.meta.url));
	const array = inflateRawSync(file.subarray(30 + file.readUInt16LE(26) + file.readUInt16LE(28)));
	const start = 10 + array.readUInt16LE(8);
	const [rows, columns] = region.shape as [number, number];
	const perDegree = 3600 / region.cellArcSeconds;
	return (km: number) => {
		const { x, y, z } = PACIFIC_LINE.point(shareOfCourse(km));
		const row = Math.floor((region.north - Math.asin(y) / DEG) * perDegree);
		const column = Math.floor((Math.atan2(-z, x) / DEG - region.west) * perDegree);
		expect(row >= 0 && row < rows && column >= 0 && column < columns).toBe(true);
		return -array.readInt16LE(start + 2 * (row * columns + column)) * region.scale;
	};
})();

/** The large forms on the way to the deep place, found in the relief: kilometers and depth. */
const FORMS = (() => {
	const all = Array.from({ length: Math.floor(DEEP.km / 2) }, (_, i) => ({
		km: 2 * i,
		depth: relief(2 * i)
	}));
	const most = (from: typeof all, sign: 1 | -1) =>
		from.reduce((a, b) => (sign * b.depth > sign * a.depth ? b : a));
	const trench = most(all, 1);
	const ridge = most(
		all.filter(({ km }) => km > 100 && km < trench.km),
		-1
	);
	const trough = most(
		all.filter(({ km }) => km < ridge.km),
		1
	);
	return { trough, ridge, trench };
})();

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
		// The course begins on the beach, so there may be no land before the waterline.
		expect(depth[0]).toBeLessThanOrEqual(0);
		expect(Math.abs(depthAt(0))).toBeLessThan(3);
		expect(depthAt(-1)).toBeLessThanOrEqual(0);
		expect(shareOfCourse(LENGTH_KM)).toBe(1);
	});

	it('lies on the relief of the other model', () => {
		const off = [];
		for (let km = 60; km < DEEP.km; km += 5) off.push(Math.abs(depthAt(km) - relief(km)));
		off.sort((a, b) => a - b);
		expect(off[Math.floor(off.length / 2)]).toBeLessThan(30);
		expect(off[Math.floor(off.length * 0.95)]).toBeLessThan(300);
	});

	it('passes shelf, trough, ridge and trench, none of them smoothed away', () => {
		const { trough, ridge, trench } = FORMS;
		// Depth of a shelf.
		expect(depthAt(8)).toBeGreaterThan(20);
		expect(depthAt(8)).toBeLessThan(200);
		// No deeper than the greatest depths published for the Okinawa Trough and the Ryukyu Trench.
		expect(trough.depth).toBeGreaterThan(1500);
		expect(trough.depth).toBeLessThan(2716);
		expect(ridge.depth).toBeLessThan(1000);
		expect(trench.depth).toBeGreaterThan(6000);
		expect(trench.depth).toBeLessThan(7460);
		for (const { km, depth } of [trough, ridge, trench]) {
			const near = PROFILE.depth.filter((_, i) => Math.abs(PROFILE.km[i]! - km) < 15);
			const closest = Math.min(...near.map((d) => Math.abs(d - depth)));
			expect(closest, `km ${km}`).toBeLessThan(60);
		}
		expect(Math.max(...PROFILE.depth.filter((_, i) => PROFILE.km[i]! < DEEP.km))).toBeGreaterThan(
			trench.depth - 60
		);
	});

	it('has the deep place in the middle of a wide plain beyond the trench', () => {
		expect(DEEP.km).toBeGreaterThan(FORMS.trench.km);
		const depths = (from: number, to: number, of: (km: number) => number) =>
			Array.from({ length: to - from + 1 }, (_, i) => of(DEEP.km + from + i));
		for (const of of [depthAt, relief]) {
			const plain = depths(-50, 50, of);
			expect(Math.max(...plain) - Math.min(...plain)).toBeLessThan(300);
			// Behind the plain the floor rises.
			expect(Math.min(...depths(60, 100, of))).toBeLessThan(Math.min(...plain) - 300);
		}
		expect(Math.abs(slopeAt(DEEP.km, 10))).toBeLessThan(0.01);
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
		expect(DEPTH_MARKS.map((m) => m.depth)).toEqual([0, 100, 500, 1000, 2000, 4000, 5000]);
		for (const { depth, km } of DEPTH_MARKS) {
			expect(Math.abs(depthAt(km) - depth)).toBeLessThan(3);
			expect(km).toBeLessThan(DEEP.km);
		}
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
		const over = (at: number) => LEFT_OUT.find((s) => s.fromKm < at && s.toKm > at)!;
		const [trench, ridge] = [over(FORMS.trench.km), over(FORMS.ridge.km)];
		expect(trench.toKm).toBe(DEEP.km);
		expect(ridge.toKm).toBeLessThan(trench.fromKm);
		for (const { fromKm, toKm, depth } of [trench, ridge]) {
			expect(depthAt(fromKm)).toBeCloseTo(depth, 3);
			expect(depthAt(toKm)).toBeCloseTo(depth, 3);
		}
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
