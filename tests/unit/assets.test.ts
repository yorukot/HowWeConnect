import { describe, expect, it, vi } from 'vitest';
import { AssetCache } from '#lib/engine/assets.ts';

describe('asset cache', () => {
	it('loads each key once, and again after it is forgotten', async () => {
		const cache = new AssetCache();
		const load = vi.fn(async () => 1);
		await cache.get('divide-atlas', load);
		await cache.get('divide-atlas', load);
		await cache.get('cables', load);
		expect(load).toHaveBeenCalledTimes(2);
		cache.forget('divide-');
		await cache.get('divide-atlas', load);
		await cache.get('cables', load);
		expect(load, 'only what starts so is loaded again').toHaveBeenCalledTimes(3);
	});
});
