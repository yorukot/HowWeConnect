import { describe, expect, it } from 'vitest';
import { REMOTE_STILL } from '../../src/lib/remote/state';
import { CALM_AIR } from '../../src/lib/remote/surroundings';
import { INTERCONNECT_STILL } from '../../src/lib/travel/interconnect';
import { signal, STILL } from '../../src/lib/travel/state';
import { WEB_STILL } from '../../src/lib/travel/topology';
import { CALM } from '../../src/lib/ocean/state';
import { SPACE_STILL } from '../../src/lib/space/state';
import { DIVIDE_STILL } from '../../src/lib/divide/state';
import { blendLayers, copyLayers, restingLayers } from '../../src/lib/world/layers';

describe('layers of the world', () => {
	const home = {
		travel: { ...STILL, presence: 1, home: 1, signals: [signal(), signal(), signal()] as const }
	};

	it('starts with nothing there and shares no objects with the resting values', () => {
		const layers = restingLayers();
		expect(layers).toEqual({
			travel: STILL,
			web: WEB_STILL,
			interconnect: INTERCONNECT_STILL,
			ocean: CALM,
			remote: REMOTE_STILL,
			air: CALM_AIR,
			space: SPACE_STILL,
			divide: DIVIDE_STILL
		});
		expect(layers.divide.humanity).not.toBe(DIVIDE_STILL.humanity);
		expect(layers.web.signals[0]).not.toBe(WEB_STILL.signals[0]);
		expect(layers.travel.signals[0]).not.toBe(STILL.signals[0]);
	});

	it('takes layers that are not named for resting', () => {
		const out = restingLayers();
		blendLayers(home, {}, 0.25, out);
		expect(out.travel.presence).toBeCloseTo(0.75);
		expect(out.web).toEqual(WEB_STILL);
		blendLayers(home, {}, 1, out);
		expect(out).toEqual(restingLayers());
	});

	it('can blend into the state it starts from, and copies without sharing', () => {
		const from = copyLayers(home, restingLayers());
		const copy = copyLayers(from, restingLayers());
		blendLayers(from, {}, 0.5, from);
		expect(from.travel.home).toBeCloseTo(0.5);
		expect(copy.travel.home).toBe(1);
		copy.web.signals[0].glow = 1;
		expect(restingLayers().web.signals[0].glow).toBe(0);
	});
});
