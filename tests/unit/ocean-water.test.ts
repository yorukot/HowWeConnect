import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { cutAt, WATER } from '../../src/lib/engine/shaders/water';
import { coastAt, depthScale, descentAt, whenAt } from '../../src/lib/ocean/descent';
import subsea from '../../src/lib/ocean/layout/subsea.json';
import {
	shadeAt,
	clarityAt,
	daylightAt,
	daylightShare,
	FROM_ABOVE,
	GREEN_LEFT,
	RED_LEFT,
	throughWater,
	WATER_COLOR,
	wetPart
} from '../../src/lib/ocean/optics';
import { DEEP } from '../../src/lib/ocean/profile';
import { CABLE_RADIUS, fromEarth, onWay, readLarge, troughAt, Way } from '../../src/lib/ocean/way';
import { makeFrame } from '../../src/lib/tour/frame';
import { cameraPosition } from '../../src/lib/world/pose';

const bytes = readFileSync('static/assets/textures/seabed-large.bin');
const way = new Way();
way.large = readLarge(
	bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
);
const FRAMES = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390)];
const eyeOf = (pose: Parameters<typeof cameraPosition>[0]) => fromEarth(cameraPosition(pose, new Vector3()));

describe('light in the water', () => {
	it('takes red first, then green, then blue, and leaves nothing near 1,000 m', () => {
		for (const depth of [5, 30, 100, 400]) {
			const [r, g, b] = daylightAt(depth);
			expect(r).toBeLessThan(g);
			expect(g).toBeLessThan(b);
		}
		expect(daylightAt(0)).toEqual([1, 1, 1]);
		expect(daylightAt(-3)).toEqual([1, 1, 1]);
		expect(daylightAt(1000)[2]).toBeLessThan(0.004);
		expect(daylightShare(200)).toBeLessThan(0.02);
	});

	it('gives endless level water its own color and leaves near things alone', () => {
		const far = throughWater([1, 1, 1], 0, 0, 1e5, 1);
		far.forEach((c, i) => expect(c).toBeCloseTo(WATER_COLOR[i]!, 4));
		const near = throughWater([0.4, 0.3, 0.2], 10, 0, 1e-4, clarityAt(1));
		[0.4, 0.3, 0.2].forEach((c, i) => expect(near[i]).toBeCloseTo(c, 3));
	});

	it('adds up over two parts of a line of sight', () => {
		const whole = throughWater([0.5, 0.5, 0.5], 20, 0.3, 40, 3);
		const behind = throughWater([0.5, 0.5, 0.5], 20 + 0.3 * 15, 0.3, 25, 3);
		const both = throughWater(behind, 20, 0.3, 15, 3);
		whole.forEach((c, i) => expect(both[i]).toBeCloseTo(c, 6));
	});

	it('finds the wet part of a line of sight', () => {
		expect(wetPart([0, 2, 0], [0, -2, 0])).toEqual([2, 4]);
		expect(wetPart([0, 2, 0], [5, 1, 0])).toEqual([0, 0]);
		expect(wetPart([0, -1, 0], [0, -1, 8], 2)).toEqual([0, 2]);
	});

	it('uses the same numbers in the shader', () => {
		expect(WATER).toContain(`FROM_ABOVE = ${FROM_ABOVE.toFixed(3)}`);
		expect(WATER).toContain(`LEFT = vec3(${RED_LEFT.toFixed(3)}, ${GREEN_LEFT.toFixed(3)}, 0.0)`);
		expect(WATER).toContain(`WATER_COLOR = vec3(${WATER_COLOR.map((c) => c.toFixed(6)).join(', ')})`);
	});

	it('opens and shades without leaps', () => {
		expect(cutAt(0)).toBeGreaterThan(1e5);
		expect(cutAt(1)).toBeLessThan(40);
		expect(shadeAt(-2)).toBe(0);
		expect(shadeAt(4000)).toBeCloseTo(1, 3);
		expect(shadeAt(4000, 1)).toBe(0);
	});
});

