import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { geoToUnit, lookFrom, surfaceFrame, track } from '#lib/world/math.ts';
import { View } from '#lib/engine/view.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { blendPose, cameraPosition, clonePose, copyPose, type Pose, zoomPath } from '#lib/world/pose.ts';

const R = 6_371_000;
const taipei = surfaceFrame(25.034, 121.5645, R);
const globe: Pose = {
	focus: new Vector3(),
	dist: 3.4e7,
	quat: lookFrom(
		{ up: new Vector3(0, 1, 0), north: new Vector3(1, 0, 0), east: new Vector3(0, 0, 1) },
		40,
		18
	),
	shiftX: 0.2,
	shiftY: 0
};
const drive: Pose = {
	focus: taipei.origin.clone(),
	dist: 0.4,
	quat: lookFrom(taipei, 215, 28),
	shiftX: 0,
	shiftY: 0
};

describe('local frame', () => {
	it('is orthonormal and points the right way', () => {
		expect(taipei.up.length()).toBeCloseTo(1, 12);
		expect(taipei.east.dot(taipei.north)).toBeCloseTo(0, 12);
		const northward = geoToUnit(25.1, 121.5645).sub(geoToUnit(25.034, 121.5645));
		expect(northward.dot(taipei.north)).toBeGreaterThan(0);
		const eastward = geoToUnit(25.034, 121.7).sub(geoToUnit(25.034, 121.5645));
		expect(eastward.dot(taipei.east)).toBeGreaterThan(0);
	});
	it('puts the camera at the requested bearing and elevation', () => {
		const p = cameraPosition(drive, new Vector3()).sub(taipei.origin);
		expect(p.length()).toBeCloseTo(0.4, 6);
		expect(p.dot(taipei.up) / 0.4).toBeCloseTo(Math.sin((28 * Math.PI) / 180), 6);
		expect(p.dot(taipei.north)).toBeLessThan(0);
		expect(p.dot(taipei.east)).toBeLessThan(0);
	});
});

describe('zoom path', () => {
	it('meets both ends exactly', () => {
		const a = zoomPath(R, 3.4e7, 0.4, 0);
		const b = zoomPath(R, 3.4e7, 0.4, 1);
		expect(a.remaining).toBe(R);
		expect(b.remaining).toBe(0);
		expect(b.dist).toBe(0.4);
		expect(zoomPath(R, 3.4e7, 0.4, 1 - 1e-12).dist).toBeCloseTo(0.4, 6);
		expect(zoomPath(R, 3.4e7, 0.4, 1e-12).remaining / R).toBeCloseTo(1, 6);
	});
	it('rises before crossing between two distant close-ups', () => {
		const mid = zoomPath(4e7, 0.4, 0.2, 0.5);
		expect(mid.dist).toBeGreaterThan(1e7);
	});
	it('is monotone when only the scale changes', () => {
		let last = Infinity;
		for (let t = 0; t <= 1; t += 0.05) {
			const { dist } = zoomPath(0, 1000, 1, t);
			expect(dist).toBeLessThanOrEqual(last);
			last = dist;
		}
	});
});

describe('blended pose', () => {
	it('keeps millimetre precision when it lands', () => {
		const out = clonePose(globe);
		blendPose(globe, drive, 0.999999999, out);
		expect(out.focus.distanceTo(drive.focus)).toBeLessThan(1e-3);
		blendPose(globe, drive, 1, out);
		expect(out.focus.equals(drive.focus)).toBe(true);
	});
	it('can restart from any intermediate state without a jump', () => {
		const mid = clonePose(globe);
		blendPose(globe, drive, 0.43, mid);
		const resumed = clonePose(globe);
		blendPose(mid, globe, 0, resumed);
		expect(resumed.focus.distanceTo(mid.focus)).toBeLessThan(1e-3);
		expect(resumed.dist).toBeCloseTo(mid.dist, 3);
	});
});

describe('keyframe track', () => {
	it('passes through its keys and never overshoots', () => {
		const f = track([
			[0, 0],
			[1, 2],
			[2, 2.1],
			[4, 9]
		]);
		expect(f(1)).toBeCloseTo(2);
		expect(f(-1)).toBe(0);
		expect(f(99)).toBe(9);
		let last = 0;
		for (let t = 0; t <= 4; t += 0.01) {
			expect(f(t)).toBeGreaterThanOrEqual(last - 1e-12);
			last = f(t);
		}
	});
});

describe('a longer lens', () => {
	const pose = (lens?: number): Pose => ({
		focus: new Vector3(0, 0, EARTH_RADIUS),
		dist: 2,
		quat: new Quaternion(),
		shiftX: 0,
		shiftY: 0,
		...(lens ? { lens } : {})
	});

	it('keeps the size of what lies in the plane of the focus and flattens the rest', () => {
		const [short, long] = [new View(), new View()];
		for (const v of [short, long]) Object.assign(v, { width: 1000, height: 800 });
		short.update(pose());
		long.update(pose(5));
		const across = (v: View, z: number) =>
			v.project(new Vector3(0.3, 0, EARTH_RADIUS + z), new Vector3()).x - 500;
		expect(across(long, 0)).toBeCloseTo(across(short, 0), 6);
		expect(across(short, 1) / across(short, 0)).toBeCloseTo(2, 6);
		expect(across(long, 1) / across(long, 0)).toBeCloseTo(10 / 9, 6);
		expect(long.metresPerPixel()).toBeCloseTo(short.metresPerPixel(), 12);
	});

	it('is blended by ratio, and poses without one stay without', () => {
		expect(blendPose(pose(), pose(4), 0.5, clonePose(pose())).lens).toBeCloseTo(2);
		expect('lens' in blendPose(pose(), pose(), 0.5, clonePose(pose(3)))).toBe(false);
		expect('lens' in copyPose(pose(), clonePose(pose(3)))).toBe(false);
	});
});
