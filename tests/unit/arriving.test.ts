import { expect, it } from 'vitest';
import { Director } from '#lib/engine/director.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';

function make(id: string): Director {
	const d = new Director(1440, 900);
	d.machine.go(SEQUENCE.findIndex((s) => s.id === id));
	run(d, 120);
	return d;
}

const run = (d: Director, seconds: number) => {
	for (let t = 0; t < seconds; t += 1 / 20) d.advance(1 / 20);
};

it('shows the numbers of the step before only when its picture has come', () => {
	const d = make('paths');
	d.machine.previous();
	expect(d.step!.id).toBe('lasers');
	run(d, 0.5);
	expect(d.measures.figures).toEqual([]);
	run(d, 3);
	expect(d.measures.figures!.length).toBeGreaterThan(0);
});
