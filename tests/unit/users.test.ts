import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import data from '#lib/data/users.json' with { type: 'json' };
import { BLOCK, BLOCKS, division, LEAD, piece } from '#lib/stats/blocks.ts';
import { finish, play } from '#lib/stats/choreography.ts';
import { CROWD, crowdCorners, PEOPLE, standing } from '#lib/stats/crowd.ts';
import { CAPACITY, clashes, DYE, type Field, makeField, PITCH } from '#lib/stats/field.ts';
import { REFERENCE } from '#lib/stats/fixture.ts';
import { fromFloor } from '#lib/stats/floor.ts';
import { type Look, Show } from '#lib/stats/show.ts';
import { QUIET, Users, usersData, type UsersLook, type UsersSceneId, usersWorld } from '#lib/stats/users.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { platePose, unitCorners } from '#lib/tour/plates.ts';
import { usersPose } from '#lib/tour/users-poses.ts';
import { DEG } from '#lib/world/math.ts';
import { cameraPosition, FOV_DEG, type Pose } from '#lib/world/pose.ts';

const SCENES: readonly UsersSceneId[] = ['people', 'connections', 'quiet', 'pages', 'counting', 'crawlers'];
const show = new Show(REFERENCE);
const closing = finish(show.act('closing'));
const users = new Users(usersData(data.distributions), closing);

const counts = (look: UsersLook) =>
	users.arrange(look).groups.map((g) => [`${g.network}:${g.id}`, g.units.length]);

/** All that are present lie flat, side by side and undyed. */
function plain(field: Field, units: readonly number[]): boolean {
	return units.every((u) => {
		const [x, y, z] = [0, 1, 2].map((k) => field.at[u * 3 + k]! - field.at[units[0]! * 3 + k]!);
		const [column, row] = [(u % 10) - (units[0]! % 10), Math.floor((u % 100) / 10)];
		return (
			field.dye[u * DYE + 3]! < 1e-4 &&
			field.dye[u * DYE + 4]! < 1e-4 &&
			Math.abs(y!) < 1e-5 &&
			Math.abs(x! - column * PITCH.x) < 1e-5 &&
			Math.abs(z! + row * PITCH.z) < 1e-5
		);
	});
}
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const FIRST = range(0, 100);
const SECOND = range(100, 200);

describe('tables about the users', () => {
	it('give every group the units the published shares ask for', () => {
		expect(users.online).toBe(76);
		expect(counts({ by: 'connections' })).toEqual([
			['mobile:personal', 64],
			['mobile:machines', 36]
		]);
		expect(counts({ by: 'sims' })).toEqual([
			['mobile:personal', 60],
			['mobile:machines', 40]
		]);
		// The printed shares of this table add up to 100.1.
		expect(counts({ by: 'pages' })).toEqual([
			['mobile:other-bots', 48],
			['mobile:people', 43],
			['mobile:googlebot', 5],
			['mobile:ai-bots', 4]
		]);
		expect(counts({ by: 'both' })).toEqual([
			['mobile:bots', 57],
			['mobile:people', 43],
			['fixed:bots', 30],
			['fixed:people', 70]
		]);
		expect(counts({ by: 'crawlers' }).map(([, n]) => n)).toEqual([80, 18, 2]);
	});
	it('light up three different blocks of a thousand, all of one drive on the rim', () => {
		expect(new Set(users.lit).size).toBe(3);
		expect(new Set(users.lit.map((b) => Math.floor(b / BLOCKS)))).toEqual(new Set([49]));
	});
	it('name a group by its published share', () => {
		const [bots] = users.arrange({ by: 'both' }).groups;
		expect(bots!.share).toBeCloseTo(47.9 + 4.5 + 4.2, 6);
		expect(users.labels('quiet').at(-1)!.group.share).toBeCloseTo(0.28, 2);
	});
});

