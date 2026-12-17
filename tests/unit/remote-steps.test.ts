import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { remoteAnchor, type RemoteAnchorId } from '#lib/engine/actors/remote-anchors.ts';
import { handover } from '#lib/engine/actors/remote-lines.ts';
import { narrative } from '#lib/i18n/locales/en/narrative.ts';
import { ui } from '#lib/i18n/locales/en/ui.ts';
import { CALM } from '#lib/ocean/state.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import aircraft from '#lib/remote/layout/aircraft.json';
import ice from '#lib/remote/layout/ice.json';
import mountain from '#lib/remote/layout/mountain.json';
import { SCENE, servedBy } from '#lib/remote/orbits.ts';
import { attitudeOf, positionOf, toFrame, type VehicleId } from '#lib/remote/places.ts';
import { RACE, raceClock, raceDuration, raceSeconds, SLOWED, STEADY_FROM } from '#lib/remote/propagation.ts';
import { presentRemote, type Remote, REMOTE_STILL } from '#lib/remote/state.ts';
import {
	blendSurroundings,
	CALM_AIR,
	cloneSurroundings,
	naturalAt,
	type Surroundings
} from '#lib/remote/surroundings.ts';
import { COAST_AT, contactAt, REACH, towerFrame } from '#lib/remote/towers.ts';
import { OCEAN } from '#lib/tour/ocean.ts';
import { makeFrame, type Frame } from '#lib/tour/frame.ts';
import { ABOUT_REMOTE, REMOTE, type RemoteStep } from '#lib/tour/remote.ts';
import { REMOTE_TOPIC } from '#lib/tour/remote-explore.ts';
import { BEATS, CHANGES, FLOWN, ORBIT } from '#lib/tour/remote-poses.ts';
import { cameraPosition, type Pose } from '#lib/world/pose.ts';

const FRAMES = [
	[1920, 1080],
	[1440, 900],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[844, 390]
].map(([w, h]) => makeFrame(w!, h!));
const FEW = [FRAMES[1]!, FRAMES[4]!];
const title = (f: Frame) => `${f.width}×${f.height}`;

const eye = (p: Pose) => cameraPosition(p, new Vector3());
/** Metres from the camera to what is nearest: the surface for views of the globe. */
const scaleOf = (p: Pose) => Math.min(p.dist, Math.max(0.5, eye(p).length() - EARTH_RADIUS));
/** The camera in the axes of the vehicle that it goes along with, or as it is. */
function carried({ pose, remote }: { pose: Pose; remote: Remote }, by: VehicleId | null): Vector3 {
	const p = eye(pose);
	if (!by) return p;
	const { origin, quat } = attitudeOf(by, by === 'second' ? remote.orbit : remote.flown);
	return p.sub(origin).applyQuaternion(quat.clone().invert());
}
const company = ({ pose, remote }: { pose: Pose; remote: Remote }): VehicleId | null =>
	(['first', 'second', 'overland', 'ship'] as const).find(
		(id) =>
			remote[id] > 0.002 &&
			pose.focus.distanceTo(positionOf(id, id === 'second' ? remote.orbit : remote.flown)) <
				Math.max(400, pose.dist * 0.5)
	) ?? null;
/** A picture beside one aircraft as it would be beside another one. */
function inAxesOf(to: VehicleId, at: number, pose: Pose, from: VehicleId, was: number): Pose {
	const [a, b] = [attitudeOf(from, was), attitudeOf(to, at)];
	const turn = b.quat.clone().multiply(a.quat.clone().invert());
	return {
		...pose,
		focus: pose.focus.clone().sub(a.origin).applyQuaternion(turn).add(b.origin),
		quat: turn.multiply(pose.quat)
	};
}
const angle = (a: Quaternion, b: Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));

function samePicture(a: Pose, b: Pose, tolerance = 1e-3) {
	expect(eye(a).distanceTo(eye(b)) / scaleOf(b)).toBeLessThan(tolerance);
	expect(angle(a.quat, b.quat)).toBeLessThan(tolerance);
	expect(Math.abs(a.shiftX - b.shiftX)).toBeLessThan(tolerance);
	expect(Math.abs(a.shiftY - b.shiftY)).toBeLessThan(tolerance);
	expect(Math.abs((a.lens ?? 1) - (b.lens ?? 1))).toBeLessThan(tolerance);
}

/** What of each clock and of each signal is seen; a clock may jump while nothing follows it. */
const SHOWS = {
	flown: ['first', 'overland', 'ship'],
	orbit: ['second', 'low', 'links', 'satellites', 'swarm'],
	race: ['racing'],
	flow: ['sharing'],
	sweep: ['radome', 'flat']
} as const;
const seen = (r: Remote, clock: keyof typeof SHOWS) => SHOWS[clock].some((k) => r[k] > 0.002);

