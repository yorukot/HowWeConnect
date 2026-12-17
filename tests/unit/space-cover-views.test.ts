import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Table } from '../../src/lib/engine/actors/coverage';
import { View } from '../../src/lib/engine/view';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { capacityOf, DEMO, ONE } from '../../src/lib/space/capacity';
import { COLUMNS, ROWS, SLOTS } from '../../src/lib/engine/shaders/coverage';
import { BAND, FOOTPRINT, PLACE_AT, SATELLITES, STAGES, TEACHING } from '../../src/lib/space/constellation';
import {
	belowNumbers,
	COVER,
	coverAt,
	coverClock,
	coverView,
	CREW,
	deal,
	DEMAND,
	demandAt,
	demandClock,
	demandView,
	EDGE,
	front,
	joined,
	LAPSE,
	type Link,
	linksTo,
	PEOPLE,
	usersAt,
	widthOf
} from '../../src/lib/space/cover-views';
import { bandShare } from '../../src/lib/space/coverage';
import { builtUp, CELL } from '../../src/lib/space/delhi';
import { positionAt, positionsAt } from '../../src/lib/space/orbit';
import { elevationOf, inView, serving } from '../../src/lib/space/visibility';
import { makeFrame } from '../../src/lib/tour/frame';
import { roomBeside } from '../../src/lib/travel/camera';
import { DEG, geoToUnit } from '../../src/lib/world/math';
import { cameraPosition, FOV_DEG } from '../../src/lib/world/pose';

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
	it('shows a city: built-up land that closes in the middle and thins out into towns', () => {
		const cells = builtUp();
		const km = (i: number) =>
			PLACE_AT.angleTo(new Vector3(cells[i * 5]!, cells[i * 5 + 1]!, cells[i * 5 + 2]!)) *
			(EARTH_RADIUS / 1000);
		const count = cells.length / 5;
		const size = (CELL * EARTH_RADIUS) / 1000;
		/** Share of the land between two distances that is built up. */
		const share = (from: number, to: number) => {
			let sum = 0;
			for (let i = 0; i < count; i++) if (km(i) >= from && km(i) < to) sum += cells[i * 5 + 3]! * size ** 2;
			return sum / (Math.PI * (to ** 2 - from ** 2));
		};
		expect(share(0, 15)).toBeGreaterThan(0.95);
		expect(share(15, 40)).toBeLessThan(0.6);
		expect(share(40, 100)).toBeLessThan(0.15);
		expect(share(40, 100)).toBeGreaterThan(0.02);
		for (let i = 0; i < count; i++) {
			expect(cells[i * 5 + 3]!).toBeGreaterThan(0);
			expect(cells[i * 5 + 3]!).toBeLessThanOrEqual(1);
			// Nothing of it ends at a straight edge.
			expect(cells[i * 5 + 4]!).toBeGreaterThan(0);
			if (km(i) > 190) expect(cells[i * 5 + 4]!).toBeLessThan(0.1);
		}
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
	it('gives every active mark its line, and every satellite its part of them', () => {
		const out = new Float32Array(PEOPLE.length * CREW.length);
		const of = (p: number, c: number) => out[p * CREW.length + c]!;
		for (const active of [0.4, 3, 7.5, 30, 300])
			for (const added of [0, 0.3, 1, 1.02, 1.8, 2, 2.6, 3]) {
				deal(active, added, out);
				let lines = 0;
				PEOPLE.forEach((_, p) => {
					const parts = CREW.map((_, c) => of(p, c));
					lines += parts.filter((x) => x > 0).length;
					expect(parts.reduce((a, b) => a + b)).toBeCloseTo(Math.min(1, Math.max(0, active - p)), 4);
				});
				// As many as the actor has room for.
				expect(lines).toBeLessThanOrEqual(Math.ceil(active) + CREW.length - 1);
				CREW.forEach((_, c) => {
					const sum = PEOPLE.reduce((n, _, p) => n + of(p, c), 0);
					expect(sum).toBeCloseTo((active * Math.min(1, Math.max(0, added + 1 - c))) / (1 + added), 2);
				});
			}
		// Also three marks keep four satellites at work.
		deal(3, 3, out);
		for (const c of CREW.keys()) expect(PEOPLE.some((_, p) => of(p, c) > 0.2)).toBe(true);
	});
	it('has no satellite in the beam of another while more than one serves, in the tour and after it', () => {
		const [at, foot, p] = [new Vector3(), new Vector3(), new Vector3()];
		for (const [w, h] of WINDOWS) {
			const frame = makeFrame(w, h);
			const view = Object.assign(new View(), { width: w, height: h });
			view.update(demandView(frame, DEMAND.end));
			view.project(PLACE_AT, foot);
			const moments = times(DEMAND.more + 1.2, DEMAND.end, 0.4).map((t) => ({
				clock: demandClock(t),
				crew: CREW.slice(0, 1 + Math.ceil(demandAt(t).added))
			}));
			// "Sharing the sky" goes on from `better` for 14 seconds of the model.
			for (const on of [0, 5, 10, 14])
				moments.push({ clock: demandClock(DEMAND.better) + on, crew: CREW.slice() });
			for (const { clock, crew } of moments) {
				const seen = crew.map((i) => {
					view.project(positionAt(SATELLITES[i]!, clock, at), p);
					return { x: p.x, y: p.y };
				});
				for (const a of seen)
					for (const b of seen) {
						if (a === b) continue;
						const [dx, dy] = [foot.x - b.x, foot.y - b.y];
						const k = Math.min(1, Math.max(0, ((a.x - b.x) * dx + (a.y - b.y) * dy) / (dx * dx + dy * dy)));
						// Half a craft and half a beam are 0.04 of the height together.
						const away = Math.hypot(a.x - b.x - k * dx, a.y - b.y - k * dy);
						expect(away / Math.min(w, h), `${w}x${h} at ${clock}`).toBeGreaterThan(0.04);
					}
			}
		}
	});
});

