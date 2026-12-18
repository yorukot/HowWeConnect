import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { apportion, type Share } from '#lib/stats/apportion.ts';
import { finish, passage, play } from '#lib/stats/choreography.ts';
import { CAPACITY, type Field, makeField, pickUnit } from '#lib/stats/field.ts';
import { FLOOR, fromFloor, toFloor } from '#lib/stats/floor.ts';
import { branch, mirror, type Partition, partition, piecesOf, pull } from '#lib/stats/partition.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { fitPose, roomFor } from '#lib/tour/plates.ts';
import { users } from '#lib/tour/users.ts';
import { usersPose } from '#lib/tour/users-poses.ts';
import { DEG } from '#lib/world/math.ts';
import { cameraPosition, FOV_DEG, type Pose } from '#lib/world/pose.ts';

const unitsOf = (shares: Share[], units: number, options = {}) =>
	Object.fromEntries(apportion(shares, units, options).portions.map((p) => [p.id, p.units]));
const table = (...shares: number[]): Share[] => shares.map((share, i) => ({ id: `g${i}`, share }));

/** Repeatable pseudo-random numbers from 0 to 1. */
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Shares with one decimal that add up to 100, a few large and many small ones. */
function invented(seed: number, groups: number): Share[] {
	const next = random(seed);
	const weights = Array.from({ length: groups }, () => next() ** 2 + 0.03);
	const sum = weights.reduce((a, b) => a + b, 0);
	const tenths = weights.map((w) => Math.max(1, Math.floor((w / sum) * 1000)));
	tenths[0]! += 1000 - tenths.reduce((a, b) => a + b, 0);
	return tenths.map((t, i) => ({ id: i === groups - 1 ? 'other' : `g${i}`, share: t / 10 }));
}
describe('sharing out units', () => {
	it.each([1, 7, 100, 1000])('always gives out exactly %i', (units) => {
		for (let seed = 1; seed < 40; seed++) {
			const { portions } = apportion(invented(seed, 2 + (seed % 14)), units, { precision: 0.1 });
			expect(portions.reduce((sum, p) => sum + p.units, 0)).toBe(units);
		}
	});
	it('never strays a whole unit from the exact share', () => {
		for (let seed = 1; seed < 40; seed++)
			for (const { share, units } of apportion(invented(seed, 9), 100).portions)
				expect(Math.abs(units - share!)).toBeLessThan(1);
	});
	it('gives what is left over to the largest remainders, then to the larger and to the earlier group', () => {
		expect(unitsOf(table(40.6, 30.3, 29.1), 100)).toEqual({ g0: 41, g1: 30, g2: 29 });
		expect(unitsOf(table(30.5, 69.5), 100)).toEqual({ g0: 30, g1: 70 });
		expect(unitsOf(table(25, 25, 50), 2)).toEqual({ g0: 1, g1: 0, g2: 1 });
	});
	it('keeps the published figures and the groups too small for a unit', () => {
		const { portions } = apportion(table(99.8, 0.2), 100);
		expect(portions[1]).toEqual({ id: 'g1', share: 0.2, units: 0 });
	});
	it('tells a missing value from zero', () => {
		const { portions } = apportion([...table(60, 40), { id: 'x', share: null }], 100);
		expect(portions[2]).toEqual({ id: 'x', share: null, units: 0 });
		expect(() => apportion([{ id: 'x', share: null }], 100)).toThrow(/no share/);
	});
	it('levels out rounding, gives a real shortfall to the rest, and otherwise refuses', () => {
		expect(apportion(table(33.3, 33.3, 33.3), 100, { precision: 0.1 }).method).toBe('rounding');
		const short = [...table(40, 20), { id: 'other', share: 10 }];
		expect(apportion(short, 100, { residual: 'other', precision: 0.1 }).method).toBe('residual');
		expect(unitsOf(short, 100, { residual: 'other', precision: 0.1 })).toEqual({ g0: 40, g1: 20, other: 40 });
		expect(() => apportion(short, 100, { precision: 0.1 })).toThrow(/no group/);
		expect(() => apportion(table(80, 40), 100)).toThrow(/add up/);
		expect(() => apportion([...table(50), ...table(50)], 100)).toThrow(/twice/);
	});
});

const cut = (seed: number, groups: number, facing = false): Partition => {
	const { portions } = apportion(invented(seed, groups), 100, { precision: 0.1 });
	const leaves = portions.map(({ id, units }) => ({ id, units }));
	return partition(branch('all', [branch('first', leaves.slice(0, 3)), ...leaves.slice(3)]), { facing });
};