describe('the ground along the way', () => {
	it('goes through the deep place of the depth model', () => {
		expect(-way.bed(way.drawn)).toBeCloseTo(DEEP.depth, 0);
		const back = fromEarth(onWay(12, -34, 5));
		expect([back.x, back.y, back.z].map((v) => Math.round(v * 1e3) / 1e3)).toEqual([12, -34, 5]);
	});

	it('only goes deeper', () => {
		for (let x = 0; x < way.drawn; x += 7) expect(way.bed(x + 7)).toBeLessThanOrEqual(way.bed(x) + 1e-6);
	});

	it('carries the cable: it neither floats nor sinks away', () => {
		for (let x = 120; x < way.drawn + 60; x += 13.7) {
			const z = way.across(x);
			const r = way.radius(x);
			const under = way.axis(x) - r - way.ground(x, z);
			expect(under).toBeLessThan(1e-6);
			expect(under).toBeGreaterThan(-0.35 * r);
		}
		expect(way.radius(way.drawn)).toBeCloseTo(CABLE_RADIUS.deep, 9);
		expect(troughAt(0)).toBeLessThan(0);
	});

	it('follows the course of the modelled cable beside the deep place', () => {
		for (const [x, z] of subsea.ground.course as [number, number][])
			if (Math.abs(x) < 55) expect(way.across(way.drawn + x)).toBeCloseTo(z, 1);
	});
});

describe('the way down', () => {
	for (const frame of FRAMES) {
		const name = `${frame.width}×${frame.height}`;

		it(`only goes deeper and never jumps, ${name}`, () => {
			const N = 4000;
			let last = descentAt(way, 0, frame);
			let at = eyeOf(last.pose);
			for (let i = 1; i <= N; i++) {
				const next = descentAt(way, i / N, frame);
				const eye = eyeOf(next.pose);
				expect(next.depth).toBeGreaterThan(last.depth);
				expect(next.along).toBeGreaterThanOrEqual(last.along);
				expect(next.km).toBeGreaterThanOrEqual(last.km);
				expect(-eye.y).toBeCloseTo(next.depth, 2);
				// A step is small against what the camera looks at, and so is a turn.
				expect(eye.distanceTo(at)).toBeLessThan(0.08 * next.pose.dist);
				expect(next.pose.quat.angleTo(last.pose.quat)).toBeLessThan(0.012);
				expect(Math.abs(Math.log(next.pose.dist / last.pose.dist))).toBeLessThan(0.02);
				[last, at] = [next, eye];
			}
		});

		it(`stays above the ground, ${name}`, () => {
			for (let i = 0; i <= 600; i++) {
				const { pose } = descentAt(way, i / 600, frame);
				const eye = eyeOf(pose);
				expect(eye.y - way.ground(eye.x, eye.z)).toBeGreaterThan(0.3 * Math.min(1, pose.dist));
			}
			for (let i = 0; i <= 200; i++) {
				const { pose } = coastAt(way, i / 200, frame);
				const eye = eyeOf(pose);
				expect(eye.y).toBeGreaterThan(1.5);
				expect(eye.y - way.ground(eye.x, eye.z)).toBeGreaterThan(1.2);
			}
		});

		it(`ends at the cable and begins where the coast ends, ${name}`, () => {
			const end = descentAt(way, 1, frame);
			const focus = fromEarth(end.pose.focus);
			expect(
				focus.distanceTo(new Vector3(way.drawn, way.axis(way.drawn), way.across(way.drawn)))
			).toBeLessThan(0.02);
			expect(end.lamp).toBe(1);
			expect(end.along).toBeCloseTo(1, 5);
			expect(end.km).toBe(DEEP.km);
			const [a, b] = [coastAt(way, 1, frame), descentAt(way, 0, frame)];
			expect(a.cut).toBe(0);
			expect(eyeOf(a.pose).distanceTo(eyeOf(b.pose))).toBeLessThan(1e-3);
			expect(descentAt(way, whenAt(way, 500, frame), frame).depth).toBeCloseTo(500, 0);
		});

		it(`gives a scale with room for its numbers, ${name}`, () => {
			const scale = depthScale(frame, 700);
			expect(scale.top).toBeGreaterThanOrEqual(0);
			expect(scale.bottom).toBeLessThan(frame.height);
			const named = scale.marks.filter((m) => m.named);
			expect(named.length).toBeGreaterThan(3);
			for (let i = 1; i < named.length; i++) expect(named[i]!.y - named[i - 1]!.y).toBeGreaterThanOrEqual(20);
			expect(scale.marks.find((m) => m.depth === 500)!.passed).toBe(1);
			expect(scale.marks.find((m) => m.depth === 1000)!.passed).toBe(0);
		});
	}

	it('gives the same for the same number', () => {
		const a = descentAt(way, 0.437, FRAMES[0]!);
		descentAt(way, 0.9, FRAMES[0]!);
		expect(descentAt(way, 0.437, FRAMES[0]!)).toEqual(a);
	});
});
