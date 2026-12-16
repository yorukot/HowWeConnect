import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Table } from '../../src/lib/engine/actors/coverage';
import { View } from '../../src/lib/engine/view';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { capacityOf, DEMO, ONE } from '../../src/lib/space/capacity';
import { COLUMNS, ROWS, SLOTS } from '../../src/lib/engine/shaders/coverage';
import { BAND, FOOTPRINT, PLACE_AT, SATELLITES, STAGES, TEACHING } from '../../src/lib/space/constellation';
import {
	COVER,
	coverAt,
	coverClock,
	coverView,
	CREW,
	DEMAND,
	demandAt,
	demandClock,
	demandView,
	front,
	joined,
	LAPSE,
	type Link,
	linksTo,
	PEOPLE,
	satelliteOf,
	usersAt,
	widthOf
} from '../../src/lib/space/cover-views';
import { bandShare } from '../../src/lib/space/coverage';
import { positionAt, positionsAt } from '../../src/lib/space/orbit';
import { elevationOf, inView, serving } from '../../src/lib/space/visibility';
import { makeFrame } from '../../src/lib/tour/frame';
import { roomBeside } from '../../src/lib/travel/camera';
import { DEG } from '../../src/lib/world/math';
import { cameraPosition } from '../../src/lib/world/pose';

