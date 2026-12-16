import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { apportion, type Share } from '#lib/stats/apportion.ts';
import { finish, passage, play } from '#lib/stats/choreography.ts';
import { CAPACITY, clashes, DYE, type Field, makeField, pickUnit, UNIT } from '#lib/stats/field.ts';
import { REFERENCE } from '#lib/stats/fixture.ts';
import { FLOOR, fromFloor, inStack, toFloor, touching } from '#lib/stats/floor.ts';
import { branch, mirror, type Partition, partition, piecesOf, pull } from '#lib/stats/partition.ts';
import { type Look, type MixData, type SceneId, Show, type UnitGroup } from '#lib/stats/show.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { fitPose, platePose, roomFor } from '#lib/tour/plates.ts';
import { DEG } from '#lib/world/math.ts';
import { cameraPosition, FOV_DEG, type Pose } from '#lib/world/pose.ts';

const SCENES: readonly SceneId[] = ['matrix', 'lead', 'content', 'apps', 'owners', 'compare', 'closing'];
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
const inventedMix = (seed: number, groups: number): MixData => ({
	content: invented(seed, groups),
	lead: { id: 'first', members: ['g0', 'g1'] },
	mobile: invented(seed + 50, groups + 1),
	fixed: invented(seed + 90, groups),
	owners: { g0: 'a', g2: 'a', g3: 'b' },
	residual: 'other',
	precision: 0.1
});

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
const unitsIn = (groups: readonly UnitGroup[]) => groups.flatMap((g) => g.units).sort((a, b) => a - b);
const MIXES: [string, MixData][] = [
	['the reference table', REFERENCE],
	['six invented groups', inventedMix(4, 6)],
	['thirteen invented groups', inventedMix(11, 13)]
];

describe.each(MIXES)('the scenes with %s', (_, data) => {
	const show = new Show(data);
	it('continue one another without a jump', () => {
		const start = makeField();
		SCENES.slice(1).forEach((scene, i) => {
			play(show.act(scene), 0, start);
			const end = finish(show.act(SCENES[i]!));
			for (const unit of shown(end)) {
				for (let k = 0; k < 3; k++) expect(start.at[unit * 3 + k]).toBeCloseTo(end.at[unit * 3 + k]!, 5);
				for (let k = 0; k < DYE; k++)
					expect(start.dye[unit * DYE + k]).toBeCloseTo(end.dye[unit * DYE + k]!, 5);
			}
		});
	});
	it('never let two drives touch', () => {
		const field = makeField();
		for (const scene of SCENES) {
			const act = show.act(scene);
			for (let t = 0; t <= act.duration; t += 0.05)
				expect(clashes(show.sample(scene, t, field), 0.001), `${scene} at ${t.toFixed(2)} s`).toEqual([]);
		}
	});
	it('always show all hundred units of a plate, and move them without leaps', () => {
		const [before, after] = [makeField(), makeField()];
		for (const scene of SCENES) {
			const { duration } = show.act(scene);
			for (let t = 0; t < duration; t += 0.2) {
				show.sample(scene, t, before);
				show.sample(scene, t + 0.01, after);
				expect([100, 200]).toContain(shown(before).length);
				for (const i of shown(before)) {
					const way = [0, 1, 2].map((k) => after.at[i * 3 + k]! - before.at[i * 3 + k]!);
					expect(Math.hypot(...way)).toBeLessThan(0.1);
				}
			}
		}
	});
	it('make a company of exactly the drives of its applications', () => {
		const apps = show.arrange({ by: 'apps', network: 'both' }).groups;
		for (const company of show.arrange({ by: 'owners', network: 'both' }).groups) {
			const own = apps.filter((g) => g.network === company.network && company.parts!.includes(g.id));
			expect(unitsIn([company])).toEqual(unitsIn(own));
			expect(company.share).toBeCloseTo(
				own.reduce((sum, g) => sum + g.share, 0),
				6
			);
		}
	});
	it('name every unit once, whatever is looked at', () => {
		for (const by of ['content', 'apps', 'owners'] as const)
			for (const network of ['mobile', 'fixed', 'both'] as const) {
				const { field, groups } = show.arrange({ by, network });
				expect(unitsIn(groups)).toEqual(shown(field));
				expect(clashes(field)).toEqual([]);
			}
	});
	it('never put a name between the two plates', () => {
		const inner = { mobile: 'right', fixed: 'left' };
		const cues = show.labels('compare').map((l) => l.group);
		for (const group of [...show.arrange({ by: 'apps', network: 'both' }).groups, ...cues]) {
			expect(group.edge.side).not.toBe(inner[group.network]);
			expect(group.edge.units.every((u) => group.units.includes(u))).toBe(true);
		}
	});
	it('go from any table to any other without drives passing through each other', () => {
		const looks: Look[] = (['plain', 'content', 'apps', 'owners'] as const).flatMap((by) =>
			(['mobile', 'fixed', 'both'] as const).map((network) => ({ by, network }))
		);
		const field = makeField();
		for (const a of looks)
			for (const b of looks) {
				const { act } = show.passage(show.arrange(a).field, show.arrange(b));
				for (let k = 0; k <= 24; k++)
					expect(clashes(play(act, (act.duration * k) / 24, field), 0.002)).toEqual([]);
			}
	});
});