/** @param slack how much a number may change @param clock seconds a clock may go */
function sameState(
	a: Remote,
	b: Remote,
	slack: number,
	clock: Record<keyof typeof SHOWS, number>,
	where: string
) {
	for (const key of Object.keys(REMOTE_STILL) as (keyof Remote)[]) {
		if (key === 'signals' || key === 'lapse') continue;
		if (key === 'passengers') {
			if (a.sharing > 0.002 && b.sharing > 0.002)
				expect(Math.abs(b[key] / a[key] - 1), where).toBeLessThan(0.3);
		} else if (key in SHOWS) {
			const id = key as keyof typeof SHOWS;
			if (seen(a, id) && seen(b, id))
				expect(Math.abs(a[id] - b[id]), `${where} ${id}`).toBeLessThanOrEqual(clock[id]);
		} else
			expect(Math.abs((a[key] as number) - (b[key] as number)), `${where} ${key}`).toBeLessThanOrEqual(slack);
	}
	a.signals.forEach((s, i) => {
		const n = b.signals[i]!;
		// The way behind a signal is drawn by itself, however bright the signal is.
		if (s.on !== n.on) {
			expect(s.glow * n.glow, `${where} signal ${i}`).toBeLessThan(0.02);
			expect(s.trail * n.trail, `${where} way ${i}`).toBeLessThan(0.02);
		} else {
			expect(Math.abs(s.glow - n.glow), `${where} glow ${i}`).toBeLessThanOrEqual(slack * 1.5);
			expect(Math.abs(s.trail - n.trail), `${where} trail ${i}`).toBeLessThanOrEqual(slack * 1.5);
		}
	});
}
const sameAir = (a: Surroundings, b: Surroundings, where: string) =>
	(
		[
			'natural',
			'lat',
			'lon',
			'level',
			'sunBearing',
			'sunHeight',
			'haze',
			'clouds',
			'cirrus',
			'land',
			'snow',
			'wake'
		] as const
	).forEach((k) => expect(a[k], `${where} ${k}`).toBeCloseTo(b[k], 3));

const last = (step: RemoteStep, frame: Frame) => step.compose(step.duration, frame);

describe('the last picture of the part before', () => {
	it.each(FRAMES)('is the first one of this part on $width × $height', (frame) => {
		const above = OCEAN.at(-1)!;
		const before = above.compose(above.duration, frame);
		const after = REMOTE[0]!.compose(0, frame);
		samePicture(before.pose, after.pose);
		expect(after.pose.focus.distanceTo(before.pose.focus)).toBeLessThan(1);
		expect(after.pose.dist / before.pose.dist).toBeCloseTo(1, 6);
		expect(after.world).toEqual(before.world);
		expect(after.ocean).toEqual(before.ocean);
		expect(after.air).toEqual(CALM_AIR);
		sameState(REMOTE_STILL, after.remote, 1e-9, { flown: 0, orbit: 0, race: 0, flow: 0, sweep: 0 }, 'seam');
	});
});

describe('from step to step', () => {
	const pairs = REMOTE.slice(1).map(
		(step, i) => [`${REMOTE[i]!.id} → ${step.id}`, REMOTE[i]!, step] as const
	);
	it.each(pairs)('%s changes nothing', (where, before, after) => {
		for (const frame of FRAMES) {
			const [a, b] = [last(before, frame), after.compose(0, frame)];
			samePicture(a.pose, b.pose);
			sameState(
				a.remote,
				b.remote,
				1e-3,
				{ flown: 0.01, orbit: 0.01, race: 0.01, flow: 0.01, sweep: 0.01 },
				where
			);
			a.remote.signals.forEach((s, i) => {
				if (s.glow > 0.002) expect(b.remote.signals[i]!.at, where).toBeCloseTo(s.at, 4);
			});
			if (naturalAt(eye(b.pose).length() - EARTH_RADIUS, a.air.natureTo) > 0.01) sameAir(a.air, b.air, where);
			expect((a.ocean ?? CALM).globe.atlas).toBeCloseTo((b.ocean ?? CALM).globe.atlas, 3);
			expect(b.world).toEqual(a.world);
		}
	});
});