const count = Object.fromEntries(STAGES.map((s) => [s.id, s.count])) as Record<string, number>;
const [belt, double] = [count.band!, count.double!];
const WINDOWS = [
	[1440, 900],
	[1920, 1080],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const;
const times = (from: number, to: number, step: number) =>
	Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/** As the actor hands them to the shader: direction and weight. */
function directions(t: number, count: number): Float32Array {
	const n = Math.ceil(count);
	const xyz = new Float32Array(SATELLITES.length * 3);
	positionsAt(SATELLITES, t, xyz, n);
	const out = new Float32Array(SATELLITES.length * 4);
	for (let i = 0; i < n; i++) {
		for (let k = 0; k < 3; k++) out[4 * i + k] = xyz[3 * i + k]! / SATELLITES[0]!.radius;
		out[4 * i + 3] = joined(i, count);
	}
	return out;
}

describe('satellites join in order', () => {
	it('has all of a stage in place at its count, and nothing of the next', () => {
		for (const { id, count } of STAGES) {
			if (id === 'seven') continue; // within the growth of the belt
			expect(joined(count - 1, count)).toBe(1);
			if (count < SATELLITES.length) expect(joined(count, count)).toBe(0);
		}
	});
	it('lets them appear one after the other and never go again', () => {
		for (let count = 0; count <= double; count += 3.7)
			for (const i of [0, 1, 13, 27, 28, 100, 400, belt - 1, belt, 900, double - 1]) {
				expect(joined(i, count + 0.5)).toBeGreaterThanOrEqual(joined(i, count));
				if (i > 28 && i < belt - 1) expect(joined(i, count)).toBeGreaterThanOrEqual(joined(i + 1, count));
			}
	});
	it('draws the line of an orbit to where its satellites appear', () => {
		for (const count of [5, 20, 90, 300, 500, 800]) {
			const head = front(count);
			expect(joined(Math.ceil(head) + 1, count)).toBe(0);
			expect(joined(Math.floor(head) - 1, count)).toBeGreaterThan(0);
		}
	});
});

describe('the table of candidates', () => {
	/** What the shader does with it, without the soft edge. */
	function count(table: Table, satellites: Float32Array, n: Vector3): number {
		const column = Math.min(COLUMNS - 1, Math.floor((Math.atan2(-n.z, n.x) / (2 * Math.PI) + 0.5) * COLUMNS));
		const row = Math.min(ROWS - 1, Math.floor((Math.asin(n.y) / Math.PI + 0.5) * ROWS));
		const head = (row * COLUMNS + column) * (SLOTS + 1);
		let sum = table.data[head]! & 3;
		for (let i = 1; i <= table.data[head]! >> 2; i++) {
			const s = 4 * table.data[head + i]!;
			const near = n.x * satellites[s]! + n.y * satellites[s + 1]! + n.z * satellites[s + 2]!;
			if (near > Math.cos(FOOTPRINT) && satellites[s + 3]! > 0) sum++;
		}
		return sum;
	}

	it('finds the same satellites as the geometry, also some time after it was made', () => {
		const table = new Table(FOOTPRINT);
		const n = new Vector3();
		const place = new Vector3();
		let checked = 0;
		for (const stage of [1, 28, 196, belt, double])
			for (const t of [-100, 900, 2_222]) {
				table.fill(directions(t, stage), stage);
				expect(table.dropped).toBe(0);
				// 0.85 degrees further on: the table still has to hold.
				const later = t + (0.8 * DEG) / SATELLITES[0]!.rate;
				const now = directions(later, stage);
				for (let k = 0; k < 900; k++) {
					// Points spread evenly over the sphere.
					const y = 1 - (2 * (k + 0.5)) / 900;
					const r = Math.sqrt(1 - y * y);
					n.set(r * Math.cos(k * 2.39996), y, r * Math.sin(k * 2.39996));
					// Leave out points on an edge, where rounding decides.
					const edge = [0.02, -0.02].map((d) =>
						inView(place.copy(n).multiplyScalar(EARTH_RADIUS), SATELLITES, stage, later, TEACHING.limit + d)
					);
					if (edge[0] !== edge[1]) continue;
					checked++;
					expect(Math.min(2, count(table, now, n))).toBe(Math.min(2, edge[0]!));
				}
			}
		expect(checked).toBeGreaterThan(13_000);
	});
	it('has room for every moment of the scene', () => {
		const table = new Table(FOOTPRINT);
		for (const t of times(0, 5_700, 190))
			for (const stage of [belt, double]) {
				table.fill(directions(t, stage), stage);
				expect(table.dropped).toBe(0);
			}
	});
});

describe('the line to the place', () => {
	const out: [Link, Link] = [
		{ satellite: -1, strength: 0 },
		{ satellite: -1, strength: 0 }
	];
	it('goes to the satellite that serves it and never to one below the limit', () => {
		const p = new Vector3();
		for (const count of [1, 28, belt])
			for (const t of times(-200, 900, 7)) {
				const [a, b] = linksTo(directions(t, count), count, out);
				expect(a.satellite).toBe(serving(PLACE_AT, SATELLITES, count, t));
				expect(a.strength + b.strength).toBeLessThanOrEqual(1 + 1e-9);
				for (const { satellite, strength } of [a, b])
					if (strength > 0)
						expect(elevationOf(PLACE_AT, positionAt(SATELLITES[satellite]!, t, p))).toBeGreaterThan(25);
			}
	});
	it('is there while the first satellite is in view, and gone before others come', () => {
		const at = (time: number) => {
			const count = coverAt(time).count;
			const [a, b] = linksTo(directions(coverClock(time), count), Math.ceil(count), out);
			return a.strength + b.strength;
		};
		expect(at(1)).toBe(0);
		expect(at(5)).toBe(1);
		expect(at(COVER.fill - 0.3)).toBe(0);
		// From then on one satellite follows the other.
		for (const time of times(COVER.out, COVER.end, 0.1)) expect(at(time)).toBeGreaterThan(0.3);
	});
});

describe('times', () => {
	it('runs on one clock without a jump, faster above the globe than over the city', () => {
		expect(demandClock(0)).toBeCloseTo(coverClock(COVER.end), 6);
		const speed = (f: (t: number) => number, t: number) => (f(t + 0.01) - f(t - 0.01)) / 0.02;
		expect(speed(coverClock, 10)).toBeCloseTo(LAPSE.cover, 6);
		expect(speed(demandClock, 0.02)).toBeCloseTo(LAPSE.cover, 0);
		expect(speed(demandClock, 10)).toBeCloseTo(LAPSE.demand, 6);
		for (const t of times(0.1, DEMAND.end, 0.1)) expect(demandClock(t)).toBeGreaterThan(demandClock(t - 0.1));
	});
	it('closes the belt, and leaves it closed while the city asks for more', () => {
		const share = (time: number) => bandShare(SATELLITES, coverAt(time).count, coverClock(time), within);
		const within = { south: -BAND, north: BAND, rows: 120 };
		expect(coverAt(COVER.closed).count).toBe(belt);
		expect(share(COVER.gaps + 1)).toBeLessThan(0.2);
		expect(share(COVER.grow + 5)).toBeGreaterThan(share(COVER.gaps + 1));
		expect(share(COVER.end)).toBeCloseTo(1, 3);
		for (const t of [6, 12, 17, 28]) expect(demandAt(t).count).toBeGreaterThanOrEqual(belt);
		expect(demandAt(0)).toMatchObject({ count: coverAt(COVER.end).count, place: coverAt(COVER.end).place });
	});
});

describe('the city', () => {
	it('keeps its satellites in view for the whole demonstration', () => {
		const p = new Vector3();
		for (const t of times(DEMAND.few, DEMAND.end, 0.5))
			for (const i of CREW)
				expect(elevationOf(PLACE_AT, positionAt(SATELLITES[i]!, demandClock(t), p))).toBeGreaterThan(25);
		// The first one is the one that serves the place by the rule of the model when the camera arrives.
		for (const t of times(3, DEMAND.more, 0.5))
			expect(serving(PLACE_AT, SATELLITES, belt, demandClock(t))).toBe(CREW[0]);
	});
	it('has marks for all users, close to the place', () => {
		expect(PEOPLE).toHaveLength(DEMO.mostUsers / DEMO.usersPerMark);
		for (const p of PEOPLE) expect(p.angleTo(PEOPLE[0]!) * EARTH_RADIUS).toBeLessThan(115_000);
		expect(PEOPLE[0]!.angleTo(PLACE_AT)).toBeLessThan(1e-7);
	});
	it('deals out what there is, no more: the beam keeps its width and the lines grow thin', () => {
		const line = (users: number, satellites: number) => widthOf(users, satellites);
		for (const users of [60, 600, 6_000])
			expect(line(users, 1) * (users / DEMO.usersPerMark)).toBeCloseTo(1, 9);
		expect(line(6_000, 4) / line(6_000, 1)).toBeCloseTo(capacityOf(4) / ONE, 9);
		expect(line(6_000, 4) / line(6_000, 1)).toBeLessThan(4);
		expect(usersAt(demandAt(DEMAND.crowded).active)).toBeCloseTo(6_000, 6);
		expect(usersAt(demandAt(DEMAND.few).active)).toBeCloseTo(60, 6);
	});
	it('gives every person one satellite, and each satellite about as many', () => {
		for (const added of [0, 1, 2, 3]) {
			const served = CREW.map((_, c) => PEOPLE.reduce((n, _p, p) => n + satelliteOf(p, added, c), 0));
			expect(served.reduce((a, b) => a + b)).toBe(PEOPLE.length);
			const even = PEOPLE.length / (added + 1);
			served.forEach((n, c) => (c > added ? expect(n).toBe(0) : expect(Math.abs(n - even)).toBeLessThan(3)));
		}
		for (const added of times(0, 3, 0.05))
			for (let p = 0; p < 40; p++)
				expect(CREW.reduce((n, _, c) => n + satelliteOf(p, added, c), 0)).toBeLessThanOrEqual(1);
	});
});

describe('cameras', () => {
	const steps = [
		{ view: coverView, end: COVER.end },
		{ view: demandView, end: DEMAND.end }
	];
	it('move without a jump and stay above the air', () => {
		for (const [w, h] of WINDOWS) {
			const frame = makeFrame(w, h);
			const [p, q] = [new Vector3(), new Vector3()];
			for (const { view, end } of steps) {
				cameraPosition(view(frame, 0), q);
				for (const t of times(0.05, end, 0.05)) {
					const pose = view(frame, t);
					cameraPosition(pose, p);
					expect(Number.isFinite(pose.dist + pose.shiftX + pose.shiftY)).toBe(true);
					expect(p.length()).toBeGreaterThan(EARTH_RADIUS + 5e5);
					expect(p.distanceTo(q) / p.length()).toBeLessThan(0.06);
					q.copy(p);
				}
			}
			expect(
				cameraPosition(coverView(frame, COVER.end), p).distanceTo(cameraPosition(demandView(frame, 0), q))
			).toBeLessThan(1);
		}
	});
	it('have the place, its first satellites and all of the city inside the free part of the window', () => {
		const p = new Vector3();
		for (const [w, h] of WINDOWS) {
			const frame = makeFrame(w, h);
			const room = roomBeside(frame);
			const view = Object.assign(new View(), { width: w, height: h });
			const inside = (at: Vector3, slack = 0) => {
				view.project(at, p);
				expect(p.x / w).toBeGreaterThan(room.left - slack);
				expect(p.x / w).toBeLessThan(room.right + slack);
				expect(p.y / h).toBeGreaterThan(room.top - slack);
				expect(p.y / h).toBeLessThan(room.bottom + slack);
			};
			const at = new Vector3();
			for (const t of [3.2, 5, 6.8]) {
				view.update(coverView(frame, t));
				inside(PLACE_AT);
				inside(positionAt(SATELLITES[0]!, coverClock(t), at));
			}
			for (const t of [DEMAND.few + 0.4, 12, 18, DEMAND.end]) {
				view.update(demandView(frame, t));
				for (const person of PEOPLE) inside(at.copy(person).multiplyScalar(EARTH_RADIUS), 0.015);
				for (const i of CREW) inside(positionAt(SATELLITES[i]!, demandClock(t), at), 0.03);
			}
		}
	});
});
