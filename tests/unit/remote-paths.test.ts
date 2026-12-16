import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SCENE, servedBy } from '#lib/remote/orbits.ts';
import {
	ANTENNAS,
	antennaOf,
	type Cables,
	cableOf,
	type Course,
	indoors,
	landCourse,
	legAt,
	overGround,
	pointOn,
	reversed,
	skyCourse,
	toEarth,
	towerCourse
} from '#lib/remote/paths.ts';
import { aboard, groundDistance, positionOf, SITES, spotOf } from '#lib/remote/places.ts';
import { lostAt, towerTop } from '#lib/remote/towers.ts';

const PLACES = ['first', 'ship', 'second', 'home', 'station'] as const;
const start = ({ legs }: Course, i: number, t: number) =>
	toEarth(legs[i]!.axes, legs[i]!.path.points[0]!.clone(), t);
const end = ({ legs }: Course, i: number, t: number) =>
	toEarth(legs[i]!.axes, legs[i]!.path.points.at(-1)!.clone(), t);

/** Every leg begins where the one before it ends. */
function joined(course: Course, t = 0): void {
	for (let i = 1; i < course.legs.length; i++) {
		expect(course.legs[i]!.from).toBe(course.legs[i - 1]!.to);
		expect(start(course, i, t).distanceTo(end(course, i - 1, t))).toBeLessThan(1e-5);
	}
	expect(course.legs.at(-1)!.to).toBe(course.length);
}

describe('ways through space', () => {
	it('lead from antenna to antenna, straight from point to point', () => {
		for (const place of PLACES)
			for (const t of [0, 40, SCENE.race]) {
				const course = skyCourse(place, t)!;
				joined(course, t);
				expect(course.legs.map((l) => l.id)).toEqual(
					place === 'station' ? ['up', 'across', 'down'] : ['up', 'down']
				);
				expect(start(course, 0, t).distanceTo(antennaOf(place, t))).toBeLessThan(1e-6);
				const ground = spotOf(end(course, course.legs.length - 1, t));
				expect(ground.up).toBeLessThan(20);
				for (const { path } of course.legs)
					expect(path.length).toBeCloseTo(path.points[0]!.distanceTo(path.points.at(-1)!), 4);
			}
	});

	it('never pass through the Earth', () => {
		for (const place of PLACES)
			for (let t = 0; t <= SCENE.to; t += 10) {
				const course = skyCourse(place, t)!;
				for (let s = 0; s <= 1; s += 0.01)
					expect(spotOf(pointOn(course, s * course.length, t)).up, place).toBeGreaterThan(-1e-3);
			}
	});

	it('are gone while nobody serves', () => {
		for (let t = 0; t < 4000; t += 37)
			expect(skyCourse('station', t) === null).toBe(servedBy('station', t).length === 0);
	});

	it('can be followed without a jump', () => {
		const course = skyCourse('first', 0)!;
		const step = course.length / 5000;
		let before = pointOn(course, 0);
		for (let i = 1; i <= 5000; i++) {
			const p = pointOn(course, i * step);
			expect(p.distanceTo(before)).toBeLessThanOrEqual(step * (1 + 1e-9));
			before = p;
		}
		expect(before.distanceTo(end(course, 1, 0))).toBeLessThan(1e-5);
	});

	it('can be walked backwards', () => {
		const there = skyCourse('station', 10)!;
		const back = reversed(there);
		joined(back, 10);
		expect(back.length).toBeCloseTo(there.length, 4);
		expect(pointOn(back, 1234, 10).distanceTo(pointOn(there, there.length - 1234, 10))).toBeLessThan(1e-5);
	});
});

describe('ways on the ground', () => {
	it('follow the sphere from the ground station to the server', () => {
		const course = landCourse('gateway');
		joined(course);
		const fibre = course.legs.find((l) => l.id === 'fibre')!;
		expect(fibre.path.length / groundDistance(SITES.gateway, SITES.server)).toBeCloseTo(1, 5);
		for (const p of fibre.path.points)
			expect(Math.abs(spotOf(toEarth('gateway', p.clone())).up)).toBeLessThan(1e-3);
		expect(end(course, course.legs.length - 1, 0).distanceTo(positionOf('server'))).toBeLessThan(1e-3);
	});

	it('are the shortest lines', () => {
		const line = overGround(SITES.home, SITES.server, 100);
		const length = line.slice(1).reduce((sum, p, i) => sum + p.distanceTo(line[i]!), 0);
		expect(length / groundDistance(SITES.home, SITES.server)).toBeCloseTo(1, 4);
		for (const p of line) expect(spotOf(p).up).toBeCloseTo(100, 3);
	});

	it('reach the tower that serves, until there is none', () => {
		const course = towerCourse(100)!;
		expect(start(course, 0, 100).distanceTo(antennaOf('overland', 100))).toBeLessThan(1e-6);
		expect(end(course, 0, 100).distanceTo(towerTop(0))).toBeLessThan(1e-6);
		// The antenna hangs under the fuselage.
		expect(ANTENNAS.overland[1]).toBeLessThan(-3);
		expect(towerCourse(lostAt() + 1)).toBeNull();
	});
});

describe('ways on board', () => {
	const cables: Cables = {
		drop: {
			diameter: 0.006,
			bend: 0.1,
			points: [
				[-8, 1.7, 0],
				[-8, 2.4, 0],
				[-5, 2.4, 0]
			]
		},
		riser: {
			diameter: 0.01,
			bend: 0.05,
			points: [
				[-5, 2.4, 0],
				[-5, 2.9, 0.1]
			]
		}
	};
	const course = indoors('first', cables, [
		{
			id: 'wifi',
			medium: 'indoors',
			points: [
				[-9, 0.2, 1.8],
				[-8, 1.7, 0]
			]
		},
		'drop',
		'riser'
	]);

	it('follow the cables of the layout, rounded, one after the other', () => {
		for (const t of [0, 1000]) joined(course, t);
		expect(cableOf(cables, 'drop')).toBe(cableOf(cables, 'drop'));
		const sharp = 0.7 + 3;
		expect(cableOf(cables, 'drop').length).toBeLessThan(sharp);
		expect(cableOf(cables, 'drop').length).toBeGreaterThan(Math.hypot(0.7, 3));
		expect(course.legs.map((l) => l.medium)).toEqual(['indoors', 'cable', 'cable']);
		expect(legAt(course, course.length).id).toBe('riser');
		expect(legAt(course, 0).id).toBe('wifi');
	});

	it('keep their shape while the aircraft flies', () => {
		const inside = new Vector3(-5, 2.9, 0.1);
		for (const t of [0, 77, 3600]) {
			const p = pointOn(course, course.length, t);
			expect(p.distanceTo(aboard('first', inside.x, inside.y, inside.z, t))).toBeLessThan(1e-6);
			// Millimetres are kept, 6,000 km from the origin.
			const [a, b] = [pointOn(course, 1, t), pointOn(course, 1.001, t)];
			expect(a.distanceTo(b)).toBeCloseTo(0.001, 7);
		}
	});
});
