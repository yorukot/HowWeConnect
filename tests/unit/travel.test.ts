import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type Cut, cutAt } from '../../src/lib/engine/actors/cutaway';
import { strengthAt } from '../../src/lib/engine/actors/waves';
import { type Frame, makeFrame } from '../../src/lib/tour/frame';
import { pacificPose, SHOTS, TRAVEL, type TravelStep } from '../../src/lib/tour/travel';
import {
	connection,
	CONNECTION_S,
	CONNECTIONS,
	TRAVEL_PLACES,
	travelView
} from '../../src/lib/tour/travel-views';
import { branches } from '../../src/lib/travel/branches';
import { type Aim, eyeOf, frameShot, roomBeside, shotPose } from '../../src/lib/travel/camera';
import { houses } from '../../src/lib/travel/city';
import cell from '../../src/lib/travel/layout/cell.json';
import exchange from '../../src/lib/travel/layout/exchange.json';
import home from '../../src/lib/travel/layout/home.json';
import street from '../../src/lib/travel/layout/street.json';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { inQuarter, QUARTER } from '../../src/lib/travel/place';
import { isLink, LINKS, linkLength, route, type RouteId } from '../../src/lib/travel/routes';
import { blendTravel, cloneTravel, signal, STILL, type Travel } from '../../src/lib/travel/state';
import { cameraPosition } from '../../src/lib/world/pose';

const SHAPES = [
	[1920, 1080],
	[1440, 900],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[375, 812],
	[844, 390]
].map(([w, h]) => makeFrame(w!, h!));
const name = (f: Frame) => `${f.width}×${f.height}`;

/** The steps that go through the neighbourhood itself. */
const HERE = TRAVEL.filter((s) => !['internet', 'coast'].includes(s.id));
const FPS = 60;
const times = (step: TravelStep) =>
	Array.from({ length: Math.round(step.duration * FPS) + 1 }, (_, i) => Math.min(step.duration, i / FPS));

/** The camera in the metres of the neighbourhood. */
function eye(step: TravelStep, t: number, frame: Frame): Vector3 {
	const p = cameraPosition(step.compose(t, frame).pose, new Vector3()).sub(QUARTER.origin);
	return new Vector3(p.dot(QUARTER.east), p.dot(QUARTER.up), -p.dot(QUARTER.north));
}