describe('every step', () => {
	const DT = 1 / 30;
	it.each(REMOTE.map((s) => [s.id, s] as const))('%s moves without a jump', (id, step) => {
		for (const frame of FEW) {
			let before = step.compose(0, frame);
			let speed = 0;
			let beside: VehicleId | null = null;
			for (let t = DT; t <= step.duration + 1e-9; t += DT) {
				const now = step.compose(t, frame);
				const where = `${id} ${title(frame)} at ${t.toFixed(2)} s`;
				const by = company(now);
				// Where only skin or only sky is behind it one aircraft becomes the other: nothing moves in its axes.
				const change = CHANGES[id as keyof typeof CHANGES] ?? Infinity;
				const cut = t >= change && t - DT < change;
				if (cut) {
					const [was, is] =
						id === 'towers' ? (['first', 'overland'] as const) : (['overland', 'first'] as const);
					expect([company(before), by]).toEqual([was, is]);
					const { first, overland, flown } = now.remote;
					expect([before.remote[was], before.remote[is], now.remote[was], now.remote[is]]).toEqual([
						1, 0, 0, 1
					]);
					before = {
						...before,
						remote: { ...before.remote, first, overland, flown, towers: now.remote.towers },
						pose: inAxesOf(is, now.remote.flown, before.pose, was, before.remote.flown),
						air: now.air
					};
				}
				const [a, b] = [carried(before, by), carried(now, by)];
				const size = Math.min(scaleOf(before.pose), scaleOf(now.pose));
				// In lengths of what is looked at, for each second.
				const pace = a.distanceTo(b) / size / DT;
				expect(pace, `${where}: speed`).toBeLessThan(17);
				if (by === beside || cut)
					expect(Math.abs(pace - speed), `${where}: change of speed`).toBeLessThan(1.9);
				// The fastest is the moment at which a flight crosses the globe, seen from space.
				expect(angle(before.pose.quat, now.pose.quat) / DT, `${where}: turning`).toBeLessThan(2.6);
				expect(Math.abs(now.pose.shiftX - before.pose.shiftX) / DT, where).toBeLessThan(1);
				expect(Math.abs(now.pose.shiftY - before.pose.shiftY) / DT, where).toBeLessThan(1);
				const vast = { flown: 15, orbit: 0.5, race: DT + 1e-6, flow: DT + 1e-6, sweep: DT + 1e-6 };
				sameState(before.remote, now.remote, 0.12, vast, where);
				const height = eye(now.pose).length() - EARTH_RADIUS;
				if (naturalAt(height, now.air.natureTo) * Math.min(now.air.natural, before.air.natural) > 0.01)
					sameAir2(before.air, now.air, where);
				before = now;
				speed = pace;
				beside = by;
			}
			// It has come to rest.
			const rest = step.compose(step.duration - 0.1, frame).pose;
			expect(eye(rest).distanceTo(eye(before.pose)) / scaleOf(rest), `${id}: rest`).toBeLessThan(0.02);
		}
	});

	/** Places and kinds of surroundings change only where they cannot be seen; the rest goes over evenly. */
	function sameAir2(a: Surroundings, b: Surroundings, where: string) {
		for (const k of [
			'lat',
			'lon',
			'level',
			'waves',
			'wavesLength',
			'wavesToward',
			'sunBearing',
			'sunHeight',
			'land',
			'snow'
		] as const)
			expect(b[k], `${where} ${k}`).toBe(a[k]);
		for (const k of ['natural', 'haze', 'clouds', 'cirrus', 'wake'] as const)
			expect(Math.abs(b[k] - a[k]), `${where} ${k}`).toBeLessThan(0.05);
	}

	it.each(REMOTE.map((s) => [s.id, s] as const))('%s leaves no line where nothing else is', (_, step) => {
		for (const frame of FEW)
			for (let t = 0; t <= step.duration; t += 0.05) {
				const { remote } = step.compose(t, frame);
				if (presentRemote(remote)) continue;
				for (const { glow, trail } of remote.signals)
					expect(Math.max(glow, trail), `${step.id} at ${t.toFixed(2)}`).toBeLessThan(0.004);
			}
	});

	it.each(REMOTE.map((s) => [s.id, s] as const))('%s is a function of its time alone', (_, step) => {
		const frame = FEW[0]!;
		const t = step.duration * 0.6;
		const once = JSON.stringify(step.compose(t, frame));
		step.compose(0, frame);
		step.compose(step.duration, FEW[1]!);
		expect(JSON.stringify(step.compose(t, frame))).toBe(once);
	});
});

// ── Nothing in the way ──────────────────────────────────────────────────────

