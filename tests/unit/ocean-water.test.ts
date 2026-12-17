import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { threads } from '../../src/lib/engine/actors/thread';
import { cutAt, WATER } from '../../src/lib/engine/shaders/water';
import { blockPose, depthScale, descentAt, DOWN, whenAt } from '../../src/lib/ocean/descent';
import subsea from '../../src/lib/ocean/layout/subsea.json';
import {
	shadeAt,
	clarityAt,
	DARKEST,
	daylightAt,
	daylightShare,
	FROM_ABOVE,
	GREEN_LEFT,
	RED_LEFT,
	throughWater,
	WATER_COLOR,
	wetPart
} from '../../src/lib/ocean/optics';
import { DEEP, drawnAt, LENGTH } from '../../src/lib/ocean/profile';
import { CALM, copyOcean, blendOcean, cloneOcean } from '../../src/lib/ocean/state';
import {
	BLOCK,
	blockFor,
	CABLE_RADIUS,
	fromEarth,
	onWay,
	readLarge,
	STATION,
	STEEPER,
	troughAt,
	Way
} from '../../src/lib/ocean/way';
import { makeFrame } from '../../src/lib/tour/frame';
import landing from '../../src/lib/ocean/layout/landing.json';
import { View } from '../../src/lib/engine/view';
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
		far.forEach((c, i) => expect(c).toBeCloseTo(WATER_COLOR[i]! + DARKEST[i]!, 4));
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

	it('goes into the water gently and evenly', () => {
		for (let x = 1; x < 250; x++) {
			const bend = way.slope(x + 10) - way.slope(x);
			expect(bend).toBeLessThan(0.002);
			expect(bend).toBeGreaterThan(-0.02);
		}
		// The profile is all there, only its beginning is longer.
		expect(way.drawn).toBeGreaterThan(LENGTH);
		expect(-way.bed(2000)).toBeCloseTo(drawnAt(2000 - (way.drawn - LENGTH)), 0);
	});

	it('opens a block that is deeper than its sea', () => {
		for (let x = BLOCK.from; x <= BLOCK.to; x += 10) expect(way.bed(x)).toBeGreaterThan(BLOCK.foot + 150);
		expect(BLOCK.to).toBeGreaterThan(600);
	});

	it('begins the line of the cable in the station of the landing', () => {
		const a = (landing.axis.along * Math.PI) / 180;
		const [wx, , wz] = landing.axis.waterline as [number, number, number];
		const [x, , z] = landing.course.pieces[0]!.points[0] as unknown as [number, number, number];
		expect((x - wx) * Math.sin(a) - (z - wz) * Math.cos(a)).toBeCloseTo(STATION, -1);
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
				// Where the ground can be seen, it goes by slowly enough for the eye: in a sixtieth of a second by
				// less than a third of the height of the picture. In the dark nobody sees how fast it goes.
				const dark = next.depth > 600 && next.lamp < 0.02;
				const frames = (DOWN * 60) / N;
				expect(eye.distanceTo(at)).toBeLessThan((dark ? 0.5 : 0.17) * frames * next.pose.dist);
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
		});

		it(`ends at the cable, ${name}`, () => {
			const end = descentAt(way, 1, frame);
			const focus = fromEarth(end.pose.focus);
			expect(
				focus.distanceTo(new Vector3(way.drawn, way.axis(way.drawn), way.across(way.drawn)))
			).toBeLessThan(0.02);
			expect(end.lamp).toBe(1);
			expect(end.along).toBeCloseTo(1, 5);
			expect(end.km).toBe(DEEP.km);
			expect(descentAt(way, whenAt(way, 500, frame), frame).depth).toBeCloseTo(500, 0);
		});

		it(`shows the opened coast beside the text, ${name}`, () => {
			const pose = blockPose(way, frame);
			const view = new View();
			Object.assign(view, { width: frame.width, height: frame.height });
			view.update(pose);
			const at = (x: number, y: number, z: number = BLOCK.front) =>
				view.project(onWay(x, y, z), new Vector3());
			const station = at(STATION, way.bed(STATION));
			expect(station.x).toBeGreaterThan(frame.width * 0.04);
			expect(station.x).toBeLessThan(frame.width * 0.7);
			const { from, to, back } = blockFor(frame.portrait);
			if (!frame.short)
				for (const z of [BLOCK.front, BLOCK.front - back])
					for (const y of [BLOCK.foot, way.bed(from)])
						expect(at(from, y, z).x).toBeGreaterThanOrEqual(frame.portrait ? 0.03 * frame.width : 440);
			expect(at(to, 0).x).toBeLessThan(frame.width);
			// It is seen over its corner: the end towards the land takes a fifth of it or more on a tall window.
			const [corner, far, right] = [at(from, 0), at(from, 0, BLOCK.front - back), at(to, 0)];
			if (frame.portrait) expect(corner.x - far.x).toBeGreaterThan(0.2 * (right.x - corner.x));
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

	it('keeps the signal in its place while it fades', () => {
		const lit = cloneOcean(CALM);
		Object.assign(lit.water, { cut: 1, line: 1, pulse: 0.8, glow: 1 });
		const out = copyOcean(CALM, cloneOcean(CALM));
		blendOcean(lit, CALM, 0.5, out);
		expect(out.water.pulse).toBe(0.8);
		expect(out.water.glow).toBeCloseTo(0.5, 6);
	});

	it('goes through paper between a sea and a picture without one', () => {
		const deep = cloneOcean(CALM);
		Object.assign(deep.water, { presence: 1, paper: 0, lamp: 1 });
		deep.shade = 1;
		const out = cloneOcean(CALM);
		for (const [from, to] of [
			[deep, CALM],
			[CALM, deep]
		] as const)
			for (let i = 1; i < 20; i++) {
				blendOcean(from, to, i / 20, out);
				const sea = from === deep ? 1 - i / 20 : i / 20;
				// The sea goes only after it has become paper, so it never darkens the picture behind it.
				if (sea <= 0.5) expect(out.water.paper).toBe(1);
				if (sea <= 0.5) expect(out.shade).toBe(0);
				if (sea > 0.97) expect(out.water.paper).toBe(0);
			}
	});

	it('says how much too steep the slope is drawn', () => {
		expect(STEEPER).toBeGreaterThan(13);
		expect(STEEPER).toBeLessThan(16);
	});

	it('draws one line from the station over the cable to the other shore', () => {
		const { drawn, map, lost, covered } = threads(way);
		expect(drawn).toHaveLength(map.length);
		expect(lost).toHaveLength(map.length);
		expect(fromEarth(drawn[0]!).x).toBeCloseTo(STATION, 0);
		expect(fromEarth(drawn[covered]!).x).toBeLessThan(-20);
		// Nothing of it is lost on the beach, all of it where the sea is two meters deep.
		drawn.forEach((p, i) => {
			const { x } = fromEarth(p);
			if (x < way.drawn && way.bed(x) > 0) expect(lost[i]).toBe(0);
			if (x < way.drawn && way.bed(x) < -2) expect(lost[i]).toBe(1);
		});
	});

	it('gives the same for the same number', () => {
		const a = descentAt(way, 0.437, FRAMES[0]!);
		descentAt(way, 0.9, FRAMES[0]!);
		expect(descentAt(way, 0.437, FRAMES[0]!)).toEqual(a);
	});
});