describe('cameras of the neighbourhood', () => {
	it('depend on nothing but time and window', () => {
		for (const step of TRAVEL) {
			const frame = SHAPES[1]!;
			const t = step.duration * 0.6;
			const first = JSON.stringify(step.compose(t, frame));
			for (const other of [0, step.duration, 1.234]) step.compose(other, SHAPES[4]!);
			expect(JSON.stringify(step.compose(t, frame)), step.id).toBe(first);
		}
	});

	it('begin each step where the one before it ends', () => {
		for (const frame of SHAPES)
			TRAVEL.forEach((step, i) => {
				if (!i) return;
				const before = TRAVEL[i - 1]!;
				const a = before.compose(before.duration, frame).pose;
				const b = step.compose(0, frame).pose;
				const at = `${step.id} ${name(frame)}`;
				const off = cameraPosition(a, new Vector3()).distanceTo(cameraPosition(b, new Vector3()));
				expect(off / a.dist, at).toBeLessThan(1e-3);
				expect(a.quat.angleTo(b.quat), at).toBeLessThan(1e-3);
				expect(Math.abs(a.shiftX - b.shiftX) + Math.abs(a.shiftY - b.shiftY), at).toBeLessThan(1e-3);
			});
	});

	it('end with the view of the Pacific that the next part begins with', () => {
		const coast = TRAVEL.at(-1)!;
		expect(coast.id).toBe('coast');
		for (const frame of SHAPES) {
			const { pose, world, travel, web } = coast.compose(coast.duration, frame);
			expect(pose, name(frame)).toEqual(pacificPose(frame));
			// No cable and no satellite answers the question that is asked here.
			expect([world.activity, world.satellites, travel.presence]).toEqual([0, 0, 0]);
			expect(web.places).toBe(1);
			for (const s of web.signals) expect(s.on ? s.glow : 0).toBe(0);
		}
	});

	it('name the other shore when it is in sight, and speak of the ocean after that', () => {
		const coast = TRAVEL.at(-1)!;
		const mark = coast.marks.find((m) => m.id === 'los-angeles')!;
		expect(coast.cues.find((c) => c.id === 'coast.ocean')!.from).toBeGreaterThan(mark.from);
		const there = inQuarter(...mark.at).normalize();
		for (const frame of SHAPES)
			for (let t = mark.from; t <= coast.duration; t += 0.25) {
				const eye = cameraPosition(coast.compose(t, frame).pose, new Vector3());
				expect(there.dot(eye) / EARTH_RADIUS, `${name(frame)} at ${t}`).toBeGreaterThan(1);
			}
	});

	it('never jump, neither in place nor in angle nor in speed', () => {
		for (const frame of SHAPES)
			for (const step of TRAVEL) {
				let last: { p: Vector3; v: Vector3; turn: number; dist: number } | null = null;
				let before = step.compose(0, frame).pose;
				for (const t of times(step).slice(1)) {
					const { pose } = step.compose(t, frame);
					const at = `${step.id} ${name(frame)} at ${t.toFixed(2)}`;
					const p = cameraPosition(pose, new Vector3());
					const v = p
						.clone()
						.sub(cameraPosition(before, new Vector3()))
						.multiplyScalar(FPS / pose.dist);
					const turn = pose.quat.angleTo(before.quat) * FPS;
					// Lengths of view per second, and radians per second.
					expect(v.length(), `${at} speed`).toBeLessThan(16);
					expect(turn, `${at} turn`).toBeLessThan(2.4);
					if (last) {
						const change = v.distanceTo(last.v.clone().multiplyScalar(last.dist / pose.dist));
						expect(change, `${at} change of speed`).toBeLessThan(1.2);
						expect(Math.abs(turn - last.turn), `${at} change of turn`).toBeLessThan(0.2);
					}
					last = { p, v, turn, dist: pose.dist };
					before = pose;
				}
			}
	});

	it('come to rest before a step ends', () => {
		for (const frame of SHAPES)
			for (const step of HERE) {
				const [a, b] = [eye(step, step.duration - 0.02, frame), eye(step, step.duration, frame)];
				expect(a.distanceTo(b) / step.compose(step.duration, frame).pose.dist, step.id).toBeLessThan(2e-3);
			}
	});

	it('stay out of houses, walls, furniture and the ground', () => {
		type Solid = { x: [number, number]; y: [number, number]; z: [number, number]; name: string };
		const box = (id: string, x: number[], y: number[], z: number[]): Solid => ({
			name: id,
			x: [x[0]!, x[1]!],
			y: [y[0]!, y[1]!],
			z: [z[0]!, z[1]!]
		});
		const { building, flat, room, furniture, walls } = home;
		const w = room.window;
		const west = [flat.x[0]!, room.x[0]!];
		const top = walls.cut;
		const sill = flat.floor + w.sill;
		const standing = (id: string, f: { at: number[]; size: number[] }) =>
			box(
				id,
				[f.at[0]! - f.size[0]! / 2, f.at[0]! + f.size[0]! / 2],
				[f.at[1]!, f.at[1]! + f.size[1]!],
				[f.at[2]! - f.size[2]! / 2, f.at[2]! + f.size[2]! / 2]
			);
		const solids: Solid[] = [
			box('storeys below', building.x, [0, flat.floor], building.z),
			box('other flat', [flat.x[1]!, building.x[1]!], [0, building.roof], building.z),
			box('west wall north', west, [0, top], [building.z[0]!, w.z - w.width / 2]),
			box('west wall south', west, [0, top], [w.z + w.width / 2, 0]),
			box('below the window', west, [0, sill], building.z),
			box('above the window', west, [sill + w.height, top], building.z),
			box('north wall', room.x, [0, top], [room.z[0]! - walls.inner, room.z[0]!]),
			standing('desk', furniture.desk),
			standing('table', furniture.table),
			standing('sideboard', furniture.sideboard),
			box('cell building', cell.building.x, [0, cell.building.roof], cell.building.z),
			box('exchange', exchange.building.x, [0, exchange.building.roof], exchange.building.z)
		];
		const around = houses().filter((h) => Math.hypot(h.x + 70, h.z) < 900);
		for (const frame of SHAPES)
			for (const step of HERE)
				for (const t of times(step)) {
					const p = eye(step, t, frame);
					if (p.length() > 3000) continue;
					const at = `${step.id} ${name(frame)} at ${t.toFixed(2)}: ${p
						.toArray()
						.map((v) => v.toFixed(2))
						.join(' ')}`;
					expect(p.y, `${at} in the ground`).toBeGreaterThan(0.3);
					for (const s of solids) {
						const inside =
							p.x > s.x[0] && p.x < s.x[1] && p.y > s.y[0] && p.y < s.y[1] && p.z > s.z[0] && p.z < s.z[1];
						expect(inside, `${at} in ${s.name}`).toBe(false);
					}
					for (const h of around) {
						if (p.y > h.top + 0.5 || Math.hypot(p.x - h.x, p.z - h.z) > 40) continue;
						const a = (h.turn * Math.PI) / 180;
						const [dx, dz] = [p.x - h.x, p.z - h.z];
						const [u, v] = [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)];
						const inside = Math.abs(u) < h.width / 2 + 0.4 && Math.abs(v) < h.depth / 2 + 0.4;
						expect(inside, `${at} in ${h.thing}`).toBe(false);
					}
				}
	});

	it('keep what a scene shows beside the text in every window shape', () => {
		const aims = Object.entries(SHOTS) as [string, Aim][];
		for (const frame of SHAPES)
			for (const [id, aim] of aims) {
				const shot = frameShot(frame, aim);
				const pose = shotPose(shot);
				const { tall, short, ...rest } = aim;
				const { points } = { ...rest, ...(frame.portrait ? tall : frame.short ? short : {}) };
				const room = roomBeside(frame);
				const tan = Math.tan((28 * Math.PI) / 360);
				const at = eyeOf(shot);
				for (const [x, y, z] of points) {
					const d = new Vector3()
						.addScaledVector(QUARTER.east, x - at[0])
						.addScaledVector(QUARTER.up, y - at[1])
						.addScaledVector(QUARTER.north, at[2] - z)
						.applyQuaternion(pose.quat.clone().invert());
					expect(d.z, `${id} ${name(frame)}`).toBeLessThan(0);
					const u = 0.5 + shot.shiftX + d.x / -d.z / (2 * tan * frame.aspect);
					const v = 0.5 - shot.shiftY - d.y / -d.z / (2 * tan);
					expect(u, `${id} ${name(frame)} left`).toBeGreaterThan(room.left - 1e-3);
					expect(u, `${id} ${name(frame)} right`).toBeLessThan(room.right + 1e-3);
					expect(v, `${id} ${name(frame)} top`).toBeGreaterThan(room.top - 1e-3);
					expect(v, `${id} ${name(frame)} bottom`).toBeLessThan(room.bottom + 1e-3);
				}
			}
	});
});

