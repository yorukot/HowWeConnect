import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Director } from '../../src/lib/engine/director';
import { View } from '../../src/lib/engine/view';
import { EARTH_RADIUS, MOON_DISTANCE, MOON_RADIUS } from '../../src/lib/physics/facts';
import { EARTH_SPIN } from '../../src/lib/remote/orbits';
import {
	COURSES,
	FOOT,
	HEIGHT_MARKS,
	heightsAt,
	heightsView,
	JOURNEY,
	MACHINES,
	MEASURED,
	momentAfter,
	MOON_SURFACE,
	moonView,
	onLine,
	ORBIT_MARKS,
	orbitsAt,
	ORBITS_LAPSE,
	orbitsTime,
	orbitsTurn,
	orbitsView,
	skinView,
	STANDS_OVER,
	STOP_IDS,
	STOPS,
	THREE,
	wholeView
} from '../../src/lib/space/height-views';
import { GEO_RADIUS, periodOf, positionAt } from '../../src/lib/space/orbit';
import { viewOfId } from '../../src/lib/tour/explore';
import { makeFrame } from '../../src/lib/tour/frame';
import { roomBeside } from '../../src/lib/travel/camera';
import { MOONWARD } from '../../src/lib/world/layout';
import { DEG, geoToUnit } from '../../src/lib/world/math';
import { cameraPosition, clonePose, type Pose } from '../../src/lib/world/pose';

const WINDOWS = [
	[1440, 900],
	[1920, 1080],
	[1024, 768],
	[390, 844]
] as const;
const frames = WINDOWS.map(([w, h]) => makeFrame(w, h));
const times = (end: number, step = 0.05) =>
	Array.from({ length: Math.round(end / step) + 1 }, (_, i) => i * step);
const eye = (pose: Pose) => cameraPosition(pose, new Vector3());
const seen = (frame: (typeof frames)[number], pose: ReturnType<typeof heightsView>) => {
	const view = Object.assign(new View(), { width: frame.width, height: frame.height, dpr: 1 });
	view.update(pose);
	return (p: Vector3) => view.project(p, new Vector3());
};

describe('the line from the sea to the Moon', () => {
	it('meets every height where it is, and ends on the Moon of the site', () => {
		for (const id of STOP_IDS) expect(onLine(STOPS[id]).length() - EARTH_RADIUS).toBeCloseTo(STOPS[id], 0);
		expect(onLine(MOON_SURFACE).distanceTo(MOONWARD.along.clone().multiplyScalar(MOON_DISTANCE))).toBeCloseTo(
			MOON_RADIUS,
			0
		);
		expect(Math.abs(FOOT.lat)).toBeLessThan(0.01);
	});
	it('has the machines on it, and they fly level', () => {
		for (const id of ['aircraft', 'station', 'navigation'] as const) {
			expect(MACHINES[id].origin.distanceTo(onLine(STOPS[id]))).toBeLessThan(0.001);
			expect(MACHINES[id].ahead.dot(MOONWARD.along)).toBeCloseTo(0, 6);
			expect(MACHINES[id].ahead.length()).toBeCloseTo(1, 6);
		}
	});
	it('counts heights from the ground and only the Moon from the middle of the Earth', () => {
		for (const id of STOP_IDS) expect(MEASURED[id]).toEqual({ metres: STOPS[id], from: 'ground' });
		expect(MEASURED.moon).toEqual({ metres: MOON_DISTANCE, from: 'centre' });
	});
	it('only grows', () => {
		let last = 0;
		for (const t of times(JOURNEY.end)) {
			const { reach } = heightsAt(t);
			expect(reach).toBeGreaterThanOrEqual(last - 1e-9);
			last = reach;
		}
		expect(10 ** last).toBeCloseTo(MOON_SURFACE, -3);
	});
	it('begins in the afternoon of the place', () => {
		const epoch = Date.parse('2026-12-16T16:00:00Z');
		const hours = (epoch / 3.6e6 + momentAfter(epoch) / 3600 + FOOT.lon / 15) % 24;
		expect(hours).toBeCloseTo(16, 6);
		expect(momentAfter(epoch)).toBeGreaterThanOrEqual(0);
		expect(momentAfter(epoch)).toBeLessThan(86_400);
	});
});

