import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { remoteAnchor, type RemoteAnchorId } from '#lib/engine/actors/remote-anchors.ts';
import { narrative } from '#lib/i18n/locales/en/narrative.ts';
import { CALM } from '#lib/ocean/state.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import aircraft from '#lib/remote/layout/aircraft.json';
import ice from '#lib/remote/layout/ice.json';
import mountain from '#lib/remote/layout/mountain.json';
import { SCENE, servedBy } from '#lib/remote/orbits.ts';
import { attitudeOf, positionOf, toFrame, type VehicleId } from '#lib/remote/places.ts';
import { RACE, raceDuration } from '#lib/remote/propagation.ts';
import { DEMONSTRATION, shareOf, STATES } from '#lib/remote/sharing.ts';
import { type Remote, REMOTE_STILL } from '#lib/remote/state.ts';
import { CALM_AIR, naturalAt, type Surroundings } from '#lib/remote/surroundings.ts';
import { OCEAN } from '#lib/tour/ocean.ts';
import { makeFrame, type Frame } from '#lib/tour/frame.ts';
import { ABOUT_REMOTE, REMOTE, type RemoteStep } from '#lib/tour/remote.ts';
import { BEATS, FLOWN, ORBIT } from '#lib/tour/remote-poses.ts';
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
	flow: ['sharing']
} as const;
const CLOCKS = Object.keys(SHOWS) as (keyof typeof SHOWS)[];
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
		// The way behind a signal is as bright as the signal itself.
		if (s.on !== n.on) expect(s.glow * n.glow, `${where} signal ${i}`).toBeLessThan(0.02);
		else {
			expect(Math.abs(s.glow - n.glow), `${where} glow ${i}`).toBeLessThanOrEqual(slack * 1.5);
			expect(Math.abs(s.trail * s.glow - n.trail * n.glow), `${where} trail ${i}`).toBeLessThanOrEqual(slack * 1.5);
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
		sameState(REMOTE_STILL, after.remote, 1e-9, { flown: 0, orbit: 0, race: 0, flow: 0 }, 'seam');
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
			sameState(a.remote, b.remote, 1e-3, { flown: 0.01, orbit: 0.01, race: 0.01, flow: 0.01 }, where);
			a.remote.signals.forEach((s, i) => {
				if (s.glow > 0.002) expect(b.remote.signals[i]!.at, where).toBeCloseTo(s.at, 4);
			});
			if (naturalAt(eye(b.pose).length() - EARTH_RADIUS) > 0.01) sameAir(a.air, b.air, where);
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
				const [a, b] = [carried(before, by), carried(now, by)];
				const size = Math.min(scaleOf(before.pose), scaleOf(now.pose));
				// In lengths of what is looked at, for each second.
				const pace = a.distanceTo(b) / size / DT;
				expect(pace, `${where}: speed`).toBeLessThan(17);
				if (by === beside) expect(Math.abs(pace - speed), `${where}: change of speed`).toBeLessThan(1.9);
				expect(angle(before.pose.quat, now.pose.quat) / DT, `${where}: turning`).toBeLessThan(2);
				expect(Math.abs(now.pose.shiftX - before.pose.shiftX) / DT, where).toBeLessThan(1);
				expect(Math.abs(now.pose.shiftY - before.pose.shiftY) / DT, where).toBeLessThan(1);
				const vast = { flown: 14, orbit: 0.5, race: DT + 1e-6, flow: DT + 1e-6 };
				sameState(before.remote, now.remote, 0.12, vast, where);
				const height = eye(now.pose).length() - EARTH_RADIUS;
				if (naturalAt(height) * Math.min(now.air.natural, before.air.natural) > 0.01)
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

function groundAt(x: number, z: number): number {
	for (const grid of [mountain.ground.near, mountain.ground.far]) {
		const { half, step, rows } = grid as { half: number; step: number; rows: number[][] };
		if (Math.abs(x) >= half || Math.abs(z) >= half) continue;
		return rows[Math.floor((z + half) / step)]?.[Math.floor((x + half) / step)] ?? -Infinity;
	}
	return -Infinity;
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
});

// ── Sentences, names and numbers ────────────────────────────────────────────

const VALUES: Record<string, string> = { height: '36,000 kilometers', rate: '200 Mbps', count: '200' };
const sentence = (id: string) =>
	(narrative.cues as unknown as Record<string, string>)[id]!.replace(
		/\{(\w+)\}/g,
		(_, k: string) => VALUES[k]!
	);

describe('what is read', () => {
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
		expect(step.stills.at(-1)).toBe(step.duration);
		expect([...step.stills].sort((a, b) => a - b)).toEqual(step.stills);
		for (const { id, from, to = Infinity } of step.cues)
			expect(
				step.stills.some((t) => t >= from && t < to),
				id
			).toBe(true);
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

	it('runs the race on one clock, thirty times slower than light', () => {
		const step = of('distance');
		const start = BEATS.distance.race;
		for (const t of [start + 1, start + 7, start + 14]) {
			const { race, racing } = step.compose(t, FEW[0]!).remote;
			expect(racing).toBe(1);
			expect(race).toBeCloseTo(t - start, 9);
			expect(value(step, t, 'figure.race')).toBeCloseTo(((t - start) / 30) * 1000, -0.4);
		}
		expect(value(step, start + 0.1, 'figure.race.low')).toBeUndefined();
		expect(value(step, start + 1, 'figure.race.low')).toBeCloseTo(RACE.low.seconds * 1000, 6);
		expect(value(step, start + 15, 'figure.race.high')).toBeUndefined();
		expect(value(step, start + raceDuration() + 0.1, 'figure.race.high')).toBeCloseTo(
			RACE.high.seconds * 1000,
			6
		);
		// The wait of the whole race is seen while the sentence about waiting stands there.
		expect(step.cues.find((c) => c.id === 'distance.latency')!.from).toBeLessThan(start + raceDuration());
	});

	it('shares out the same connection among 1, 10, 50, 100 and 200 passengers', () => {
		const step = of('sharing');
		STATES.forEach((active, i) => {
			const t = BEATS.sharing.flow + DEMONSTRATION[i]!.from + (i ? 1.8 : 0.5);
			const { passengers, flow } = step.compose(t, FEW[0]!).remote;
			expect(passengers).toBe(active);
			expect(flow).toBeCloseTo(t - BEATS.sharing.flow, 9);
			expect(value(step, t, 'figure.share.active')).toBe(active);
			expect(value(step, t, 'figure.share.each')).toBe(shareOf(active));
			expect(value(step, t, 'figure.share.total')).toBe(200);
		});
		expect(step.duration).toBeGreaterThan(BEATS.sharing.flow + DEMONSTRATION.at(-1)!.from + 6);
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
		expect(value(step, 9, 'figure.lapse')).toBe(SCENE.lapse);
	});

	it('flies the aircraft over land from one tower to the next until none is in reach', () => {
		for (const id of ['towers', 'relay'] as const) expect(FLOWN[id](0)).toBeGreaterThan(0);
		expect(positionOf('overland', FLOWN.towers(BEATS.towers.end)).length()).toBeGreaterThan(EARTH_RADIUS);
	});
});

it('every step knows its models and its section of the panel', () => {
	for (const { id } of REMOTE) expect(ABOUT_REMOTE[id].topic).toMatch(/^remote/);
	expect(REMOTE.map((s) => s.id)).toEqual(Object.keys(BEATS));
});
