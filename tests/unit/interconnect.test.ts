import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { makeFrame } from '../../src/lib/tour/frame';
import {
	INTERCONNECT_CUES,
	INTERCONNECT_MARKS,
	INTERCONNECT_S,
	INTERCONNECT_STILLS,
	interconnectAt,
	interconnectPose,
	interconnectSinks
} from '../../src/lib/tour/interconnect';
import { MAP_SCENES } from '../../src/lib/tour/travel-poses';
import {
	blendInterconnect,
	crossing,
	FAR,
	gateOf,
	HUBS,
	INTERCONNECT_STILL,
	ISLANDS,
	islandShown,
	joinGrown,
	JOINS,
	KM,
	localToTable,
	NETS,
	OTHERS,
	portsOf,
	tableToLocal,
	way,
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

describe('networks on the table', () => {
	it('gives every network a place of its own', () => {
		const all = [...ISLANDS, ...OTHERS];
		all.forEach((a, i) => {
			for (const b of all.slice(i + 1))
				expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
			for (const s of a.spots) expect(Math.hypot(s.x - a.x, s.z - a.z)).toBeLessThan(a.radius);
		});
	});

	it('needs a line for every two networks, and one for each at the exchange point', () => {
		const n = NETS.length;
		expect(JOINS).toHaveLength((n * (n - 1)) / 2);
		expect(new Set(JOINS.map((j) => `${j.a}-${j.b}`)).size).toBe(15);
		for (let net = 0; net < n; net++) {
			const own = JOINS.filter((j) => j.a === net || j.b === net);
			expect(own).toHaveLength(n - 1);
			// All of them run in one line from the rim to the port.
			const ways = own.map((j) => (j.a === net ? j.shared : [...j.shared].reverse()));
			for (const w of ways) {
				expect(w[0]!.distanceTo(gateOf(ISLANDS[net]!))).toBeLessThan(1e-9);
				expect(w[20]!.distanceTo(ways[0]![20]!)).toBeLessThan(1e-9);
			}
		}
	});

	it('keeps both shapes of a line in step', () => {
		for (const j of JOINS) {
			expect(j.direct).toHaveLength(j.shared.length);
			expect(j.share).toHaveLength(j.shared.length);
			expect(j.share[0]).toBe(0);
			expect(j.share.at(-1)).toBeCloseTo(1, 9);
			const on = (p: Vector3, net: number) =>
				Math.hypot(p.x - ISLANDS[net]!.x, p.z - ISLANDS[net]!.z) - ISLANDS[net]!.radius;
			expect(on(j.direct[0]!, j.a)).toBeCloseTo(0, 6);
			expect(on(j.direct.at(-1)!, j.b)).toBeCloseTo(0, 6);
		}
	});

	it('leads every way from inside one network into another, through the ports of both', () => {
		for (const id of WAYS) {
			const path = way(id);
			const [a, b] = id.split(/[-=]/).map((n) => ISLANDS.find((i) => i.id === n)!);
			expect(Math.hypot(path.points[0]!.x - a!.x, path.points[0]!.z - a!.z)).toBeLessThan(a!.radius);
			expect(Math.hypot(path.points.at(-1)!.x - b!.x, path.points.at(-1)!.z - b!.z)).toBeLessThan(b!.radius);
			if (id.includes('=')) continue;
			const [p, q] = portsOf(id);
			expect(p).toBeGreaterThan(0);
			expect(q).toBeGreaterThan(p);
			expect(path.length).toBeGreaterThan(q);
		}
	});

	it('joins every further network to something', () => {
		for (const o of OTHERS)
			expect(FAR.some((f) => Math.hypot(f.from.x - o.x, f.from.z - o.z) < o.radius + 1e-6)).toBe(true);
		expect(HUBS.length).toBeGreaterThan(2);
	});

	it('stands above the map and can be found again', () => {
		const p = tableToLocal(10, 2, -30);
		expect(localToTable(p).distanceTo(new Vector3(10, 2, -30))).toBeLessThan(1e-9);
		expect(p.y).toBeGreaterThan(10 * KM);
	});
});

describe('state of the table', () => {
	const some = { ...interconnectAt(23), presence: 0.6 };

	it('has both ends of a blend, and may write over one of them', () => {
		const out = structuredClone(INTERCONNECT_STILL);
		expect(blendInterconnect(some, INTERCONNECT_STILL, 0, out)).toEqual(some);
		expect(blendInterconnect(some, INTERCONNECT_STILL, 1, out)).toEqual(INTERCONNECT_STILL);
		const own = structuredClone(some);
		blendInterconnect(own, INTERCONNECT_STILL, 0.5, own);
		expect(own.presence).toBeCloseTo(0.3);
		expect(INTERCONNECT_STILL.signals[0].glow).toBe(0);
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
		const s = { ...INTERCONNECT_STILL, lifted: 1, networks: 1, direct: 1, pairs: 1 };
		NETS.forEach((_, i) => expect(islandShown(i, s)).toBe(1));
		for (const j of JOINS) expect(joinGrown(j, s)).toBe(1);
		const half = { ...s, networks: 0.5, pairs: 0.5 };
		expect(islandShown(1, half)).toBeGreaterThan(islandShown(5, half));
		expect(JOINS.filter((j) => joinGrown(j, half) > 0.5).length).toBeLessThan(12);
		for (const j of JOINS.slice(1)) expect(joinGrown(j, { ...INTERCONNECT_STILL, direct: 1 })).toBe(0);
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
			expect(INTERCONNECT_STILLS.some((t) => t >= c.from && t <= ('to' in c ? c.to : INTERCONNECT_S))).toBe(
				true
			);
		expect(INTERCONNECT_STILLS.at(-1)).toBe(INTERCONNECT_S);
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