describe('the edge of the belt', () => {
	it('is the northernmost ground that ever sees a satellite', () => {
		const at = (lat: number) => geoToUnit(lat, EDGE.at.lon).multiplyScalar(EARTH_RADIUS);
		const seen = (lat: number) =>
			times(0, 6_000, 4).some((t) => inView(at(lat), SATELLITES, belt, t, TEACHING.limit) > 0);
		expect(seen(EDGE.at.lat - 0.1)).toBe(true);
		expect(seen(EDGE.at.lat + 0.1)).toBe(false);
		// The satellites themselves stay further south, so that the name is true there.
		const highest = Math.max(
			...SATELLITES.slice(0, 28).map((s) => Math.asin(positionAt(s, 0, new Vector3()).y / s.radius) / DEG)
		);
		expect(highest).toBeLessThanOrEqual(TEACHING.inclination + 1e-6);
		expect(highest).toBeLessThan(EDGE.at.lat);
		expect(EDGE.at.lat).toBeGreaterThan(BAND);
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
	it('draws back without the Earth going to and fro in the window', () => {
		for (const [w, h] of WINDOWS) {
			const frame = makeFrame(w, h);
			// Upper and left end of the disc, as shares of the window.
			const ends = times(COVER.out, COVER.end, 0.2).map((t) => {
				const { dist, shiftX, shiftY } = coverView(frame, t);
				const radius = 1 / Math.sqrt((dist / EARTH_RADIUS) ** 2 - 1) / (2 * Math.tan((FOV_DEG / 2) * DEG));
				return [0.5 - shiftY - radius, 0.5 + shiftX - radius / frame.aspect];
			});
			for (const k of [0, 1]) {
				const way = Math.sign(ends.at(-1)![k]! - ends[0]![k]!);
				for (let i = 1; i < ends.length; i++)
					expect((ends[i]![k]! - ends[i - 1]![k]!) * way, `${w}x${h}`).toBeGreaterThan(-1e-6);
			}
		}
	});
	it('keeps the Earth beside the sentences, or below them, while one satellite passes', () => {
		const [n, p, dir] = [new Vector3(), new Vector3(), new Vector3()];
		for (const [w, h] of WINDOWS) {
			const frame = makeFrame(w, h);
			const view = Object.assign(new View(), { width: w, height: h });
			for (const t of times(0, COVER.end, 0.5)) {
				const pose = coverView(frame, t);
				view.update(pose);
				// The edge of the disc, where the line of sight touches the ground.
				cameraPosition(pose, dir);
				const d = dir.length() / EARTH_RADIUS;
				dir.normalize();
				const side = new Vector3(0, 1, 0).cross(dir).normalize();
				const up = dir.clone().cross(side);
				for (let i = 0; i < 360; i++) {
					const [c, s] = [Math.cos(i * DEG), Math.sin(i * DEG)].map((x) => x * Math.sqrt(1 - 1 / (d * d)));
					n.copy(dir)
						.multiplyScalar(1 / d)
						.addScaledVector(side, c!)
						.addScaledVector(up, s!);
					view.project(n.multiplyScalar(EARTH_RADIUS), p);
					if (frame.portrait) expect(p.y / h, `${w}x${h} at ${t}`).toBeGreaterThan(0.34);
					else if (p.y > 0.2 * h && p.y < 0.6 * h)
						expect(p.x / w, `${w}x${h} at ${t}`).toBeGreaterThan(roomBeside(frame).left - 0.03);
				}
			}
		}
	});
	it('have the place, its first satellites and all of the city inside the free part of the window', () => {
		const p = new Vector3();
		for (const [w, h] of WINDOWS) {
			const frame = makeFrame(w, h);
			const room = roomBeside(frame);
			const view = Object.assign(new View(), { width: w, height: h });
			const inside = (at: Vector3, slack = 0, { top } = room) => {
				view.project(at, p);
				expect(p.x / w).toBeGreaterThan(room.left - slack);
				expect(p.x / w).toBeLessThan(room.right + slack);
				expect(p.y / h).toBeGreaterThan(top - slack);
				expect(p.y / h).toBeLessThan(room.bottom + slack);
			};
			const at = new Vector3();
			// From the first contact to the last one.
			for (const t of [4, 6.4, 8.8]) {
				view.update(coverView(frame, t));
				inside(PLACE_AT);
				inside(positionAt(SATELLITES[0]!, coverClock(t), at), 0.06);
			}
			for (const t of [DEMAND.few + 0.4, 12, 18, DEMAND.end]) {
				view.update(demandView(frame, t));
				for (const person of PEOPLE) inside(at.copy(person).multiplyScalar(EARTH_RADIUS), 0.015);
				// Those that serve the city by then.
				for (const i of CREW.slice(0, 1 + Math.ceil(demandAt(t).added)))
					inside(
						positionAt(SATELLITES[i]!, demandClock(t), at),
						0.03,
						frame.portrait ? belowNumbers(frame) : room
					);
			}
		}
	});
});
