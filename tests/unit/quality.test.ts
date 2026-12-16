import { describe, expect, it, vi } from 'vitest';
import { AdaptiveQuality, initialTier, TIERS } from '#lib/engine/quality.ts';

const desktop = {
	mobile: false,
	cores: 8,
	memoryGb: 8,
	renderer: 'NVIDIA GeForce RTX 3060',
	maxTextureSize: 16384
};

/** Feeds frames of a fixed cost and returns the time afterwards. */
function feed(q: AdaptiveQuality, cost: number, seconds: number, from: number): number {
	let now = from;
	for (; now < from + seconds * 1000; now += cost) q.sample(cost, 1000 / 60, now);
	return now;
}

describe('first guess', () => {
	it('follows what is known about the device', () => {
		expect(initialTier(desktop)).toBe('high');
		expect(initialTier({ ...desktop, renderer: 'Intel Iris' })).toBe('medium');
		expect(initialTier({ ...desktop, mobile: true })).toBe('medium');
		expect(initialTier({ ...desktop, memoryGb: 2 })).toBe('low');
		expect(initialTier({ ...desktop, renderer: 'ANGLE (Google, Vulkan SwiftShader)' })).toBe('low');
	});
	it('respects the limits of each level', () => {
		expect(TIERS.low).toEqual({
			maxDpr: 1,
			maxTexture: 1024,
			triangles: 100_000,
			drawCalls: 50,
			shadows: false
		});
		expect(TIERS.medium).toMatchObject({
			maxDpr: 1.25,
			maxTexture: 2048,
			triangles: 300_000,
			drawCalls: 100
		});
		expect(TIERS.high).toMatchObject({ maxDpr: 1.5, maxTexture: 4096, triangles: 800_000, drawCalls: 150 });
	});
});

describe('adaptation', () => {
	it('steps down after sustained slow frames, one level at a time', () => {
		const change = vi.fn();
		const q = new AdaptiveQuality('high', change);
		let now = feed(q, 16.7, 13, 0);
		now = feed(q, 40, 4, now);
		expect(change.mock.calls).toEqual([['medium']]);
		feed(q, 40, 20, now);
		expect(change.mock.calls).toEqual([['medium'], ['low']]);
	});
	it('ignores a single stall', () => {
		const change = vi.fn();
		const q = new AdaptiveQuality('high', change);
		const now = feed(q, 16.7, 20, 0);
		for (let i = 0; i < 20; i++) q.sample(120, 16.7, now + i * 120);
		expect(change).not.toHaveBeenCalled();
	});
	it('never climbs back to a level that proved too slow', () => {
		const change = vi.fn();
		const q = new AdaptiveQuality('high', change);
		const now = feed(q, 40, 14, 0);
		expect(q.tier).toBe('medium');
		feed(q, 16, 200, now);
		expect(q.tier).toBe('medium');
	});
	it('climbs when there is room to spare', () => {
		const q = new AdaptiveQuality('medium', () => {});
		feed(q, 16, 60, 0);
		expect(q.tier).toBe('high');
	});
	it('leaves a level chosen by hand alone', () => {
		const q = new AdaptiveQuality('medium', () => {});
		q.set('high');
		feed(q, 60, 60, 0);
		expect(q.tier).toBe('high');
	});
});
