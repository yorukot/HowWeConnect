/** What the tests of the scenes of Part 08 about people check of every step: compositions that meet, and texts. */
import { expect } from 'vitest';
import { en } from '#lib/i18n/locales/en/index.ts';
import type { Step } from '#lib/tour/step.ts';
import { restingLayers } from '#lib/world/layers.ts';

type Composed = ReturnType<Step['compose']>;

/** Every number of a composition, by its path. */
function numbers(value: unknown, path = '', out = new Map<string, number | string>()) {
	if (typeof value === 'number' || typeof value === 'string') out.set(path, value);
	else if (Array.isArray(value)) value.forEach((v, i) => numbers(v, `${path}[${i}]`, out));
	else if (value && typeof value === 'object')
		for (const [k, v] of Object.entries(value)) numbers(v, path ? `${path}.${k}` : k, out);
	return out;
}

/** Two compositions are the same picture: the camera, the world and every layer. */
export function expectSame(a: Composed, b: Composed, where: string): void {
	const dist = Math.min(a.pose.dist, b.pose.dist);
	expect(a.pose.focus.distanceTo(b.pose.focus) / dist, `${where}: focus`).toBeLessThan(1e-6);
	expect(Math.abs(Math.log(a.pose.dist / b.pose.dist)), `${where}: distance`).toBeLessThan(1e-6);
	expect(a.pose.quat.angleTo(b.pose.quat), `${where}: turn`).toBeLessThan(1e-5);
	expect(
		Math.abs(a.pose.shiftX - b.pose.shiftX) + Math.abs(a.pose.shiftY - b.pose.shiftY),
		where
	).toBeLessThan(1e-6);
	expect(a.world, `${where}: world`).toEqual(b.world);
	const rest = restingLayers();
	for (const id of Object.keys(rest) as (keyof typeof rest)[]) {
		const [x, y] = [numbers(a[id] ?? rest[id]), numbers(b[id] ?? rest[id])];
		expect([...x.keys()].sort(), `${where}: ${id}`).toEqual([...y.keys()].sort());
		for (const [path, value] of x) {
			const other = y.get(path)!;
			if (typeof value === 'string') expect(other, `${where}: ${id}.${path}`).toBe(value);
			else
				expect(Math.abs(value - (other as number)), `${where}: ${id}.${path}`).toBeLessThan(
					1e-6 * Math.max(1, Math.abs(value))
				);
		}
	}
}

const anchors = new Set(
	en.info.flatMap((s) => [s.id, ...s.blocks.flatMap((b) => ('h' in b && b.id ? [b.id] : []))])
);

/** Seconds that a sentence needs at least: a little more than a second, and a quarter of one for each word. */
export const readingTime = (text: string) => 1.2 + text.trim().split(/\s+/).length * 0.26;

/**
 * Pictures in order with the last at the end; a panel section that exists; every sentence whole in
 * one picture at least, on show long enough to be read.
 */
export function expectSteps(steps: readonly Step[], chapter: Step['chapter'] = 'divide'): void {
	for (const step of steps) {
		expect(step.chapter).toBe(chapter);
		expect(anchors, step.id).toContain(step.topic);
		expect(step.packs, step.id).toContain('divide-humanity');
		expect(step.stops.at(-1), step.id).toBe(step.duration);
		expect(step.stops[0]!, step.id).toBeGreaterThan(0);
		for (let i = 1; i < step.stops.length; i++) expect(step.stops[i]!).toBeGreaterThan(step.stops[i - 1]!);
		for (const cue of step.cues) {
			const text = (en.narrative.cues as unknown as Record<string, string>)[cue.id];
			expect(text, cue.id).toBeTypeOf('string');
			const seen = step.stops.some((t) => t >= cue.from + 0.3 && (cue.to === undefined || t < cue.to));
			expect(seen, `${cue.id} in a picture`).toBe(true);
			expect((cue.to ?? step.duration) - cue.from, `${cue.id} long enough`).toBeGreaterThanOrEqual(
				readingTime(text!)
			);
		}
	}
}

/** One step after the other, each beginning where the one before ends. */
export function expectChain(steps: readonly Step[], frames: readonly Parameters<Step['compose']>[1][]): void {
	for (const frame of frames)
		for (let i = 1; i < steps.length; i++) {
			const [a, b] = [steps[i - 1]!, steps[i]!];
			expectSame(a.compose(a.duration, frame), b.compose(0, frame), `${a.id} → ${b.id} ${frame.width}`);
		}
}