/** Metres from the skin of the fuselage; below 0 inside. */
function outsideFuselage([x, y, z]: [number, number, number]): number {
	const rows = aircraft.fuselage.stations as unknown as number[][];
	if (x > rows[0]![0]! || x < rows.at(-1)![0]!) return Infinity;
	const i = Math.max(
		1,
		rows.findIndex((r) => r[0]! <= x)
	);
	const [a, b] = [rows[i - 1]!, rows[i]!];
	const k = (x - a[0]!) / (b[0]! - a[0]!);
	const [top, low, half, mid] = [1, 2, 3, 4].map((c) => a[c]! + (b[c]! - a[c]!) * k) as [
		number,
		number,
		number,
		number
	];
	const r = Math.hypot(z / Math.max(half, 0.01), (y - mid) / Math.max(y > mid ? top - mid : mid - low, 0.01));
	return (r - 1) * Math.max(half, 0.01);
}
/** Whether a point is in or within a metre of a wing. */
function atWing([x, y, z]: [number, number, number]): boolean {
	const rows = aircraft.wing.stations as unknown as number[][];
	const out = Math.abs(z);
	if (out > 32 || out < 2.9) return false;
	const i = Math.max(
		1,
		rows.findIndex((r) => r[0]! >= Math.min(out, 31.2))
	);
	const [, qx, qy, chord] = rows[i]!;
	return x < qx! + 0.25 * chord! + 1 && x > qx! - 0.75 * chord! - 1 && Math.abs(y - qy!) < 1.4;
}

const CARRIES: readonly (readonly [VehicleId, keyof Remote, 'flown' | 'orbit'])[] = [
	['first', 'first', 'flown'],
	['overland', 'overland', 'flown'],
	['second', 'second', 'orbit']
];

/** The highest ground around a place near the cabin, in metres above its origin. */
function groundAt(x: number, z: number): number {
	const { near, far } = mountain.ground;
	const height = ({ half, step, rows }: typeof near) =>
		Math.abs(x) < half && Math.abs(z) < half
			? rows[Math.floor((z + half) / step)]![Math.floor((x + half) / step)]!
			: undefined;
	// A square of the wide table is a kilometre across and has peaks in it. On the slope south-west of
	// the cabin, where the camera comes down and leaves, the land was measured in the model: it rises
	// less than one metre in six, and near the cabin one in ten.
	const apart = Math.hypot(x, z);
	const slope = x < 0 && z > 0 && apart < 1500 ? (apart < 600 ? 0.1 : 0.17) * apart : undefined;
	return height(near) ?? slope ?? height(far) ?? -Infinity;
}

describe('the camera', () => {
	it.each(REMOTE.map((s) => [s.id, s] as const))('never goes through anything in %s', (id, step) => {
		for (const frame of [FRAMES[0]!, ...FEW, FRAMES[3]!, FRAMES[5]!]) {
			for (let t = 0; t <= step.duration; t += 1 / 15) {
				const { pose, remote } = step.compose(t, frame);
				const p = eye(pose);
				const where = `${id} ${title(frame)} at ${t.toFixed(2)} s`;
				expect(p.length() - EARTH_RADIUS, where).toBeGreaterThan(2);
				for (const [vehicle, there, clock] of CARRIES) {
					if ((remote[there] as number) < 0.01) continue;
					const { origin, quat } = attitudeOf(vehicle, remote[clock]);
					const q = p.clone().sub(origin);
					if (q.length() > 80) continue;
					q.applyQuaternion(quat.clone().invert());
					const at: [number, number, number] = [q.x, q.y, q.z];
					expect(atWing(at), `${where}: wing of ${vehicle} ${at}`).toBe(false);
					const away = outsideFuselage(at);
					if (away > 0.08) continue;
					expect(vehicle, where).toBe('first');
					// Through the skin only where a window is, or where the side has come off.
					const open = remote.shell > 0.6 && q.x < -6.4 && q.x > -18.3;
					const window = Math.abs(q.x + 10.21) < 0.1 && Math.abs(q.y - 0.77) < 0.2;
					if (away > -0.3) expect(open || window, `${where}: skin ${at}`).toBe(true);
					expect(q.y, `${where}: floor`).toBeGreaterThan(0.3);
				}
				if (remote.towers > 0.01) {
					const q = p.clone().sub(towerFrame(0).origin).applyQuaternion(towerFrame(0).quat.clone().invert());
					expect(q.y < 40 && Math.hypot(q.x, q.z) < 8, `${where}: tower`).toBe(false);
					if (q.length() < 2e4) expect(q.y, `${where}: land`).toBeGreaterThan(8);
				}
				if (remote.home > 0.01) {
					const q = toFrame('home', p);
					if (q.length() < 2e4) {
						// Around the house the ground is level, and lower than the highest point of its square.
						const [ground, above] = q.length() < 14 ? [0, 1.5] : [groundAt(q.x, q.z), 3];
						expect(q.y - ground, `${where}: ground ${q.toArray()}`).toBeGreaterThan(above);
						const inside = q.x > -5.4 && q.x < 4.3 && Math.abs(q.z) < 3.2 && q.y < 6.8 - Math.abs(q.z);
						if (inside) expect(remote.house, `${where}: wall`).toBeGreaterThan(0.95);
					}
				}
				if (remote.station > 0.01) {
					const q = toFrame('station', p);
					const far = Math.hypot(q.x, q.z);
					const { lowest } = ice.camera;
					const floor = lowest.find((l) => far < l.within)?.y;
					if (floor !== undefined)
						expect(q.y, where).toBeGreaterThan(q.x > -65 && q.x < -5 ? Math.max(3, floor) : floor);
					expect(Math.abs(q.x) < 6 && Math.abs(q.z) < 59 && q.y < 12.5, `${where}: station`).toBe(false);
				}
				if (remote.gateway > 0.01) {
					const q = toFrame('gateway', p);
					if (q.length() < 2e4) {
						expect(q.y, where).toBeGreaterThan(1.4);
						expect(Math.abs(q.x - 16) < 10 && Math.abs(q.z + 14) < 7 && q.y < 5, `${where}: building`).toBe(
							false
						);
						expect(q.distanceTo(new Vector3(0, 5.5, 0)), `${where}: dish`).toBeGreaterThan(6.5);
					}
				}
				if (remote.ship > 0.01) {
					const { origin, quat } = attitudeOf('ship', remote.flown);
					const q = p.clone().sub(origin).applyQuaternion(quat.clone().invert());
					expect(
						Math.abs(q.x) < 168 && Math.abs(q.z) < 22.5 && q.y < 34,
						`${where}: hull ${q.toArray()}`
					).toBe(false);
					expect(
						q.x > -90 && q.x < -68 && Math.abs(q.z) < 22 && q.y < 44.2,
						`${where}: house ${q.toArray()}`
					).toBe(false);
				}
			}
		}
	});

	it('stays clear of the snow and of the people at the station', () => {
		const people = Object.entries(ice.places)
			.filter(([name]) => name.startsWith('person'))
			.map(([, at]) => (at as readonly number[][])[0]!);
		expect(people).toHaveLength(3);
		for (const frame of FRAMES)
			for (const [id, from, to] of [
				['ice', BEATS.ice.plain, BEATS.ice.end],
				['together', 0, 4]
			] as const)
				for (let t = from; t <= to; t += 0.1) {
					const step = REMOTE.find((s) => s.id === id)!;
					const at = toFrame('station', eye(step.compose(t, frame).pose));
					const where = `${id} at ${t.toFixed(1)} on ${title(frame)}`;
					expect(at.y, where).toBeGreaterThan(8);
					for (const [x, y, z] of people)
						expect(at.distanceTo(new Vector3(x, y! + 1.2, z)), where).toBeGreaterThan(15);
				}
	});
});

