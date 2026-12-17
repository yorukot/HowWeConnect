import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Controls } from '#lib/engine/controls.ts';
import { Director } from '#lib/engine/director.ts';
import { Escort, NEAREST, nearest } from '#lib/engine/escort.ts';
import { satellitePose } from '#lib/engine/framing.ts';
import { sunDirection } from '#lib/engine/shaders/space.ts';
import { View } from '#lib/engine/view.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { modelFor, NETWORKS, readDetails, readSky } from '#lib/space/catalog.ts';
import { PLACE_AT, SATELLITES } from '#lib/space/constellation.ts';
import { CREW } from '#lib/space/cover-views.ts';
import { type Guest, guestAt, newGuest } from '#lib/space/guest.ts';
import { positionAt } from '#lib/space/orbit.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SPACE_TOPIC } from '#lib/tour/space-explore.ts';
import { DEG } from '#lib/world/math.ts';
import { cameraPosition, clonePose, type Pose } from '#lib/world/pose.ts';

const file = (path: string) => {
	const b = readFileSync(path);
	return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const sky = readSky(file('static/data/space/satellites.bin'));
const details = readDetails(file('static/data/space/details.bin'), sky);
const called = (name: string) => details.search(name, 1)[0]!;
const all = Array.from({ length: sky.count }, (_, i) => i);
const WINDOWS = [
	[1440, 900],
	[390, 844],
	[844, 390]
] as const;

const at = (index: number, clock = 0, out = newGuest()): Guest =>
	guestAt(sky, index, clock, sunDirection(sky.epoch / 1000 + clock, new Vector3()), out);
const heightOf = (pose: Pose) => cameraPosition(pose, new Vector3()).length() - EARTH_RADIUS;

/** Low, higher, very high, and some for which there is no model: two stations, one on a long orbit. */
const STARLINK = called('STARLINK-30');
const ASTRA = called('ASTRA 1L');
const ISS = called('25544');
const LONG = all.reduce((a, b) => (sky.elements[b * 12 + 1]! > sky.elements[a * 12 + 1]! ? b : a));
const SOME = [STARLINK, called('ONEWEB-0012'), ASTRA, ISS, called('48274'), LONG];

describe('a general model', () => {
	it('stands for flat satellites of networks in low orbit and for stationary ones, and for nothing else', () => {
		expect(modelFor(sky, STARLINK)).toBe('low');
		expect(modelFor(sky, ASTRA)).toBe('high');
		for (const name of ['25544', '48274', '20580', 'NAVSTAR 43', 'O3B FM2', 'GOES 16', 'SENTINEL-2A'])
			for (const index of details.search(name, 1)) expect(modelFor(sky, index), name).toBeNull();
		for (const i of all) {
			const { model, purposes, network } = details.facts(i);
			if (model === 'low') expect(NETWORKS).toContain(network);
			if (model) expect(purposes).toContain('communications');
		}
	});

	it('stands upright, with its antennas to the Earth and its wings as far to the Sun as they go', () => {
		for (const index of [STARLINK, ASTRA]) {
			const guest = at(index, 500);
			const up = guest.at.clone().normalize();
			expect(new Vector3(0, 1, 0).applyQuaternion(guest.place.quat).dot(up)).toBeCloseTo(1, 6);
			expect(guest.ahead.dot(up)).toBeCloseTo(0, 6);
			expect(guest.front.dot(up)).toBeCloseTo(0, 6);
			// Seen from the side on which the Sun shines.
			expect(guest.front.dot(sunDirection(sky.epoch / 1000 + 500, new Vector3()))).toBeGreaterThan(-0.2);
		}
		// One that stands still above the ground flies east with it.
		const guest = at(ASTRA);
		const east = new Vector3(0, 1, 0).cross(guest.at).normalize();
		expect(guest.ahead.dot(east)).toBeGreaterThan(0.99);
	});
});

describe('the way to a satellite that is followed', () => {
	it('leads to it without losing it, stops beside it, and back to the view in which it began', () => {
		for (const [w, h] of WINDOWS)
			for (const index of SOME) {
				const frame = makeFrame(w, h);
				const view = Object.assign(new View(), { width: w, height: h });
				const escort = new Escort();
				const guest = at(index);
				const first = satellitePose(frame, guest.at);
				const pose = clonePose(first);
				const name = `${w}x${h} ${details.facts(index).name}`;
				let away = Infinity;
				let turns = 0;
				const p = new Vector3();
				for (; turns < 60; turns++) {
					expect(escort.zoom(-0.16, pose, guest)).toBe(0);
					escort.place(frame, guest, pose);
					view.update(pose);
					view.project(guest.at, p);
					for (const x of [p.x / w, p.y / h]) {
						expect(x, name).toBeGreaterThan(0.08);
						expect(x, name).toBeLessThan(0.92);
					}
					expect(heightOf(pose), name).toBeGreaterThan(0.35 * (guest.at.length() - EARTH_RADIUS));
					if (escort.depth === away) break;
					expect(escort.depth, name).toBeLessThan(away);
					away = escort.depth;
				}
				// As many notches of a wheel as a visitor has patience for.
				expect(turns, name).toBeLessThan(36);
				expect(away).toBeCloseTo(guest.model ? NEAREST[guest.model] : nearest(guest), 3);
				expect(p.z, name).toBeCloseTo(away, guest.model ? 2 : -2);
				expect(escort.beside(guest)).toBe(1);
				// The edge of the Earth is in the picture: one sees where the satellite is.
				if (guest.model) {
					const back = new Vector3(0, 0, 1).applyQuaternion(pose.quat);
					const down = Math.asin(back.dot(guest.at.clone().normalize())) / DEG;
					const dip = Math.acos(EARTH_RADIUS / guest.at.length()) / DEG;
					expect(dip - down, name).toBeGreaterThan(2);
					expect(dip - down, name).toBeLessThan(8);
				}

				let left = 0;
				for (let i = 0; i < 60 && escort.active; i++) {
					left = escort.zoom(0.16, pose, guest);
					escort.place(frame, guest, pose);
				}
				expect(escort.active).toBe(false);
				expect(left, 'what is left goes to the view of the Earth').toBeGreaterThan(0);
				expect(pose.dist / first.dist).toBeCloseTo(1, 6);
				expect(pose.quat.angleTo(first.quat)).toBeLessThan(1e-6);
			}
	});

	it('moves without a jump', () => {
		for (const index of SOME) {
			const frame = makeFrame(1440, 900);
			const guest = at(index);
			const escort = new Escort();
			const pose = satellitePose(frame, guest.at);
			const [before, now] = [cameraPosition(pose, new Vector3()), new Vector3()];
			let quat = pose.quat.clone();
			for (let i = 0; i < 800; i++) {
				escort.zoom(-0.01, pose, guest);
				escort.place(frame, guest, pose);
				cameraPosition(pose, now);
				expect(now.distanceTo(before) / escort.depth).toBeLessThan(0.16);
				expect(pose.quat.angleTo(quat) / DEG).toBeLessThan(3);
				before.copy(now);
				quat = pose.quat.clone();
			}
		}
	});

	it('turns around the satellite, which stays where it is', () => {
		const frame = makeFrame(1440, 900);
		const guest = at(STARLINK);
		const escort = new Escort();
		const pose = satellitePose(frame, guest.at);
		for (let i = 0; i < 60; i++) escort.zoom(-0.2, pose, guest);
		for (const [yaw, pitch] of [
			[40, 10],
			[-160, -400],
			[10, 900]
		] as const) {
			escort.turn(yaw, pitch, guest);
			escort.place(frame, guest, pose);
			expect(pose.focus.distanceTo(guest.at)).toBeLessThan(1e-3);
			expect(pose.dist).toBeCloseTo(NEAREST.low, 6);
			const up = new Vector3(0, 1, 0).applyQuaternion(pose.quat).dot(guest.at.clone().normalize());
			expect(up, 'upright').toBeGreaterThan(0.05);
		}
	});
});

describe('the visitor beside a satellite', () => {
	const beside = (index: number, zooms = 18) => {
		const d = new Director(1440, 900);
		const own = newGuest();
		d.locate = (i, clock, out) => {
			if (i < 0) return null;
			out.copy(at(i, clock, own).at);
			return own;
		};
		d.open('all-satellites');
		run(d, 8);
		d.pickOut(index);
		run(d, 4);
		for (let i = 0; i < zooms; i++) {
			d.controls.zoom(-0.45);
			run(d, 0.6);
		}
		return d;
	};
	const run = (d: Director, seconds: number, dt = 1 / 30) => {
		for (let t = 0; t < seconds; t += dt) d.advance(dt);
	};
	const away = (d: Director) =>
		cameraPosition(d.pose, new Vector3()).distanceTo(at(d.watch.chosen, d.watch.clock).at);

	it('goes with it, however fast the time runs', () => {
		const d = beside(STARLINK);
		for (const pace of [1, 60, 600] as const) {
			d.watch.run(pace);
			for (let i = 0; i < 60; i++) {
				d.advance(1 / 30);
				expect(away(d)).toBeCloseTo(NEAREST.low, 3);
			}
		}
		expect(d.layers.space.sky).toMatchObject({ guest: STARLINK, beside: 1 });
	});

	it('turns around it by hand, and above the Earth lets it go', () => {
		const d = beside(STARLINK);
		d.turning();
		d.controls.nudge(40, 0);
		const before = d.pose.quat.clone();
		run(d, 1);
		expect(d.watch.following).toBe(true);
		expect(d.pose.quat.angleTo(before) / DEG).toBeGreaterThan(4);
		expect(away(d)).toBeCloseTo(NEAREST.low, 3);
		for (let i = 0; i < 30; i++) {
			d.controls.zoom(0.45);
			run(d, 0.4);
		}
		expect(d.pose.focus.length()).toBe(0);
		expect(d.layers.space.sky).toMatchObject({ guest: -1, beside: 0 });
		d.turning();
		expect(d.watch.following).toBe(false);
	});

	it('is brought back to a view of the Earth when he lets go of it', () => {
		for (const letGo of [
			(d: Director) => (d.watch.following = false),
			(d: Director) => d.pickOut(-1),
			(d: Director) => d.pickOut(ASTRA),
			(d: Director) => d.open('constellations')
		]) {
			const d = beside(STARLINK);
			letGo(d);
			let last = heightOf(d.pose);
			for (let i = 0; i < 150; i++) {
				d.advance(1 / 30);
				const now = heightOf(d.pose);
				expect(now, 'never towards the ground').toBeGreaterThan(Math.min(last, 4e5) * 0.98);
				// Input on the way does not leave the camera somewhere in between.
				if (i === 30) d.take();
				last = now;
			}
			expect(d.flying).toBe(false);
			expect(d.pose.focus.length()).toBe(0);
			expect(heightOf(d.pose)).toBeGreaterThan(1e7);
			expect(d.layers.space.sky).toMatchObject({ guest: -1, beside: 0 });
		}
	});

	it('stays there when he lights other groups, or taps beside it', () => {
		const d = beside(STARLINK);
		d.pickOut(-1, false);
		d.choose('purpose', 1);
		for (let i = 0; i < 90; i++) {
			d.advance(1 / 30);
			expect(away(d)).toBeCloseTo(NEAREST.low, 3);
		}
		expect(d.watch.chosen).toBe(STARLINK);
	});

	it('is taken back in time by one that rises beyond the camera', () => {
		const d = beside(LONG, 3);
		d.watch.run(600);
		for (let i = 0; i < 900; i++) {
			d.advance(1 / 30);
			expect(Number.isFinite(d.pose.dist) && d.pose.dist > 0).toBe(true);
			expect(heightOf(d.pose)).toBeGreaterThan(1e5);
		}
	});

	it('arrives at once where motion is reduced', () => {
		const d = new Director(1440, 900);
		d.setReduced(true);
		d.locate = (i, clock, out) => {
			if (i < 0) return null;
			const guest = at(i, clock);
			out.copy(guest.at);
			return guest;
		};
		d.open('all-satellites');
		d.advance(0.1);
		d.pickOut(STARLINK);
		d.advance(0.1);
		for (let i = 0; i < 18; i++) {
			d.controls.zoom(-0.45);
			d.advance(0.02);
		}
		expect(away(d)).toBeCloseTo(NEAREST.low, 3);
	});
});

describe('every view of "Internet from space"', () => {
	it('can be brought nearer and farther in every window, and never runs into the ground', () => {
		const views = SPACE_TOPIC.groups.flatMap(({ views }) => views);
		const size = ({ dist, focus }: Pose) => (focus.lengthSq() < 1 ? dist - EARTH_RADIUS : dist);
		for (const [w, h] of WINDOWS)
			for (const view of views) {
				const made = view.choices?.map(({ id, values }) => values.map((v) => [id, v] as const)) ?? [];
				for (const choice of [null, ...made.flat()]) {
					const choices = Object.fromEntries([
						...(view.choices ?? []).map(({ id, initial }) => [id, initial]),
						...(choice ? [choice] : [])
					]);
					const subject = view.turns?.(choices) ?? view.subject;
					for (const way of [-1, 1]) {
						const { pose } = view.compose(makeFrame(w, h), view.plays ?? 0, choices);
						const controls = new Controls();
						controls.adopt(subject, pose);
						const before = size(pose);
						for (let i = 0; i < 200; i++) {
							controls.zoom(way * 0.1);
							controls.update(0.05, pose);
							expect(heightOf(pose)).toBeGreaterThan(1);
						}
						const times = way < 0 ? before / size(pose) : size(pose) / before;
						expect(times, `${view.id} ${choice ?? ''} ${w}x${h} ${way}`).toBeGreaterThan(2);
					}
				}
			}
	});

	it('keeps the city where it is while one comes nearer to it, with the satellites above', () => {
		const view = SPACE_TOPIC.groups.flatMap(({ views }) => views).find((v) => v.id === 'capacity-lab')!;
		const p = new Vector3();
		for (const [w, h] of WINDOWS) {
			const { pose, space } = view.compose(makeFrame(w, h), 0, {});
			const camera = Object.assign(new View(), { width: w, height: h });
			const place = () => {
				camera.update(pose);
				camera.project(PLACE_AT, p);
				return [p.x / w, p.y / h] as const;
			};
			const [x, y] = place();
			for (const i of CREW) {
				camera.project(positionAt(SATELLITES[i]!, space.clock, p), p);
				for (const part of [p.x / w, p.y / h]) {
					expect(part, `${w}x${h} ${i}`).toBeGreaterThan(0.02);
					expect(part, `${w}x${h} ${i}`).toBeLessThan(0.98);
				}
			}
			const controls = new Controls();
			controls.adopt('earth', pose);
			controls.zoom(-2);
			controls.update(0.05, pose, true);
			const now = place();
			expect(now[0]).toBeCloseTo(x, 6);
			expect(now[1]).toBeCloseTo(y, 6);
			expect(x).toBeGreaterThan(w > 1000 ? 0.3 : 0.15);
			expect(x).toBeLessThan(0.85);
			expect(y).toBeGreaterThan(0.3);
			expect(y).toBeLessThan(0.9);
		}
	});
});
