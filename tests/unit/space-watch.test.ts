import { describe, expect, it } from 'vitest';
import { blendSpace, SPACE_STILL } from '#lib/space/state.ts';
import { Watch } from '#lib/space/watch.ts';

const HOURS = 3600;
const copy = () => structuredClone(SPACE_STILL);
const started = (clock = 0) => {
	const watch = new Watch();
	watch.span = 6 * HOURS;
	watch.open(clock, 60);
	return watch;
};

describe('the time of the visitor', () => {
	it('runs at the chosen pace and stands still at none', () => {
		const watch = started();
		watch.advance(2);
		expect(watch.clock).toBe(120);
		watch.run(0);
		watch.advance(5);
		expect(watch.clock).toBe(120);
		watch.run(600);
		watch.advance(1);
		expect(watch.clock).toBe(720);
	});

	it('never leaves the span in which the calculation is good', () => {
		const watch = started(5.9 * HOURS);
		watch.run(600);
		for (let i = 0; i < 20; i++) watch.advance(1);
		expect(watch.clock).toBe(6 * HOURS);
		expect(watch.pace).toBe(0);
		watch.seek(-99 * HOURS);
		expect(watch.clock).toBe(-6 * HOURS);
	});

	it('begins again at the start of the span', () => {
		const watch = started(6 * HOURS);
		watch.run(60);
		expect(watch.clock).toBe(-6 * HOURS);
	});

	it('is kept inside a span that becomes known later', () => {
		const watch = new Watch();
		watch.open(40 * HOURS, 1);
		watch.span = 6 * HOURS;
		expect(watch.clock).toBe(6 * HOURS);
	});
});

describe('the chosen satellite', () => {
	it('comes, gives way to another one and goes', () => {
		const watch = started();
		const seen: string[] = [];
		const run = () => {
			for (let i = 0; i < 60; i++) {
				watch.advance(1 / 60);
				const { sky } = watch.dress(copy());
				const line = `${sky.chosen}:${sky.path > 0.99 ? 'all' : sky.path > 0 ? 'part' : 'none'}`;
				if (seen.at(-1) !== line) seen.push(line);
			}
		};
		watch.choose(7);
		run();
		watch.choose(9);
		run();
		watch.choose(-1);
		run();
		expect(seen).toEqual([
			'7:none',
			'7:part',
			'7:all',
			'7:part',
			'9:none',
			'9:part',
			'9:all',
			'9:part',
			'-1:none'
		]);
		expect(watch.fading).toBe(false);
	});

	it('is there at once where motion is reduced', () => {
		const watch = started();
		watch.choose(7);
		watch.advance(0, true);
		expect(watch.dress(copy()).sky).toMatchObject({ chosen: 7, path: 1, track: 1 });
		expect(watch.fading).toBe(false);
	});

	it('is followed until something else is wanted', () => {
		const watch = started();
		watch.choose(7);
		expect(watch.following).toBe(true);
		watch.choose(-1);
		expect(watch.following).toBe(false);
	});
});

it('does not make the points blink while the camera goes to a satellite', () => {
	const watch = started(5 * HOURS);
	const view = { ...copy(), clock: 0, sky: { ...SPACE_STILL.sky, presence: 1 } };
	const from = watch.dress(structuredClone(view));
	const to = watch.dress(structuredClone(view));
	for (const t of [0.1, 0.5, 0.9]) expect(blendSpace(from, to, t, copy()).sky.presence).toBe(1);
});
