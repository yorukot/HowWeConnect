import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { outline } from '#lib/engine/actors/silhouette.ts';
import { View } from '#lib/engine/view.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import type { CueKey } from '#lib/i18n/types.ts';
import { DRIVES_PER_SECOND, EARTH_RADIUS, HDD, HDD_STACK, PERSON } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { COUNTER_AT, SEQUENCE } from '#lib/tour/sequence.ts';
import { beside, BLOCK_BEARING, ORIGIN } from '#lib/world/layout.ts';
import { cueParams } from '#lib/ui/values.ts';

const t = new Translator('en', 'ltr', en);
const step = (id: string) => SEQUENCE.find((s) => s.id === id)!;
const WINDOWS: readonly (readonly [number, number])[] = [
	[1440, 900],
	[1920, 1080],
	[1024, 768],
	[768, 1024],
	[390, 844],
	[844, 390]
];

/** What is where on the screen at a moment of the step in which the stack grows to that of a year. */
function stackAt(time: number, [width, height]: readonly [number, number]) {
	const { pose, world } = step('multiply').compose(time, makeFrame(width, height));
	const view = new View();
	Object.assign(view, { width, height });
	view.update(pose);
	const tall = HDD.height * 10 ** world.drives;
	const at = (metres: number) => view.project(beside(BLOCK_BEARING, 0, 0, metres), new Vector3());
	const centre = view.project(ORIGIN, new Vector3());
	return {
		tall,
		foot: at(0),
		head: at(tall),
		one: at(HDD_STACK),
		centre,
		px: EARTH_RADIUS / view.metresPerPixel(centre.z)
	};
}

describe('the stack of a whole year', () => {
	const { duration } = step('multiply');

	it('goes on from the picture that the stack of one zettabyte ends with', () => {
		for (const [width, height] of WINDOWS) {
			const frame = makeFrame(width, height);
			const before = step('stack').compose(step('stack').duration, frame);
			const after = step('multiply').compose(0, frame);
			expect(after.world.drives).toBeCloseTo(before.world.drives, 9);
			expect(after.pose.dist / before.pose.dist).toBeCloseTo(1, 6);
			expect(after.pose.focus.distanceTo(before.pose.focus) / before.pose.dist).toBeLessThan(1e-6);
			expect(after.pose.quat.angleTo(before.pose.quat)).toBeLessThan(1e-4);
		}
	});
	it.each(WINDOWS)('keeps all of it and all of the Earth in the window, at %i×%i', (...size) => {
		for (let time = 0; time <= duration; time += 0.2) {
			const { foot, head, centre, px } = stackAt(time, size);
			for (const p of [foot, head]) {
				expect(p.x, `${time.toFixed(1)} s`).toBeGreaterThan(0);
				expect(p.x, `${time.toFixed(1)} s`).toBeLessThan(size[0]);
				expect(p.y, `${time.toFixed(1)} s`).toBeGreaterThan(0);
				expect(p.y, `${time.toFixed(1)} s`).toBeLessThan(size[1] - 50);
			}
			// Above the strip that shows how far the tour is.
			expect(centre.y + px, `${time.toFixed(1)} s`).toBeLessThan(size[1] - 56);
		}
	});
	it.each(WINDOWS)(
		'ends 9.2 times as high as the stack of one zettabyte, by eye as well, at %i×%i',
		(...size) => {
			const { tall, foot, head, one, px } = stackAt(duration, size);
			expect(tall).toBeCloseTo(183_908_000, -1);
			expect(head.distanceTo(foot) / one.distanceTo(foot)).toBeGreaterThan(9);
			expect(head.distanceTo(foot) / one.distanceTo(foot)).toBeLessThan(9.4);
			// The Earth is still a disc, and not a dot.
			expect(px).toBeGreaterThan(8);
		}
	);
});

describe('what the blocks say', () => {
	it('adds one group per second and pauses only on the completed row', () => {
		const { compose, duration, hold, stops } = step('second');
		const frame = makeFrame(1440, 900);
		expect(stops).toEqual([duration]);
		expect(duration + hold).toBeLessThanOrEqual(10);
		const blocks = (time: number) => compose(time, frame).world.blocks;
		expect(blocks(duration)).toBe(6);
		const first = blocks(COUNTER_AT);
		expect(first).toBeGreaterThanOrEqual(1);
		for (let i = 1; i <= 4; i++) expect(blocks(COUNTER_AT + i)).toBeCloseTo(first + i);
	});
	it('names the drives of a second as the sentence beside them does', () => {
		const drives = Math.ceil(DRIVES_PER_SECOND);
		expect(en.ui['scale.second']).toBe(`1 second, ${drives} drives`);
		expect(cueParams(t, 'second.figure').params.value).toBe(String(drives));
	});
	it('has a name for every mark in the first three parts', () => {
		for (const { chapter, marks = [] } of SEQUENCE)
			if (['scale', 'online', 'users'].includes(chapter))
				for (const { id } of marks) expect(en.ui).toHaveProperty([`${chapter}.${id}`]);
	});
});

describe('the outline of a person', () => {
	const points = outline();
	it('is exactly as tall as the measure, stands on the ground and is symmetrical', () => {
		expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(PERSON, 6);
		expect(Math.min(...points.map((p) => p.y))).toBeGreaterThan(-0.002);
		expect(Math.max(...points.map((p) => p.x))).toBeCloseTo(-Math.min(...points.map((p) => p.x)), 9);
		expect(outline(1).reduce((top, p) => Math.max(top, p.y), 0)).toBeCloseTo(1, 6);
	});
	it('does not cross itself', () => {
		const n = points.length;
		const side = (i: number, j: number, k: number) => {
			const [a, b, c] = [points[i % n]!, points[j % n]!, points[k % n]!];
			return Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
		};
		for (let i = 0; i < n; i++)
			for (let j = i + 2; j < n; j++) {
				if (i === 0 && j === n - 1) continue;
				const cross =
					side(i, i + 1, j) * side(i, i + 1, j + 1) < 0 && side(j, j + 1, i) * side(j, j + 1, i + 1) < 0;
				expect(cross, `${i} and ${j}`).toBe(false);
			}
	});
});

describe('the sentences of the first three parts', () => {
	it('all have time to be read', () => {
		for (const { chapter, cues, duration, hold } of SEQUENCE) {
			if (!['scale', 'online', 'users'].includes(chapter)) continue;
			for (const { id, from, to = duration + hold } of cues) {
				const { params, count } = cueParams(t, id as CueKey);
				const words = t.cue(id as CueKey, params, count).split(' ').length;
				expect(to - from, id).toBeGreaterThanOrEqual(1.2 + words * 0.26 - 1e-9);
			}
		}
	});
});