describe('scenes about the users', () => {
	it('each begin with the field the one before ends with', () => {
		let before = closing;
		for (const scene of SCENES) {
			const start = users.sample(scene, 0, makeField());
			const end = before;
			expect(start.present).toEqual(end.present);
			for (let i = 0; i < CAPACITY; i++) {
				if (!start.present[i]) continue;
				for (let k = 0; k < 3; k++) expect(start.at[i * 3 + k]).toBeCloseTo(end.at[i * 3 + k]!, 5);
				for (let k = 3; k < DYE; k++) expect(start.dye[i * DYE + k]).toBeCloseTo(end.dye[i * DYE + k]!, 5);
			}
			before = finish(users.act(scene));
		}
	});
	it('and with the numbers the one before ends with', () => {
		SCENES.slice(1).forEach((scene, i) => {
			const a = usersWorld(SCENES[i]!, 60);
			const b = usersWorld(scene, 0);
			expect([b.crowd, b.split, b.lit]).toEqual([a.crowd, a.split, a.lit]);
			if (a.crowd > 0) expect(b.offline).toBe(a.offline);
		});
	});
	it('never cut one table out of another: the drives are plain and closed in between', () => {
		const at = (scene: UsersSceneId, t: number) => users.sample(scene, t, makeField());
		expect(plain(at('connections', 5.5), FIRST)).toBe(true);
		expect(plain(at('quiet', 2.5), FIRST)).toBe(true);
		expect(plain(at('quiet', QUIET.loosen), FIRST)).toBe(true);
		expect(plain(at('pages', 4.9), FIRST)).toBe(true);
		expect(plain(at('counting', 4.9), SECOND)).toBe(true);
		expect(plain(at('crawlers', 4.7), FIRST)).toBe(true);
		expect(
			at('crawlers', 4.7)
				.present.slice(100)
				.every((p) => p === 0)
		).toBe(true);
	});
	it('divide only plain, flat drives', () => {
		for (const scene of SCENES)
			for (let t = 0; t <= users.act(scene).duration; t += 0.1) {
				if (usersWorld(scene, t).split === 0) continue;
				const { at, dye } = users.sample(scene, t, makeField());
				for (const u of FIRST) expect([at[u * 3 + 1], dye[u * DYE + 3]]).toEqual([0, 0]);
			}
	});
	it('come to rest at their end, and only then', () => {
		for (const scene of SCENES) {
			const { duration } = users.act(scene);
			expect(users.sample(scene, duration, makeField())).toEqual(users.sample(scene, 999, makeField()));
			expect(usersWorld(scene, duration)).toEqual(usersWorld(scene, 999));
		}
	});
	it('keep drives apart all the way', () => {
		const field = makeField();
		for (const scene of SCENES)
			for (let k = 0; k <= 80; k++)
				expect(clashes(users.sample(scene, (users.act(scene).duration * k) / 80, field), 0.002)).toEqual([]);
	});
	it('are the same for the same time, in whatever order they are asked for', () => {
		const again = new Users(usersData(data.distributions), closing);
		for (const scene of [...SCENES].reverse())
			expect(again.sample(scene, 3.3, makeField())).toEqual(users.sample(scene, 3.3, makeField()));
	});
	it('never show two names for the same drive at once', () => {
		for (const scene of SCENES)
			for (let t = 0; t <= users.act(scene).duration; t += 0.25) {
				const named = users
					.labels(scene)
					.filter((l) => l.from <= t && t < (l.to ?? Infinity))
					.flatMap((l) => l.group.units);
				expect(new Set(named).size).toBe(named.length);
			}
	});
	it('never put a name between the two plates', () => {
		const inner = { mobile: 'right', fixed: 'left' };
		for (const { group } of users.labels('counting')) expect(group.edge.side).not.toBe(inner[group.network]);
	});
});

