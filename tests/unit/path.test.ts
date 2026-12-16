import { describe, expect, it } from 'vitest';
import python from '../fixtures/cable-paths.json';
import { cable, type CableId, Path, rounded } from '#lib/travel/path.ts';

const ids = Object.keys(python) as CableId[];
/** Cables that the signal follows one after the other without a gap. */
const JOINED: readonly (readonly CableId[])[] = [
	['fiber-flat', 'fiber-riser', 'fiber-entry', 'fiber-main', 'fiber-exchange']
];

describe('cables', () => {
	it.each(ids)('%s is the same line in the viewer and in the modelling scripts', (id) => {
		expect(cable(id).points).toHaveLength(python[id].count);
		expect(cable(id).length).toBeCloseTo(python[id].length, 4);
	});
	it.each(JOINED)('%s … follow each other without a gap', (...chain) => {
		for (let i = 1; i < chain.length; i++)
			expect(
				cable(chain[i - 1]!)
					.points.at(-1)!
					.distanceTo(cable(chain[i]!).points[0]!)
			).toBeLessThan(1e-9);
	});
	it('gives points and directions at any distance', () => {
		const path = new Path(
			rounded(
				[
					[0, 0, 0],
					[2, 0, 0],
					[2, 3, 0]
				],
				0.5
			)
		);
		expect(path.point(-1).toArray()).toEqual([0, 0, 0]);
		expect(path.point(1e9).toArray()).toEqual([2, 3, 0]);
		expect(path.direction(0.1).x).toBeCloseTo(1);
		expect(path.direction(path.length - 0.1).y).toBeCloseTo(1);
		expect(path.length).toBeLessThan(5);
		expect(path.length).toBeGreaterThan(Math.hypot(2, 3));
	});
});