// ── Sentences, names and numbers ────────────────────────────────────────────

const VALUES: Record<string, string> = { height: '36,000 kilometers', rate: '200 Mbps', count: '200' };
const sentence = (id: string) =>
	(narrative.cues as unknown as Record<string, string>)[id]!.replace(
		/\{(\w+)\}/g,
		(_, k: string) => VALUES[k]!
	);

describe('what is read', () => {
	it('uses one sentence per location after leaving the aircraft', () => {
		for (const id of ['adrift', 'mountains', 'ice', 'together'] as const) {
			expect(REMOTE.find((step) => step.id === id)!.cues).toHaveLength(1);
			expect(REMOTE.find((step) => step.id === id)!.stops.length).toBeLessThanOrEqual(
				id === 'adrift' ? 2 : 1
			);
		}
	});

	it.each(REMOTE.map((s) => [s.id, s] as const))('%s leaves time for every sentence', (_, step) => {
		expect(step.cues.length).toBeGreaterThan(0);
		for (const { id, from, to = step.duration + step.hold } of step.cues) {
			expect(id.split('.')[0]).toBe(step.id);
			expect(from).toBeLessThan(step.duration);
			expect(to - from, id).toBeGreaterThanOrEqual(sentence(id).length / 14 + 1);
		}
		// Sentences of a step are never more than its three lines at once.
		for (let t = 0; t < step.duration; t += 0.1)
			expect(step.cues.filter(({ from, to = Infinity }) => t >= from && t < to).length).toBeLessThan(4);
	});

	it.each(REMOTE.map((s) => [s.id, s] as const))('%s shows every sentence when nothing moves', (_, step) => {
		expect(step.stops.at(-1)).toBe(step.duration);
		expect([...step.stops].sort((a, b) => a - b)).toEqual(step.stops);
		for (const { id, from, to = Infinity } of step.cues)
			expect(
				step.stops.some((t) => t >= from && t < to),
				id
			).toBe(true);
	});

	it('stands still before and after another satellite takes over, with the sentence about it', () => {
		const { stops, cues } = REMOTE.at(-1)!;
		const said = cues.find((c) => c.id === 'lookup.satellite')!;
		const by = stops
			.filter((t) => t >= said.from && t < said.to!)
			.map((t) => servedBy('second', ORBIT.lookup(t))[0]);
		expect(new Set(by).size).toBe(2);
		// The Earth alone belongs to no sentence.
		for (const t of stops) expect(cues.some(({ from, to = Infinity }) => t >= from && t < to)).toBe(true);
	});

	it('stands still with the end of the race', () => {
		const { stops, measures, duration } = REMOTE.find((s) => s.id === 'distance')!;
		const last = (times: readonly number[]) => times.map((t) => measures!(t).figures).findLast((f) => f)!;
		const shown = last(stops);
		expect(shown).toEqual(last(Array.from({ length: 10 * duration }, (_, i) => i / 10)));
		expect(shown.find((f) => f.label.endsWith('high'))!.value).toBe(1);
	});

	it.each(REMOTE.filter((s) => s.marks.length).map((s) => [s.id, s] as const))(
		'%s names things that are there and in the picture',
		(_, step) => {
			const out = new Vector3();
			for (const frame of FEW)
				for (const { id, at, from, to } of step.marks) {
					expect(to).toBeGreaterThan(from + 1);
					for (const t of [
						from + 0.6,
						(from + Math.min(to, step.duration)) / 2,
						Math.min(to, step.duration) - 0.3
					]) {
						const { pose, remote } = step.compose(t, frame);
						// Between two satellites it belongs to neither.
						if (at === 'remote:satellite:second' && handover('second', remote) < 0.5) continue;
						const where = `${step.id} ${id} at ${t.toFixed(1)} on ${title(frame)}`;
						expect(
							remoteAnchor((at as string).replace('remote:', '') as RemoteAnchorId, remote, out),
							where
						).toBe(true);
						const v = out.clone().sub(eye(pose)).applyQuaternion(pose.quat.clone().invert());
						const half = Math.tan((14 * Math.PI) / 180) / (pose.lens ?? 1);
						const x = 0.5 + pose.shiftX + v.x / -v.z / (2 * half * frame.aspect);
						const y = 0.5 - pose.shiftY - v.y / -v.z / (2 * half);
						expect(v.z, where).toBeLessThan(0);
						expect(x, `${where}: across`).toBeGreaterThan(0.02);
						expect(x, `${where}: across`).toBeLessThan(0.98);
						expect(y, `${where}: down`).toBeGreaterThan(0.04);
						expect(y, `${where}: down`).toBeLessThan(0.96);
					}
				}
		}
	);
});

