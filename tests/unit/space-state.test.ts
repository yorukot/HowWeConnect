import { describe, expect, it } from 'vitest';
import { blendSpace, type Space, SPACE_STILL } from '../../src/lib/space/state';

const state = (clock: number, presence = 1, chosen = -1): Space => {
	const s = structuredClone(SPACE_STILL);
	s.clock = clock;
	Object.assign(s.sky, { presence, chosen, path: 1 });
	return s;
};
const between = (a: Space, b: Space, t: number) => blendSpace(a, b, t, structuredClone(SPACE_STILL));

describe('blending of the state of space', () => {
	it('lets satellites fly on where the times are close', () => {
		const half = between(state(100), state(700), 0.5);
		expect(half.clock).toBeCloseTo(400);
		expect(half.sky.presence).toBe(1);
	});

	it('hides them where the times are far apart, instead of racing through hours', () => {
		expect(between(state(0), state(40_000), 0.49).clock).toBe(0);
		expect(between(state(0), state(40_000), 0.51).clock).toBe(40_000);
		expect(between(state(0), state(40_000), 0.5).sky.presence).toBe(0);
		expect(between(state(0), state(40_000), 1).sky.presence).toBe(1);
	});

	it('takes the time of the side on which something can be seen', () => {
		expect(between(SPACE_STILL, state(9000), 0.1).clock).toBe(9000);
		expect(between(state(9000), SPACE_STILL, 0.9).clock).toBe(9000);
	});

	it('changes the chosen satellite while its orbit cannot be seen', () => {
		const half = between(state(0, 1, 3), state(0, 1, 8), 0.5);
		expect(half.sky.path).toBe(0);
		expect(between(state(0, 1, 3), state(0, 1, 8), 0.4).sky.chosen).toBe(3);
		expect(between(state(0, 1, 3), state(0, 1, 8), 0.6).sky.chosen).toBe(8);
	});

	it('can write into the state it starts from', () => {
		const [a, b] = [state(100, 0.2), state(700, 1)];
		const apart = between(a, b, 0.3);
		expect(blendSpace(a, b, 0.3, a)).toEqual(apart);
	});
});
