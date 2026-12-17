import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { makeFrame } from '../../src/lib/tour/frame';
import {
	INTERCONNECT_CUES,
	INTERCONNECT_MARKS,
	INTERCONNECT_S,
	INTERCONNECT_STOPS,
	interconnectAt,
	interconnectPose,
	interconnectSinks
} from '../../src/lib/tour/interconnect';
import { MAP_SCENES } from '../../src/lib/tour/travel-poses';
import {
	blendInterconnect,
	cableGrown,
	crossing,
	gateOf,
	INTERCONNECT_STILL,
	islandShown,
	isTall,
	joinGrown,
	KM,
	NETS,
	PAIRS,
	type Table,
	tableOf,
	travelled,
	WAYS
} from '../../src/lib/travel/interconnect';
import { cameraPosition, type Pose } from '../../src/lib/world/pose';

const SIZES = [
	[1440, 900],
	[1920, 1080],
	[1280, 800],
	[1024, 768],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const;
const frames = SIZES.map(([w, h]) => makeFrame(w, h));
const start = (frame: (typeof frames)[number]): Pose =>
	MAP_SCENES.city.compose(MAP_SCENES.city.duration, frame).pose;

const TABLES: readonly (readonly [string, Table])[] = [
	['wide', tableOf(false)],
	['tall', tableOf(true)]
];

describe.each(TABLES)('networks on the %s table', (_, table) => {
	const { islands, others, joins, cables, far, hubs } = table;
	const outside = (p: Vector3, net: number) =>
		Math.hypot(p.x - islands[net]!.x, p.z - islands[net]!.z) - islands[net]!.radius;

	it('gives every network a place of its own', () => {
		const all = [...islands, ...others];
		all.forEach((a, i) => {
			for (const b of all.slice(i + 1))
				expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
			for (const s of a.spots) expect(Math.hypot(s.x - a.x, s.z - a.z)).toBeLessThan(a.radius);
		});
	});

	it('needs a line for every two networks, and one for each at the exchange point', () => {
		const n = NETS.length;
		expect(joins).toHaveLength((n * (n - 1)) / 2);
		expect(new Set(PAIRS.map(String)).size).toBe(15);
		expect(PAIRS[0]!.map((i) => NETS[i])).toEqual(['you', 'video']);
		expect(cables).toHaveLength(n);
	});

	it('ends every line at the rim of its networks, and crosses no other network', () => {
		joins.forEach(({ points, share }, line) => {
			const [a, b] = PAIRS[line]!;
			expect(outside(points[0]!, a)).toBeCloseTo(0, 6);
			expect(outside(points.at(-1)!, b)).toBeCloseTo(0, 6);
			expect([share[0], share.at(-1)]).toEqual([0, 1]);
			NETS.forEach((_, net) => {
				if (net !== a && net !== b) for (const p of points) expect(outside(p, net)).toBeGreaterThan(0);
			});
		});
		cables.forEach(({ points, inside }, net) => {
			expect(points[0]!.distanceTo(gateOf(islands[net]!))).toBeLessThan(1e-9);
			expect(inside).toBeGreaterThan(0.5);
			expect(inside).toBeLessThan(1);
		});
	});

	it('leads every way from inside one network into another, through the ports of both', () => {
		for (const id of WAYS) {
			const path = table.way(id);
			const [a, b] = id.split(/[-=]/).map((n) => NETS.indexOf(n as (typeof NETS)[number])) as [
				number,
				number
			];
			expect(outside(path.points[0]!, a)).toBeLessThan(0);
			expect(outside(path.points.at(-1)!, b)).toBeLessThan(0);
			const [p, q] = table.portsOf(id);
			expect(p).toBeGreaterThan(0);
			expect(q).toBeGreaterThan(p);
			expect(path.length).toBeGreaterThan(q);
			const come = [0, 0.5, 1, 1.5, 2, 2.5, 3].map((at) => travelled(table, crossing(id, at)));
			expect(come.filter((_, i) => i % 2 === 0)).toEqual([0, p, q, path.length]);
			expect([...come].sort((x, y) => x - y)).toEqual(come);
		}
	});

	it('joins every further network to something, and leaves the names free', () => {
		for (const o of others)
			expect(far.some((f) => Math.hypot(f.from.x - o.x, f.from.z - o.z) < o.radius + 1e-6)).toBe(true);
		expect(hubs.length).toBeGreaterThan(2);
		for (const name of ['exchange', 'another', 'direct', 'pair', 'illustrative'] as const) {
			const [x, , z] = table.name(name, 0.3, table === tableOf(true));
			for (const o of [...islands, ...others]) expect(Math.hypot(o.x - x, o.z - z)).toBeGreaterThan(o.radius);
		}
	});

	it('stands above the map and can be found again', () => {
		const p = table.toLocal(10, 2, -30);
		expect(table.fromLocal(p).distanceTo(new Vector3(10, 2, -30))).toBeLessThan(1e-9);
		expect(p.y).toBeGreaterThan(10 * KM);
	});
});

describe('state of the table', () => {
	const some = { ...interconnectAt(24.2), presence: 0.6 };

	it('has both ends of a blend, and may write over one of them', () => {
		const out = structuredClone(INTERCONNECT_STILL);
		expect(blendInterconnect(some, INTERCONNECT_STILL, 0, out)).toEqual(some);
		expect(blendInterconnect(some, INTERCONNECT_STILL, 1, out)).toEqual(INTERCONNECT_STILL);
		const own = structuredClone(some);
		blendInterconnect(own, INTERCONNECT_STILL, 0.15, own);
		expect(own.presence).toBeCloseTo(0.3);
		expect(INTERCONNECT_STILL.signals[0].glow).toBe(0);
	});

	it('keeps its form while it goes or comes, and stands on paper as long as there is any of it', () => {
		const out = structuredClone(INTERCONNECT_STILL);
		const form = ({ cables, pairs, networks, others }: typeof some) => ({ cables, pairs, networks, others });
		for (let k = 0.02; k < 1; k += 0.02)
			for (const [a, b] of [
				[some, INTERCONNECT_STILL],
				[INTERCONNECT_STILL, some]
			] as const) {
				const now = blendInterconnect(a, b, k, out);
				expect(form(now)).toEqual(form(some));
				if (now.presence > 0) expect(now.quiet).toBeCloseTo(some.quiet);
				if (a === some && k > 0.5) expect([now.presence, now.quiet]).toEqual([0, 0]);
			}
	});

	it('lets a signal fade instead of leaping', () => {
		const at = (on: 'you-video' | 'mobile-cloud', glow: number) => ({
			...INTERCONNECT_STILL,
			signals: [crossing(on, 0.5, glow), crossing(), crossing(), crossing()] as const
		});
		const out = structuredClone(INTERCONNECT_STILL);
		expect(blendInterconnect(at('you-video', 1), at('mobile-cloud', 1), 0.5, out).signals[0].glow).toBe(0);
	});

	it('brings up networks and lines one after the other, all of them in the end', () => {
		const s = { ...INTERCONNECT_STILL, lifted: 1, networks: 1, direct: 1, pairs: 1, cables: 1 };
		NETS.forEach((_, i) => expect(islandShown(i, s)).toBe(1));
		PAIRS.forEach((_, i) => expect(joinGrown(i, s)).toBe(1));
		NETS.forEach((_, i) => expect(cableGrown(i, s)).toBe(1));
		const half = { ...s, networks: 0.5, pairs: 0.5, cables: 0.5 };
		expect(cableGrown(0, half)).toBeGreaterThan(cableGrown(5, half));
		expect(islandShown(1, half)).toBeGreaterThan(islandShown(5, half));
		expect(PAIRS.filter((_, i) => joinGrown(i, half) > 0.5).length).toBeLessThan(12);
		PAIRS.slice(1).forEach((_, i) => expect(joinGrown(i + 1, { ...INTERCONNECT_STILL, direct: 1 })).toBe(0));
	});
});

describe('the story of the networks', () => {
	it('begins with the last picture of the step before', () => {
		for (const frame of frames) {
			const [a, b] = [start(frame), interconnectPose(0, frame, start)];
			expect(
				cameraPosition(a, new Vector3()).distanceTo(cameraPosition(b, new Vector3())) / a.dist
			).toBeLessThan(1e-6);
			expect(a.quat.angleTo(b.quat)).toBeLessThan(1e-6);
			expect(b.shiftX).toBeCloseTo(a.shiftX, 9);
			expect(b.shiftY).toBeCloseTo(a.shiftY, 9);
		}
		expect(interconnectAt(0)).toMatchObject({ presence: 0, quiet: 0, lifted: 0 });
	});

	it('hands the last picture over to the next step, and leaves nothing behind', () => {
		expect(interconnectSinks(0)).toEqual(interconnectAt(INTERCONNECT_S));
		expect(interconnectSinks(3)).toMatchObject({ presence: 0, quiet: 0, margin: 0 });
		// The invented networks are gone before anything of the map is seen.
		for (let t = 0; t < 3; t += 0.05) {
			const { presence, quiet } = interconnectSinks(t);
			if (presence > 0) expect(quiet).toBe(1);
		}
	});

	it('replaces the direct lines by one for each network, and not both at once', () => {
		for (let t = 12; t < 21; t += 0.1) {
			const s = interconnectAt(t);
			if (s.cables > 0) expect([s.direct, s.pairs, s.faded]).toEqual([0, 0, 0]);
			else if (t > 13.8 && t < 18.5) expect(s.direct).toBe(1);
		}
		const { faded, direct, pairs, cables } = interconnectAt(INTERCONNECT_S);
		expect({ faded, direct, pairs, cables }).toEqual({ faded: 0, direct: 1, pairs: 0, cables: 1 });
	});

	it('names the six networks and the exchange point in the last picture', () => {
		const last = INTERCONNECT_MARKS.filter((m) => m.from < INTERCONNECT_S && m.to > INTERCONNECT_S);
		const ids = last.map((m) => m.id);
		expect(ids).toEqual(expect.arrayContaining([...NETS.map((n) => `net-${n}`), 'exchange-point']));
		expect(new Set(ids).size).toBe(ids.length);
		// Two marks with one name are never there together.
		for (let t = 0; t < INTERCONNECT_S + 3; t += 0.05) {
			const now = INTERCONNECT_MARKS.filter((m) => t >= m.from && t < m.to).map((m) => m.id);
			expect(new Set(now).size).toBe(now.length);
		}
	});

	it('uses the height of a phone, and shows the room larger there than a wide ring would', () => {
		expect([isTall(390, 844), isTall(768, 1024), isTall(1440, 900)]).toEqual([true, false, false]);
		const [wide, tall] = [tableOf(false), tableOf(true)].map(({ islands }) => {
			const size = (k: 'x' | 'z') =>
				Math.max(...islands.map((i) => i[k] + i.radius)) - Math.min(...islands.map((i) => i[k] - i.radius));
			return { across: size('x'), deep: size('z') };
		});
		expect(tall!.across).toBeLessThan(wide!.across * 0.56);
		expect(tall!.deep).toBeGreaterThan(tall!.across * 1.6);
	});

	it('moves the camera without a jerk', () => {
		const dt = 1 / 60;
		for (const frame of frames) {
			let [last, before] = [start(frame), [0, 0]];
			for (let t = dt; t <= INTERCONNECT_S; t += dt) {
				const pose = interconnectPose(t, frame, start);
				const p = cameraPosition(pose, new Vector3()).distanceTo(cameraPosition(last, new Vector3()));
				const now = [p / Math.min(pose.dist, last.dist) / dt, pose.quat.angleTo(last.quat) / dt];
				expect(now[0]).toBeLessThan(16);
				expect(now[1]).toBeLessThan(2.4);
				expect(Math.abs(now[0]! - before[0]!)).toBeLessThan(1.2);
				expect(Math.abs(now[1]! - before[1]!)).toBeLessThan(0.2);
				[last, before] = [pose, now];
			}
		}
	});

	it('shows every sentence in a still, and ends with the last one', () => {
		for (const c of INTERCONNECT_CUES)
			expect(INTERCONNECT_STOPS.some((t) => t >= c.from && t <= ('to' in c ? c.to : INTERCONNECT_S))).toBe(
				true
			);
		expect(INTERCONNECT_STOPS.at(-1)).toBe(INTERCONNECT_S);
		INTERCONNECT_CUES.slice(1).forEach((c, i) => {
			const last = INTERCONNECT_CUES[i]!;
			expect(c.from).toBeGreaterThan('to' in last ? last.to : Infinity);
		});
		for (const m of INTERCONNECT_MARKS) expect(m.to).toBeGreaterThan(m.from);
	});

	it('is the same forwards and backwards', () => {
		const there = [4, 12, 22].map((t) => interconnectAt(t));
		const back = [22, 12, 4].map((t) => interconnectAt(t)).reverse();
		expect(back).toEqual(there);
	});
});