describe('numbers beside the picture', () => {
	const of = (id: string) => REMOTE.find((s) => s.id === id)!;
	const value = (step: RemoteStep, t: number, label: string) =>
		step.measures!(t).figures?.find((f) => (f.label as string) === label)?.value;

	it('runs both signals of the race on one clock, thirty times slower than light after a gentle beginning', () => {
		const step = of('distance');
		const { race: start, dive } = BEATS.distance;
		for (const t of [0.5, 2, 4, 7, 14, 18]) {
			const { race, racing } = step.compose(start + t, FEW[0]!).remote;
			expect(racing).toBe(1);
			expect(race).toBeCloseTo(raceClock(t), 9);
			// What is read is the time of the signals themselves.
			const passed = value(step, start + t, 'figure.race')!;
			expect(passed).toBeCloseTo((race / SLOWED) * 1000, -0.4);
			expect(value(step, start + t, 'figure.race.low')).toBe(Math.floor(race / SLOWED / RACE.low.seconds));
			expect(value(step, start + t, 'figure.race.high')).toBe(0);
		}
		// The first answer is back while the picture is still near enough to see it run.
		expect(value(step, BEATS.distance.out[0], 'figure.race.low')).toBeGreaterThanOrEqual(1);
		const over = start + raceSeconds() + 0.1;
		expect(value(step, over, 'figure.race')).toBe(Math.round(RACE.high.seconds * 1000));
		expect(value(step, over, 'figure.race.high')).toBe(1);
		expect(value(step, over, 'figure.race.low')).toBe(Math.floor(RACE.high.seconds / RACE.low.seconds));
		// The far view stays until the signal has landed, and the wait is seen while it is spoken of.
		expect(dive[0]).toBeGreaterThan(over);
		expect(step.cues.find((c) => c.id === 'distance.latency')!.from).toBeLessThan(start + raceSeconds());
	});

	it('says thirty times slower only while that is true', () => {
		const step = of('distance');
		const { race: start } = BEATS.distance;
		for (let t = 0; t < raceSeconds(); t += 0.05) {
			const says = step.measures!(start + t).figures!.some((f) => (f.note as string) === 'figure.race.slow');
			const pace = (raceClock(t + 0.01) - raceClock(t)) / 0.01;
			if (says) expect(pace).toBeCloseTo(1, 6);
			else expect(t).toBeLessThan(STEADY_FROM);
		}
		expect(raceClock(raceSeconds())).toBeCloseTo(raceDuration(), 9);
	});

	it('lets the passenger wait for as long as the signal is away', () => {
		const step = of('distance');
		const { race: start, dive, end } = BEATS.distance;
		const message = (t: number) => step.compose(t, FEW[0]!).remote.message;
		for (let t = start + 1.5; t <= dive[1]; t += 0.1) expect(message(t), `${t}`).toBeCloseTo(2, 6);
		expect(message(end)).toBeCloseTo(3, 6);
		expect(of('onboard').compose(0, FEW[0]!).remote.message).toBe(0);
		expect(of('gateway').compose(BEATS.gateway.delivered, FEW[0]!).remote.message).toBeCloseTo(2, 6);
		expect(of('gateway').compose(BEATS.gateway.end, FEW[0]!).remote.message).toBeCloseTo(3, 6);
	});

	it('hands the aircraft over from one satellite to the next in the last step', () => {
		const at = (t: number) => servedBy('second', ORBIT.lookup(t))[0];
		const { scene, follow } = BEATS.lookup;
		expect(ORBIT.lookup(0)).toBeCloseTo(SCENE.from, 6);
		expect(at(scene[1])).not.toBe(at(follow[0]));
		const step = of('lookup');
		const both = step.cues.slice(0, 2);
		let change = 0;
		for (let t = scene[1]; t < follow[0]; t += 0.05) if (at(t) !== at(t + 0.05)) change = t;
		for (const { from, to } of both) expect(change > from && change < to!).toBe(true);
		// The remark says how many times faster: so many seconds pass in one of the visitor.
		expect(ui['figure.lapse.note']).toContain(`${SCENE.lapse} times faster`);
		expect(value(step, 9, 'figure.race')! - value(step, 8, 'figure.race')!).toBe(SCENE.lapse);
		expect(value(step, 14, 'figure.race')! - value(step, 13, 'figure.race')!).toBe(SCENE.lapse);
	});

	it('flies the aircraft over land from one tower to the next until none is in reach', () => {
		const step = of('towers');
		const { end, fast } = BEATS.towers;
		const ocean = step.cues.find((c) => c.id === 'towers.ocean')!;
		const served = new Set<number>();
		let lost = 0;
		for (let t = CHANGES.towers; t <= end; t += 0.02) {
			const flown = FLOWN.towers(t);
			const { tower, distance } = contactAt(flown);
			const { signals } = step.compose(t, FEW[0]!).remote;
			const shown = signals.some(({ on, glow, trail }) => on === 'tower' && Math.max(glow, trail) > 0.01);
			if (tower < 0) {
				lost ||= t;
				expect(shown, `link at ${t.toFixed(2)}`).toBe(false);
				expect(flown).toBeGreaterThan(COAST_AT);
				continue;
			}
			expect(distance).toBeLessThanOrEqual(REACH * 1.001);
			served.add(tower);
			// Until the fast flight begins everything is seen over land, and near the first tower.
			if (t < fast[0]) expect([tower, flown < COAST_AT]).toEqual([0, true]);
		}
		expect([...served]).toEqual([0, 1, 2]);
		// The line is gone for two seconds before the sentence says why.
		expect(ocean.from - lost).toBeGreaterThanOrEqual(1.95);
		expect(end - ocean.from).toBeGreaterThan(1.5);
	});

	it('changes the aircraft only while its skin fills the whole picture', () => {
		const step = of('towers');
		for (const frame of FRAMES) {
			const { pose, remote } = step.compose(CHANGES.towers, frame);
			const { origin, quat } = attitudeOf('overland', remote.flown);
			const back = quat.clone().invert();
			const from = eye(pose).sub(origin).applyQuaternion(back);
			const half = Math.tan((14 * Math.PI) / 180) / (pose.lens ?? 1);
			for (const [x, y] of [
				[0, 0],
				[0, 1],
				[1, 0],
				[1, 1],
				[0.5, 0],
				[0.5, 1],
				[0, 0.5],
				[1, 0.5]
			] as const) {
				const ray = new Vector3(
					(x - 0.5 - pose.shiftX) * 2 * half * frame.aspect,
					(0.5 - pose.shiftY - y) * 2 * half,
					-1
				)
					.applyQuaternion(pose.quat)
					.applyQuaternion(back);
				const hits = Array.from({ length: 400 }, (_, i) =>
					from.clone().addScaledVector(ray, 0.05 * (i + 1))
				).some((p) => outsideFuselage([p.x, p.y, p.z]) < 0);
				expect(hits, `${title(frame)} at ${x}, ${y}`).toBe(true);
			}
		}
	});

	it('changes it back while only the sky is behind it', () => {
		const step = of('relay');
		for (const frame of FRAMES)
			for (const t of [CHANGES.relay - 0.01, CHANGES.relay]) {
				const { pose } = step.compose(t, frame);
				const from = eye(pose);
				const half = Math.tan((14 * Math.PI) / 180) / (pose.lens ?? 1);
				// The lowest rays of the picture still lead up into the sky.
				for (const x of [0, 0.5, 1]) {
					const ray = new Vector3(
						(x - 0.5 - pose.shiftX) * 2 * half * frame.aspect,
						(-0.5 - pose.shiftY) * 2 * half,
						-1
					);
					ray.applyQuaternion(pose.quat).normalize();
					expect(ray.dot(from.clone().normalize()), `${title(frame)} at ${x}`).toBeGreaterThan(0.02);
				}
			}
	});

	it('keeps the names of a whole connection and of all places to the end', () => {
		const stays = (id: string, window: 'wide' | 'tall') =>
			of(id)
				.marks.filter((m) => m.to > of(id).duration + 100 && (m.on ?? window) === window)
				.map((m) => m.id);
		for (const window of ['wide', 'tall'] as const) {
			expect(stays('gateway', window)).toEqual(['your-aircraft', 'satellite', 'ground-station', 'server']);
			expect(stays('together', window)).toEqual(['station', 'home', 'aircraft', 'ship', 'satellite']);
		}
		// The aircraft has a place of its own there, far away from the ship.
		const { flown } = of('together').compose(BEATS.together.end, FEW[0]!).remote;
		expect(positionOf('first', flown).distanceTo(positionOf('ship', flown))).toBeGreaterThan(1.5e6);
	});
});