describe('steps of the journey', () => {
	it('show every sentence before they end, and in a still', () => {
		for (const step of TRAVEL) {
			expect(step.stills.at(-1), step.id).toBe(step.duration);
			for (const t of step.stills) expect(t).toBeLessThanOrEqual(step.duration);
			for (const cue of step.cues) {
				expect(cue.from, cue.id).toBeLessThan(step.duration);
				const seen = step.stills.some((t) => t >= cue.from && (cue.to === undefined || t < cue.to));
				expect(seen, `${cue.id} in a still`).toBe(true);
			}
			for (const mark of step.marks) expect(mark.to, mark.id).toBeGreaterThan(mark.from);
		}
	});

	it('have names of their own', () => {
		const cues = TRAVEL.flatMap((s) => s.cues.map((c) => c.id));
		expect(new Set(cues).size).toBe(cues.length);
		expect(new Set(TRAVEL.map((s) => s.id)).size).toBe(TRAVEL.length);
	});

	it('never let a signal leap', () => {
		for (const step of HERE) {
			let last: Travel | null = null;
			for (const t of times(step)) {
				const { travel, pose } = step.compose(t, SHAPES[1]!);
				travel.signals.forEach((s, i) => {
					const b = last?.signals[i];
					expect(s.glow).toBeGreaterThanOrEqual(0);
					expect(s.glow).toBeLessThanOrEqual(1);
					if (!b || (s.glow < 0.02 && b.glow < 0.02)) return;
					const at = `${step.id} signal ${i} at ${t.toFixed(2)}`;
					expect(Math.abs(s.glow - b.glow), `${at} glow`).toBeLessThan(0.15);
					if (s.on !== b.on)
						return expect(Math.max(s.glow, b.glow), `${at} changes its line`).toBeLessThan(0.15);
					// No more than a small part of what the camera sees at once, or of the way through the air.
					const scale = Math.max(pose.dist, isLink(s.on) ? linkLength(s.on) / 8 : 0);
					expect(Math.abs(s.at - b.at), `${at} place`).toBeLessThan(0.05 * scale);
				});
				last = travel;
			}
		}
	});

	it('hand over the state of the neighbourhood from step to step', () => {
		HERE.forEach((step, i) => {
			if (!i) return;
			const before = HERE[i - 1]!;
			const a = before.compose(before.duration, SHAPES[1]!).travel;
			const b = step.compose(0, SHAPES[1]!).travel;
			for (const key of ['presence', 'home', 'ground', 'hall', 'phone', 'margin', 'traffic'] as const)
				expect(b[key], `${step.id} ${key}`).toBeCloseTo(a[key], 3);
		});
	});
});