describe('cutting a plate', () => {
	it.each([4, 6, 9, 12, 15])('gives each of %i groups its places, and every place to one group', (groups) => {
		for (let seed = 1; seed < 6; seed++) {
			const { leaves } = cut(seed, groups);
			expect(leaves.flatMap((l) => l.cells).sort((a, b) => a - b)).toEqual([...Array(100).keys()]);
			for (const l of leaves) expect(l.cells).toHaveLength(l.units);
		}
	});
	it('keeps every group and every parent in one piece', () => {
		for (let seed = 1; seed < 9; seed++) {
			const { leaves } = cut(seed, 9);
			const sets = [...leaves.map((l) => l.cells), leaves.slice(0, 3).flatMap((l) => l.cells)];
			for (const cells of sets) expect(pieces(cells)).toBeLessThanOrEqual(1);
		}
	});
	it('gives the same pattern for the same table', () => {
		expect(cut(3, 9).leafOf).toEqual(cut(3, 9).leafOf);
	});
	it('never lets groups overlap or change sides, however far they are pulled apart', () => {
		for (let seed = 1; seed < 9; seed++)
			for (const plate of [cut(seed, 11), mirror(cut(seed, 11))]) {
				const next = random(seed);
				const gaps = new Map<string, number>();
				const gap = (a: number, b: number) => {
					const key = [a, b].sort((x, y) => x - y).join();
					if (!gaps.has(key)) gaps.set(key, next() < 0.3 ? 0 : next() * 0.3);
					return gaps.get(key)!;
				};
				const piece = piecesOf(plate, gap);
				const dx = pull(plate.leaves.length, plate.alongColumns, gap, piece);
				const dz = pull(plate.leaves.length, plate.alongRows, gap, piece);
				const at = [...plate.leafOf].map((l, i) => [(i % 10) + dx[l]!, Math.floor(i / 10) + dz[l]!] as const);
				at.forEach(([x, z], i) =>
					at.slice(i + 1).forEach(([u, v]) => {
						expect(Math.max(Math.abs(x - u), Math.abs(z - v))).toBeGreaterThan(1 - 1e-9);
					})
				);
			}
	});
	it('mirrors a pattern without changing the groups', () => {
		const plate = cut(2, 9);
		const there = mirror(plate);
		expect(there.leaves.map((l) => l.units)).toEqual(plate.leaves.map((l) => l.units));
		plate.leafOf.forEach((leaf, i) => expect(there.leafOf[i - (i % 10) + 9 - (i % 10)]).toBe(leaf));
		expect(mirror(there)).toEqual(plate);
	});
	it('refuses groups that do not fill the plate', () => {
		expect(() => partition(branch('all', [{ id: 'a', units: 99 }]))).toThrow(/fill/);
	});
});

function pieces(cells: readonly number[]): number {
	const left = new Set(cells);
	let count = 0;
	for (const first of cells) {
		if (!left.delete(first)) continue;
		count++;
		const queue = [first];
		while (queue.length) {
			const i = queue.pop()!;
			const next = [i - 10, i + 10, i % 10 ? i - 1 : -1, i % 10 < 9 ? i + 1 : -1];
			queue.push(...next.filter((j) => left.delete(j)));
		}
	}
	return count;
}

const shown = (field: Field) => [...field.present.keys()].filter((i) => field.present[i]! > 0.5);
const show = users();
describe('the hundred drives', () => {
	it('finds the drive under a ray, and nothing beside the plate', () => {
		const { field, groups } = show.arrange({ by: 'pages', focus: ['people'] });
		const unit = groups.find((g) => g.id === 'people')!.units[3]!;
		const at = [0, 1, 2].map((k) => field.at[unit * 3 + k]!) as [number, number, number];
		expect(pickUnit(field, [at[0], 3, at[2]], [0, -1, 0])?.unit).toBe(unit);
		expect(pickUnit(field, [5, 3, 0], [0, -1, 0])).toBeNull();
	});
	it('can be interrupted at any moment', () => {
		const groupOf = new Int16Array(CAPACITY);
		const from = show.sample('pages', 5.3, makeField());
		const { act } = passage(from, finish(show.act('counting')), 1.5, groupOf);
		const start = play(act, 0, makeField());
		for (const u of shown(from)) expect(start.at[u * 3]).toBeCloseTo(from.at[u * 3]!, 6);
		expect(finish(act).at).toEqual(finish(show.act('counting')).at);
	});
});

describe('views of the plates', () => {
	const frames = (
		[
			[1440, 900],
			[1280, 800],
			[1920, 1080],
			[844, 390],
			[768, 1024],
			[390, 844]
		] as const
	).map(([w, h]) => makeFrame(w, h));
	/** Place in the window, as fractions from its top left corner, and the distance. */
	const seen = (pose: Pose, p: Vector3, aspect: number) => {
		const q = p.clone().sub(cameraPosition(pose, new Vector3())).applyQuaternion(pose.quat.clone().invert());
		const s = 1 / (2 * Math.tan((FOV_DEG / 2) * DEG) * -q.z);
		return { x: 0.5 + (q.x * s) / aspect + pose.shiftX, y: 0.5 - q.y * s - pose.shiftY, depth: -q.z };
	};
	it('draw both plates at nearly the same size, however tall the window is', () => {
		for (const frame of frames) {
			const pose = usersPose(show, 'counting', 60, frame);
			const field = finish(show.act('counting'));
			const size = [0, 100].map((first) => {
				let sum = 0;
				for (let i = first; i < first + 100; i++)
					sum += 1 / seen(pose, fromFloor(field.at[i * 3]!, 0, field.at[i * 3 + 2]!), frame.aspect).depth;
				return sum;
			});
			expect(Math.abs(size[0]! / size[1]! - 1)).toBeLessThan(frame.portrait ? 0.1 : 0.01);
		}
	});
	it('can frame a few units alone', () => {
		const field = finish(show.act('counting'));
		const frame = frames[0]!;
		const all = fitPose(frame, field, 0, 45, roomFor(frame, true));
		expect(fitPose(frame, field, 0, 45, roomFor(frame, true), [0, 1, 10, 11]).dist).toBeLessThan(
			all.dist / 3
		);
	});
	it('turn between the floor of the plates and the world without loss', () => {
		expect(toFloor(fromFloor(1, 2, 3)).map((v) => Math.round(v * 1e6) / 1e6)).toEqual([1, 2, 3]);
		expect(FLOOR.right.dot(FLOOR.toward)).toBeCloseTo(0, 9);
	});
});