describe('going back', () => {
	it('never shows the ground of one place below the sky of another', () => {
		const [ice, home] = ['ice', 'mountains'].map((id) => {
			const step = REMOTE.find((s) => s.id === id)!;
			return step.compose(step.duration, FEW[0]!).air;
		}) as [Surroundings, Surroundings];
		expect(ice.lat).not.toBe(home.lat);
		const out = cloneSurroundings(ice);
		for (let k = 0; k <= 1; k += 0.02) {
			blendSurroundings(ice, home, k, out);
			const own = k < 0.5 ? ice : home;
			expect([out.lat, out.level, out.snow]).toEqual([own.lat, own.level, own.snow]);
		}
		expect(blendSurroundings(ice, home, 0.5, out).natural).toBe(0);
	});
});

it('every step knows its models and its section of the panel', () => {
	for (const { id } of REMOTE) expect(ABOUT_REMOTE[id].topic).toMatch(/^remote/);
	expect(REMOTE.map((s) => s.id)).toEqual(Object.keys(BEATS));
});

describe('free exploration', () => {
	const views = REMOTE_TOPIC.groups.flatMap((g) => g.views);
	const ids = views.map((v) => v.id);

	it('names every view once', () => expect(new Set(ids).size).toBe(ids.length));

	it.each(views.map((v) => [v.id, v] as const))('%s shows what it promises', (_, view) => {
		const first = Object.fromEntries((view.choices ?? []).map((c) => [c.id, c.initial]));
		const made = [
			first,
			...(view.choices ?? []).flatMap((c) => c.values.map((value) => ({ ...first, [c.id]: value })))
		];
		const out = new Vector3();
		for (const { initial, values } of view.choices ?? []) expect(values).toContain(initial);
		for (const frame of FRAMES)
			for (const choices of made) {
				const { pose, remote } = view.compose(frame, 3, choices);
				const where = `${view.id} on ${title(frame)}`;
				for (const n of [pose.dist, pose.shiftX, pose.shiftY, ...pose.quat.toArray(), ...eye(pose).toArray()])
					expect(Number.isFinite(n), where).toBe(true);
				expect(eye(pose).length() - EARTH_RADIUS, where).toBeGreaterThan(0);
				for (const { to, at } of view.doors ?? []) {
					expect(ids).toContain(to);
					expect(
						remoteAnchor((at as string).replace('remote:', '') as RemoteAnchorId, remote, out),
						`${where}: ${at}`
					).toBe(true);
					const v = out.clone().sub(eye(pose)).applyQuaternion(pose.quat.clone().invert());
					expect(v.z, where).toBeLessThan(0);
				}
				expect(view.measures?.(3, choices).figures?.every((f) => Number.isFinite(f.value)) ?? true).toBe(
					true
				);
			}
	});
});