describe('lines of the signal', () => {
	it('have no gaps and no way back', () => {
		for (const id of ['home', 'mobile'] as RouteId[]) {
			const { path, legs, length } = route(id);
			expect(legs[0]!.from).toBe(0);
			expect(legs.at(-1)!.to).toBeCloseTo(length, 6);
			legs.forEach((l, i) => {
				expect(l.to, l.id).toBeGreaterThan(l.from);
				if (i) expect(l.from, l.id).toBeCloseTo(legs[i - 1]!.to, 9);
			});
			const a = new Vector3();
			const b = new Vector3();
			for (let s = 0; s < length - 0.05; s += 0.05)
				expect(path.point(s, a).distanceTo(path.point(s + 0.05, b)), `${id} at ${s}`).toBeLessThan(0.0501);
		}
	});

	it('lead from the devices to where they are said to go', () => {
		const near = (p: Vector3, q: readonly number[], limit: number) =>
			expect(p.distanceTo(new Vector3(...q)), q.join()).toBeLessThan(limit);
		const fixed = route('home').path;
		near(fixed.points[0]!, home.devices.computer.at, 0.4);
		near(route('mobile').path.points[0]!, cell.antenna, 1.2);
		near(LINKS.cellular.to, cell.antenna, 0.01);
		near(LINKS.wifi.to, home.devices.router.at, 0.2);
		const inHall = fixed.points.some((p) => p.distanceTo(new Vector3(...exchange.racks.router.at)) < 2.2);
		expect(inHall).toBe(true);
	});

	it('gather the other homes into the exchange', () => {
		const all = branches();
		expect(all.filter((b) => b.house >= 0).length).toBeGreaterThan(80);
		const ends = all.map((b) => b.points.at(-1)!);
		const gate = new Vector3(-190, ends[0]!.y, street.ducts.z);
		for (const b of all) {
			expect(b.from).toBeGreaterThan(b.to);
			// Every line ends where another one passes, or at the exchange.
			const end = b.points.at(-1)!;
			if (end.distanceTo(gate) < 1.3) continue;
			const met = all.some(
				(o) =>
					o !== b &&
					o.house < 0 &&
					o.points.some((p, i) => {
						if (!i) return false;
						const q = o.points[i - 1]!;
						const d = p.clone().sub(q);
						const k = Math.min(1, Math.max(0, end.clone().sub(q).dot(d) / d.lengthSq()));
						return q.clone().addScaledVector(d, k).distanceTo(end) < 1.3;
					})
			);
			expect(met, `${b.house} ends at ${end.toArray().join()}`).toBe(true);
		}
	});

	it('send waves that fade in and out between two ends', () => {
		for (const link of ['wifi', 'phone', 'window', 'cellular'] as const) {
			const length = linkLength(link);
			let last = 0;
			for (let r = -length / 20; r < length * 1.1; r += length / 2000) {
				const now = strengthAt(link, r);
				if (r <= 0 || r >= length) expect(now).toBe(0);
				expect(Math.abs(now - last), `${link} at ${r}`).toBeLessThan(0.1);
				last = now;
			}
			expect(strengthAt(link, length / 2)).toBeGreaterThan(0.9);
		}
	});
});