describe('free exploration of the users', () => {
	const LOOKS: UsersLook[] = [
		...(['plain', 'connections', 'sims', 'pages', 'files', 'both', 'crawlers'] as const).map((by) => ({
			by
		})),
		{ by: 'pages', focus: ['bots'] },
		{ by: 'both', focus: ['people'] },
		{ by: 'crawlers', focus: ['user-action'] }
	];
	it('shows a hundred drives for every table, two hundred for a pair', () => {
		for (const look of LOOKS) {
			const { field, groups } = users.arrange(look);
			const shown = look.by === 'both' ? CAPACITY : 100;
			expect(field.present.reduce((a, b) => a + b, 0)).toBe(shown);
			expect(clashes(field)).toEqual([]);
			if (look.by === 'plain') expect(plain(field, FIRST)).toBe(true);
			else expect(new Set(groups.flatMap((g) => g.units)).size).toBe(shown);
		}
	});
	it('raises what is in focus, also by the name of its parent, and fades the rest', () => {
		const { field, groups } = users.arrange({ by: 'pages', focus: ['bots'] });
		for (const { id, units } of groups)
			for (const u of units) {
				expect(field.at[u * 3 + 1]! > 0.05).toBe(id !== 'people');
				expect(field.dye[u * DYE + 4]! > 0.1).toBe(id === 'people');
			}
	});
	it('uses different colours for connected things and for bots', () => {
		const dyeOf = (look: UsersLook, id: string) => {
			const { field, groups } = users.arrange(look);
			const u = groups.find((g) => g.id === id)!.units[0]!;
			return [...field.dye.slice(u * DYE, u * DYE + 3)];
		};
		expect(dyeOf({ by: 'connections' }, 'machines')).not.toEqual(dyeOf({ by: 'files' }, 'bots'));
		expect(dyeOf({ by: 'connections' }, 'personal')).toEqual(dyeOf({ by: 'files' }, 'people'));
	});
	it('goes from any table to any other, also to those of the part before, without clashes', () => {
		const before: Look[] = [
			{ by: 'plain', network: 'both' },
			{ by: 'content', network: 'mobile' },
			{ by: 'apps', network: 'both' }
		];
		const all = [...LOOKS.map((l) => users.arrange(l)), ...before.map((l) => show.arrange(l))];
		const field = makeField();
		for (const a of all)
			for (const b of all) {
				const { act } = users.passage(a.field, b);
				for (let k = 0; k <= 16; k++)
					expect(clashes(play(act, (act.duration * k) / 16, field), 0.002)).toEqual([]);
			}
	});
});

describe('a hundred people', () => {
	const at = (crowd: number, offline: number) =>
		CROWD.map((_, i) => standing(i, crowd, offline, 76, { x: 0, z: 0, there: 0, pale: 0 }));
	it('stand apart from each other and behind the drives, before and after some step back', () => {
		for (const offline of [0, 0.3, 0.6, 1]) {
			const all = at(1, offline);
			expect(all).toHaveLength(PEOPLE);
			all.forEach((a, i) => {
				expect(a.z).toBeLessThan(-1.2);
				for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.75);
			});
		}
	});
	it('come row by row, all of them, and nobody is there at 0', () => {
		expect(at(0, 0).every((p) => p.there === 0)).toBe(true);
		expect(at(1, 0).every((p) => p.there === 1)).toBe(true);
		const half = at(0.5, 0);
		for (let row = 1; row < 10; row++)
			expect(half[row * 10]!.there).toBeLessThanOrEqual(half[row * 10 - 10]!.there);
	});
	it('turn pale and step back only if they are offline', () => {
		const [before, after] = [at(1, 0), at(1, 1)];
		expect(after.filter((p) => p.pale === 1)).toHaveLength(24);
		after.forEach((p, i) => {
			expect(p.pale).toBe(i < 76 ? 0 : 1);
			expect(before[i]!.z - p.z).toBeCloseTo(i < 76 ? 0 : 1.05, 6);
		});
	});
	it('differ from their neighbours in body', () => {
		const same = CROWD.filter((p, i) => i % 10 && p.body === CROWD[i - 1]!.body).length;
		expect(same).toBeLessThan(25);
		for (const { size } of CROWD) expect(Math.abs(size - 1)).toBeLessThan(0.05);
	});
});

describe('a drive divided into ten blocks', () => {
	it('is whole at 0, and the first one is divided before any other', () => {
		for (const unit of FIRST) {
			expect(division(unit, 0)).toBe(0);
			expect(division(unit, 1)).toBe(1);
			expect(division(unit, LEAD)).toBe(unit === 0 ? 1 : 0);
		}
	});
	it('covers the drive exactly before its blocks part', () => {
		const out = { x: 0, z: 0, plain: 0 };
		const places = range(0, BLOCKS).map((k) => ({ ...piece(k, 0, out) }));
		expect(new Set(places.map((p) => p.x.toFixed(4))).size * BLOCK.width).toBeCloseTo(0.1016, 6);
		expect(new Set(places.map((p) => p.z.toFixed(4))).size * BLOCK.depth).toBeCloseTo(0.14699, 6);
		expect(places.every((p) => p.plain === 0)).toBe(true);
	});
	it('leaves room between its blocks and those of the next drive', () => {
		const field = finish(users.act('quiet'));
		const out = { x: 0, z: 0, plain: 0 };
		const xs = range(0, 10).flatMap((u) => [0, 1].map((k) => field.at[u * 3]! + piece(k, 1, out).x));
		const zs = range(0, 10).flatMap((r) =>
			range(0, 5).map((k) => -field.at[r * 30 + 2]! - piece(k * 2, 1, out).z)
		);
		const gaps = (v: number[], size: number) =>
			v.sort((a, b) => a - b).flatMap((x, i) => (i ? [x - v[i - 1]! - size] : []));
		for (const gap of [...gaps(xs, BLOCK.width), ...gaps(zs, BLOCK.depth)])
			expect(gap).toBeGreaterThan(0.006);
	});
});