describe('the camera of the journey', () => {
	it('never jumps and never stands below the sea', () => {
		for (const frame of frames) {
			let before = heightsView(frame, 0);
			for (const t of times(JOURNEY.end).slice(1)) {
				const pose = heightsView(frame, t);
				expect(eye(pose).length(), `${frame.width} at ${t}`).toBeGreaterThan(EARTH_RADIUS + 5000);
				expect(Math.abs(Math.log(pose.dist / before.dist)), `${frame.width} at ${t}`).toBeLessThan(0.36);
				expect(pose.quat.angleTo(before.quat)).toBeLessThan(0.06);
				before = pose;
			}
		}
	});
	it('keeps the Earth in the picture all the way', () => {
		const ground = Array.from({ length: 36 * 17 }, (_, i) =>
			geoToUnit(-80 + 10 * Math.floor(i / 36), (i % 36) * 10).multiplyScalar(EARTH_RADIUS)
		);
		for (const frame of frames)
			for (const t of times(JOURNEY.end, 0.1).filter((t) => t > JOURNEY.station)) {
				const pose = heightsView(frame, t);
				const project = seen(frame, pose);
				const from = eye(pose);
				const there = ground.some((p) => {
					// In front of the horizon, and inside the window.
					if (from.dot(p) < EARTH_RADIUS ** 2) return false;
					const { x, y, z } = project(p);
					return z > 0 && x > 0 && x < frame.width && y > 0 && y < frame.height;
				});
				// From low above the sea there is no point of so coarse a grid in the picture.
				if (from.length() > EARTH_RADIUS * 1.5) expect(there, `${frame.width} at ${t}`).toBe(true);
			}
	});
	it('takes its time at each height', () => {
		const frame = frames[0]!;
		const near = (id: keyof typeof STOPS) =>
			times(JOURNEY.moon).filter(
				(t) => Math.abs(Math.log((heightsView(frame, t).focus.length() - EARTH_RADIUS) / STOPS[id])) < 0.25
			).length * 0.05;
		for (const id of STOP_IDS) expect(near(id), id).toBeGreaterThan(0.45);
	});
	it('rests at each machine, with the machine in the room beside the text', () => {
		for (const frame of frames) {
			const room = roomBeside(frame);
			for (const [t, at] of [
				[0, onLine(STOPS.aircraft)],
				[JOURNEY.station + 1, MACHINES.station.origin],
				[JOURNEY.navigation + 1, MACHINES.navigation.origin]
			] as const) {
				const p = seen(frame, heightsView(frame, t))(at);
				expect(p.x / frame.width).toBeGreaterThan(room.left);
				expect(p.x / frame.width).toBeLessThan(room.right);
				expect(p.y / frame.height).toBeGreaterThan(room.top);
				expect(p.y / frame.height).toBeLessThan(room.bottom);
			}
		}
	});
	it('shows the Earth and the Moon together, then the Earth alone', () => {
		for (const frame of frames) {
			const project = seen(frame, moonView(frame));
			const room = roomBeside(frame);
			for (const p of [new Vector3(), onLine(MOON_DISTANCE - EARTH_RADIUS)]) {
				const { x, y } = project(p);
				expect(x).toBeGreaterThan(room.left * frame.width);
				expect(x).toBeLessThan(frame.width);
				expect(y).toBeGreaterThan(0);
				expect(y).toBeLessThan(room.bottom * frame.height);
			}
			expect(skinView(frame).dist).toBeLessThan(EARTH_RADIUS * 20);
		}
	});
});

describe('three orbits under one clock', () => {
	const at = (kind: string, t: number, plane = 0, k = 0) => {
		const course = COURSES.filter((c) => c.kind === kind)[plane]!;
		return positionAt(
			{ ...course.orbit, phase: course.orbit.phase + course.ahead[k]! * DEG },
			t,
			new Vector3()
		);
	};
	it('are as high and as fast as they are', () => {
		for (const { kind, orbit } of COURSES) {
			const height = { station: 400e3, low: 480e3, medium: 20_200e3, ring: 0 }[kind];
			if (height) expect(orbit.radius).toBeCloseTo(EARTH_RADIUS + height, 0);
			else expect(orbit.radius).toBeCloseTo(GEO_RADIUS, 0);
			expect((2 * Math.PI) / orbit.rate).toBeCloseTo(periodOf(orbit.radius), 3);
		}
	});
	it('begin with one satellite of each kind above the foot of the line', () => {
		const up = geoToUnit(FOOT.lat, FOOT.lon);
		for (const kind of ['low', 'medium']) expect(at(kind, 0).normalize().angleTo(up)).toBeLessThan(1e-6);
	});
	it('keep the geostationary satellite above its place, and no other', () => {
		const place = geoToUnit(STANDS_OVER.lat, STANDS_OVER.lon);
		for (const t of [0, 5_000, 21_600, 80_000])
			expect(at('ring', t).normalize().angleTo(place)).toBeLessThan(1e-6);
		expect(at('medium', 10_000).normalize().angleTo(geoToUnit(FOOT.lat, FOOT.lon))).toBeGreaterThan(0.3);
	});
	it('run a quarter of an hour in a second, from rest to rest', () => {
		expect(orbitsTime(0)).toBe(0);
		for (const t of [THREE.whole, THREE.marked, THREE.still, THREE.slow - 1])
			expect(orbitsTime(t + 1) - orbitsTime(t)).toBeCloseTo(ORBITS_LAPSE, 6);
		// While both sentences stand there, the satellite goes a third of the way round with the Earth.
		expect((orbitsTime(THREE.end) - orbitsTime(THREE.still)) * EARTH_SPIN).toBeGreaterThan(0.5);
		expect(orbitsTime(THREE.end + 3)).toBe(orbitsTime(THREE.end));
		let last = 0;
		for (const t of times(THREE.end)) {
			expect(orbitsTime(t)).toBeGreaterThanOrEqual(last);
			last = orbitsTime(t);
		}
	});
	it('are seen from a camera that keeps still among the stars, then above the Earth', () => {
		const rate = (t: number) =>
			(orbitsTurn(t + 0.01) - orbitsTurn(t - 0.01)) / (orbitsTime(t + 0.01) - orbitsTime(t - 0.01));
		// Axes of the Earth: to keep still among the stars the camera goes round against its rotation.
		expect(rate(THREE.change - 1) / EARTH_SPIN).toBeCloseTo(-1, 5);
		expect(rate(THREE.still + 1)).toBeCloseTo(0, 9);
		const frame = frames[0]!;
		const a = eye(orbitsView(frame, THREE.still + 1));
		expect(a.distanceTo(eye(orbitsView(frame, THREE.end)))).toBeLessThan(1);
		expect(eye(wholeView(frame)).length()).toBeGreaterThan(GEO_RADIUS);
	});
	it('change nothing but the camera between the two', () => {
		const { fixed: a, ...before } = orbitsAt(THREE.change);
		const { fixed: b, ...after } = orbitsAt(THREE.still);
		expect(after).toEqual(before);
		expect([a, b]).toEqual([0.5, 0.5]);
		expect(orbitsAt(THREE.end).fixed).toBe(1);
	});
});