describe('state of the neighbourhood', () => {
	const inside = (changes: Partial<Travel>): Travel => ({ ...cloneTravel(STILL), presence: 1, ...changes });

	it('blends to exactly its two ends', () => {
		const a = inside({ home: 1, signals: [signal('home', 12, 1, 3), signal(), signal()] });
		const b = inside({ ground: 1, signals: [signal('mobile', 3), signal('wifi', 1), signal()] });
		expect(blendTravel(a, b, 0, cloneTravel(STILL))).toEqual(a);
		expect(blendTravel(a, b, 1, cloneTravel(STILL))).toEqual(b);
		const out = cloneTravel(a);
		blendTravel(out, b, 1, out);
		expect(out).toEqual(b);
	});

	it('lets a signal go out before it is somewhere else', () => {
		const a = inside({ signals: [signal('home', 12), signal(), signal()] });
		const b = inside({ signals: [signal('mobile', 3), signal(), signal()] });
		const out = cloneTravel(STILL);
		for (let t = 0; t <= 1; t += 0.05) {
			const [s] = blendTravel(a, b, t, out).signals;
			expect([12, 3]).toContain(s.at);
			if (Math.abs(t - 0.5) < 0.04) expect(s.glow).toBeLessThan(0.1);
		}
	});

	it('closes every cut exactly as it was', () => {
		const at = new Vector3();
		const cuts = [home, exchange, street].flatMap((l) =>
			Object.entries((l as unknown as { cuts?: Record<string, Cut> }).cuts ?? {})
		);
		expect(cuts.length).toBeGreaterThan(5);
		for (const [id, cut] of cuts) {
			const there: number[][] = [];
			for (let o = 0; o <= 1.0001; o += 0.1) there.push([cutAt(cut, o, at), ...at.toArray()]);
			const back: number[][] = [];
			for (let o = 1; o >= -0.0001; o -= 0.1) back.unshift([cutAt(cut, Math.max(0, o), at), ...at.toArray()]);
			there.forEach((v, i) => v.forEach((x, k) => expect(x, id).toBeCloseTo(back[i]![k]!, 6)));
			expect(cutAt(cut, 0, at), id).toBe(1);
			expect(at.length(), id).toBe(0);
		}
	});
});

describe('free exploration of the neighbourhood', () => {
	it('has a view of every thing in every window', () => {
		for (const frame of SHAPES)
			for (const place of TRAVEL_PLACES) {
				const { pose, travel } = travelView(place, frame);
				expect(Number.isFinite(pose.dist) && pose.dist > 0.1, place).toBe(true);
				expect(travel.presence).toBe(1);
			}
	});

	it('marks one way to connect at a time and comes to rest', () => {
		for (const which of CONNECTIONS) {
			const end = connection(which);
			expect(CONNECTIONS.filter((c) => end[c] > 0)).toEqual([which]);
			expect(connection(which, CONNECTION_S + 5)).toEqual(end);
			for (const s of end.signals) if (s.on && !isLink(s.on)) expect(s.glow).toBe(0);
		}
	});
});