describe('cameras for the users', () => {
	const frames = [
		[1440, 900],
		[1920, 1080],
		[1024, 768],
		[390, 844],
		[844, 390]
	].map(([w, h]) => makeFrame(w!, h!));
	const seen = (pose: Pose, point: readonly [number, number, number], aspect: number) => {
		const eye = fromFloor(...point)
			.sub(cameraPosition(pose, new Vector3()))
			.applyQuaternion(pose.quat.clone().invert());
		const f = 1 / (2 * Math.tan((FOV_DEG / 2) * DEG));
		return {
			x: 0.5 + (eye.x / -eye.z / aspect) * f + pose.shiftX,
			y: 0.5 - (eye.y / -eye.z) * f - pose.shiftY
		};
	};
	it.each(frames)('keep everything in the picture at $width × $height', (frame) => {
		for (const scene of SCENES) {
			const pose = usersPose(users, scene, 999, frame);
			const points = [
				...unitCorners(finish(users.act(scene))),
				...(scene === 'people' ? crowdCorners() : [])
			];
			for (const p of points) {
				const { x, y } = seen(pose, p, frame.aspect);
				expect(x).toBeGreaterThan(0.02);
				expect(x).toBeLessThan(0.98);
				expect(y).toBeGreaterThan(0.07);
				expect(y).toBeLessThan(0.98);
			}
		}
	});
	it.each(frames.slice(0, 3))('let nobody pass behind the sentence at $width × $height', (frame) => {
		const out = { x: 0, z: 0, there: 0, pale: 0 };
		const behind: string[] = [];
		for (const scene of ['people', 'connections'] as const)
			for (let t = 0; t < users.act(scene).duration; t += 0.1) {
				const { crowd, offline } = usersWorld(scene, t);
				if (crowd <= 0) continue;
				const pose = usersPose(users, scene, t, frame);
				for (let i = 0; i < PEOPLE; i++) {
					const { x, z, there } = standing(i, crowd, offline, users.online, out);
					// The first hint of a figure is too faint to disturb.
					if (there < 0.12) continue;
					const [feet, head] = [0, 1.8].map((y) => seen(pose, [x, y, z], frame.aspect));
					const [top, bottom] = [head!.y * frame.height, feet!.y * frame.height];
					const left = (Math.min(feet!.x, head!.x) - 0.25 * (feet!.y - head!.y)) * frame.width;
					if (left < 396 && top < 380 && bottom > 190) behind.push(`${scene} ${t.toFixed(1)} s`);
				}
			}
		expect([...new Set(behind)]).toEqual([]);
	});
	it.each(frames)('begin where the scene before has ended at $width × $height', (frame) => {
		const ends = [
			platePose(show, 'closing', 999, frame),
			...SCENES.map((s) => usersPose(users, s, 999, frame))
		];
		SCENES.forEach((scene, i) => {
			const [a, b] = [ends[i]!, usersPose(users, scene, 0, frame)];
			expect(a.dist / b.dist).toBeCloseTo(1, 4);
			expect(a.quat.angleTo(b.quat)).toBeLessThan(1e-4);
			expect(a.focus.distanceTo(b.focus)).toBeLessThan(1e-4);
		});
	});
	it('stand still once a scene has come to rest', () => {
		for (const scene of SCENES) {
			const { duration } = users.act(scene);
			const [a, b] = [duration, 999].map((t) => usersPose(users, scene, t, frames[0]!));
			expect(a).toEqual(b);
		}
	});
});