describe('"Three orbits" on their own', () => {
	const lab = viewOfId('three-orbits')!.view;
	const arrive = (d: Director) => {
		while (d.flying) d.advance(1 / 30);
	};
	const visit = (pace: number, reduced = false) => {
		const d = new Director(1440, 900);
		d.setReduced(reduced);
		d.open('three-orbits');
		arrive(d);
		d.choose('orbit-pace', pace);
		arrive(d);
		return d;
	};
	/** Seconds of the clock of the satellites that pass while the page draws for some seconds. */
	const passes = (d: Director, seconds: number) => {
		const before = d.layers.space.clock;
		for (let i = 0; i < seconds * 30; i++) d.advance(1 / 30);
		return d.layers.space.clock - before;
	};

	it.each([60, ORBITS_LAPSE])(
		'run %i times faster with nothing to wait for, and the camera stays',
		(pace) => {
			const d = visit(pace);
			const before = clonePose(d.pose);
			expect(d.running).toBe(true);
			expect(d.demonstrating).toBe(false);
			expect(passes(d, 3)).toBeCloseTo(3 * pace, 3);
			expect(d.demonstrating).toBe(false);
			expect(d.pose).toEqual(before);
		}
	);
	it('come to rest by themselves when nobody touches them, and run again when a speed is chosen', () => {
		const d = visit(ORBITS_LAPSE);
		const { runs } = lab;
		passes(d, runs!({ 'orbit-pace': ORBITS_LAPSE }) + 1);
		expect(d.running).toBe(false);
		expect(passes(d, 2)).toBe(0);
		d.choose('orbit-pace', 60);
		arrive(d);
		expect(d.running).toBe(true);
	});
	it('stand still when they are told to, and where motion is reduced', () => {
		for (const d of [visit(0), visit(ORBITS_LAPSE, true)]) {
			expect(d.running).toBe(false);
			expect(d.demonstrating).toBe(false);
			expect(passes(d, 2)).toBe(0);
		}
	});
	it('say nothing that is only true while they run', () => {
		expect(lab.plays).toBeUndefined();
		expect(lab.measures).toBeUndefined();
	});
});

describe('names', () => {
	it('are shown while their step runs and follow a place', () => {
		for (const [marks, end] of [
			[HEIGHT_MARKS, JOURNEY.end],
			[ORBIT_MARKS, THREE.end]
		] as const)
			for (const m of marks) {
				expect(m.from, m.id).toBeLessThan(m.to!);
				expect(m.from).toBeGreaterThanOrEqual(0);
				expect(m.from).toBeLessThan(end);
			}
	});
	it('are in the picture when they appear on the line', () => {
		const frame = frames[0]!;
		for (const { id, at, from, to } of HEIGHT_MARKS) {
			if (typeof at === 'string' || !('up' in at)) continue;
			const p = seen(frame, heightsView(frame, (from + to!) / 2))(onLine(at.up!));
			expect(p.z, id).toBeGreaterThan(0);
			expect(p.x, id).toBeGreaterThan(0);
			expect(p.x, id).toBeLessThan(frame.width);
			expect(p.y, id).toBeGreaterThan(0);
			expect(p.y, id).toBeLessThan(frame.height);
		}
	});
});