describe('the story of the hundred drives', () => {
	const show = new Show(REFERENCE);
	it('is the same for the same time, in whatever order it is asked for', () => {
		const again = new Show(REFERENCE);
		const [a, b] = [makeField(), makeField()];
		for (const scene of [...SCENES].reverse()) {
			again.sample(scene, 99, b);
			again.sample(scene, 1.7, b);
			expect(b).toEqual(show.sample(scene, 1.7, a));
		}
	});
	it('takes the drives from a stack one layer after another, and knows which still lie there', () => {
		const field = makeField();
		const lying = (t: number) => {
			show.sample('matrix', t, field);
			return Array.from({ length: 100 }, (_, i) => i).filter((i) => inStack(field, i));
		};
		expect(lying(0)).toHaveLength(100);
		expect(lying(0).filter((i) => !touching(field, i, 1))).toHaveLength(4);
		let before = 100;
		for (let t = 0; t < 10; t += 1 / 60) {
			const now = lying(t).length;
			expect(now).toBeLessThanOrEqual(before);
			before = now;
		}
		expect(before).toBe(0);
	});
	it('closes the parts of a company completely', () => {
		const { field, groups } = show.arrange({ by: 'owners', network: 'mobile' });
		const meta = groups.find((g) => g.id === 'meta')!;
		const x = (u: number) => field.at[u * 3]! - (u % 10) * (UNIT.width + 0.012);
		for (const u of meta.units) expect(x(u)).toBeCloseTo(x(meta.units[0]!), 5);
	});
	it('shows the rest as plain metal and never raises it', () => {
		for (const scene of SCENES.slice(3)) {
			const field = finish(show.act(scene));
			const { groups } = show.arrange({ by: 'apps', network: field.present[150]! > 0.5 ? 'both' : 'mobile' });
			for (const unit of unitsIn(groups.filter((g) => g.id === REFERENCE.residual))) {
				expect(field.at[unit * 3 + 1]).toBeCloseTo(0, 6);
				expect(field.dye[unit * DYE + 3]).toBe(0);
			}
		}
	});
	it('names a group only once at a time, and only the compared ones during a comparison', () => {
		for (const scene of SCENES)
			for (let t = 0; t <= show.act(scene).duration; t += 0.1) {
				const now = show.labels(scene).filter((l) => t >= l.from && t < (l.to ?? Infinity));
				const names = now.map((l) => `${l.group.network} ${l.group.id}`);
				expect(new Set(names).size).toBe(names.length);
				if (scene === 'compare' && t > 14) expect(names).toEqual(['mobile social', 'fixed social']);
			}
	});
	it('finds the drive under a ray, and nothing beside the plate', () => {
		const { field, groups } = show.arrange({ by: 'apps', network: 'mobile', focus: ['youtube'] });
		const unit = groups.find((g) => g.id === 'youtube')!.units[3]!;
		const at = [0, 1, 2].map((k) => field.at[unit * 3 + k]!) as [number, number, number];
		expect(pickUnit(field, [at[0], 3, at[2]], [0, -1, 0])?.unit).toBe(unit);
		expect(pickUnit(field, [5, 3, 0], [0, -1, 0])).toBeNull();
	});
	it('can be interrupted at any moment', () => {
		const groupOf = new Int16Array(CAPACITY);
		const from = show.sample('owners', 5.3, makeField());
		const { act } = passage(from, finish(show.act('compare')), 1.5, groupOf);
		const start = play(act, 0, makeField());
		for (const u of shown(from)) expect(start.at[u * 3]).toBeCloseTo(from.at[u * 3]!, 6);
		expect(finish(act).at).toEqual(finish(show.act('compare')).at);
	});
});

describe('views of the plates', () => {
	const show = new Show(REFERENCE);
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
	const middles = (field: Field) =>
		shown(field).map((i) => fromFloor(field.at[i * 3]!, field.at[i * 3 + 1]!, field.at[i * 3 + 2]!));

	it.each(frames)('keep every settled scene inside the room for it at $width × $height', (frame) => {
		for (const scene of SCENES.slice(0, -1)) {
			const { duration } = show.act(scene);
			const pose = platePose(show, scene, duration, frame);
			const room = roomFor(frame, scene === 'compare');
			for (const p of middles(finish(show.act(scene)))) {
				const { x, y } = seen(pose, p, frame.aspect);
				expect(x).toBeGreaterThan(room.left - 0.01);
				expect(x).toBeLessThan(room.right + 0.01);
				expect(y).toBeGreaterThan(room.top - 0.01);
				expect(y).toBeLessThan(room.bottom + 0.01);
			}
		}
	});
	it.each(frames)('begin where the scene before has ended at $width × $height', (frame) => {
		SCENES.slice(1).forEach((scene, i) => {
			const a = platePose(show, SCENES[i]!, 60, frame);
			const b = platePose(show, scene, 0, frame);
			expect(a.dist / b.dist).toBeCloseTo(1, 2);
			expect(a.quat.angleTo(b.quat)).toBeLessThan(0.02);
		});
	});
	it('draw both plates at nearly the same size, however tall the window is', () => {
		for (const frame of frames) {
			const pose = platePose(show, 'compare', 60, frame);
			const field = finish(show.act('compare'));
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
		const field = finish(show.act('closing'));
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
