/**
 * "Why do we need thousands?": when things happen, and where the camera stands.
 *
 * Two steps of the tour. In `cover` one satellite passes over a place, its orbit fills, and orbit
 * after orbit joins until a belt around the Earth is closed. In `demand` the camera goes down to the
 * same place, a very large city, where more and more people share what the satellites can give.
 * Everything here is a pure function of the local time of a step and of the shape of the window.
 *
 * Satellites are those of the teaching model (`constellation.ts`), at `clock` seconds of its time.
 */
import { Vector3 } from 'three';
import { over } from '../ocean/globe-views';
import { EARTH_RADIUS } from '../physics/facts';
import { orderOf, type Seat } from '../remote/sharing';
import type { Frame } from '../tour/frame';
import { type Aim, frameShot } from '../travel/camera';
import type { Triple } from '../travel/path';
import {
	clamp,
	DEG,
	easeInOut,
	lerp,
	lookFrom,
	saturate,
	smoothstep,
	surfaceFrame,
	track
} from '../world/math';
import { blendPose, clonePose, type Pose } from '../world/pose';
import { DEMO, ONE, shareOf } from './capacity';
import { FOOTPRINT, PLACE, PLACE_AT, SATELLITES, STAGES, TEACHING } from './constellation';
import { positionAt } from './orbit';
import type { Coverage } from './state';
import { elevationAt } from './visibility';

// ── The order in which satellites join ──────────────────────────────────────

const counts = Object.fromEntries(STAGES.map((s) => [s.id, s.count])) as Record<
	(typeof STAGES)[number]['id'],
	number
>;
/** Where one group of satellites ends and the next begins, and how softly they appear within it. */
const GROUPS = [
	{ from: 0, to: counts.one, soft: 1 },
	{ from: counts.one, to: counts.plane, soft: 0.14 },
	{ from: counts.plane, to: counts.band, soft: 0.05 },
	{ from: counts.band, to: counts.double, soft: 0.08 }
] as const;
const groupOf = (index: number) => GROUPS.find((g) => index < g.to) ?? GROUPS.at(-1)!;

/**
 * How far a satellite has appeared, 0 to 1, when `count` of them are in place. They come one after
 * the other along their orbits, several at once, so that none of them flashes up. At the end of each
 * group all of it is there and nothing of the next one.
 */
export function joined(index: number, count: number): number {
	const { from, to, soft } = groupOf(index);
	if (count >= to) return 1;
	const done = (count - from) / (to - from);
	const turn = ((index - from) / (to - from)) * (1 - soft);
	return saturate((done - turn) / soft);
}

/** How far along the list the appearing has come: the line of an orbit is drawn up to here. */
export function front(count: number): number {
	const { from, to, soft } = GROUPS.find((g) => count <= g.to) ?? GROUPS.at(-1)!;
	return Math.min(to, from + (count - from) / (1 - soft));
}

/** How far the group that is appearing has come to its end: 0 until shortly before, 1 at the end. */
export function finished(count: number): number {
	const { from, to } = GROUPS.find((g) => count <= g.to) ?? GROUPS.at(-1)!;
	return from < counts.plane ? 0 : smoothstep(0.9, 1, (count - from) / (to - from));
}

// ── Who is connected to the place ───────────────────────────────────────────

export interface Link {
	/** Index of the satellite, −1 for none. */
	satellite: number;
	/** Strength of the line, 0 to 1. */
	strength: number;
}

const LIMIT_COS = Math.cos(FOOTPRINT);
/** Degrees by which one satellite is higher than the other until the line to it stands alone. */
const CHANGE = 3;
const _up = PLACE_AT.clone().normalize();

/** A line comes and goes within a degree and a half above the limit. */
const gate = (height: number): number => smoothstep(0, 1.6, height - TEACHING.limit);

/**
 * The lines from the place: to the highest satellite in view, as `serving` in `visibility.ts` has it,
 * and for the moment of a handover to the one that was the highest before, or will be. A line is never
 * there while its satellite stands lower than the limit.
 * @param at for each satellite its direction from the middle of the Earth and how far it has joined
 */
export function linksTo(at: ArrayLike<number>, count: number, out: [Link, Link]): [Link, Link] {
	const first = out[0];
	const second = out[1];
	first.satellite = second.satellite = -1;
	let one = 0;
	let two = 0;
	for (let i = 0; i < count; i++) {
		const near = at[4 * i]! * _up.x + at[4 * i + 1]! * _up.y + at[4 * i + 2]! * _up.z;
		if (near < LIMIT_COS) continue;
		// One that is only just appearing counts as lower than it is, so that it takes over smoothly.
		const height = elevationAt(TEACHING.altitude, Math.acos(Math.min(1, near))) - 60 * (1 - at[4 * i + 3]!);
		if (height < TEACHING.limit) continue;
		if (first.satellite < 0 || height > one) {
			second.satellite = first.satellite;
			two = one;
			first.satellite = i;
			one = height;
		} else if (second.satellite < 0 || height > two) {
			second.satellite = i;
			two = height;
		}
	}
	const over = second.satellite < 0 ? 1 : 0.5 + 0.5 * smoothstep(0, CHANGE, one - two);
	first.strength = first.satellite < 0 ? 0 : over * gate(one);
	second.strength = second.satellite < 0 ? 0 : (1 - over) * gate(two);
	return out;
}

// ── Times ───────────────────────────────────────────────────────────────────

/** How much faster than life each step runs; `demand` slows down from the first to the second number. */
export const LAPSE = { cover: 50, demand: 2 } as const;

/** Seconds of the step `cover` at which each part begins; `end` is its length. */
export const COVER = { pass: 0, fill: 9.4, out: 12.9, gaps: 17.2, grow: 19, closed: 29, end: 31.5 } as const;
/** Seconds of the step `demand`. */
export const DEMAND = {
	down: 0,
	few: 4.6,
	many: 8.5,
	crowded: 14.5,
	more: 18,
	better: 24.5,
	end: 29
} as const;

/** The first satellite comes into the picture. */
const START = -320;
export const coverClock = (time: number): number => START + LAPSE.cover * time;
/** Time slows down while the camera comes down, and goes on slowly. */
const SLOWING = 4.5;
export function demandClock(time: number): number {
	const t = Math.max(0, time);
	const x = Math.min(1, t / SLOWING);
	// The integral of a smooth step from the one speed to the other.
	const lost = (x ** 3 - x ** 4 / 2) * SLOWING + Math.max(0, t - SLOWING);
	return coverClock(COVER.end) + LAPSE.cover * t - (LAPSE.cover - LAPSE.demand) * lost;
}

// ── The city ────────────────────────────────────────────────────────────────

/**
 * Satellites that serve the city in `demand`: first the highest one, then another that is in view as well
 * and two of the second group. All of them stay above the limit from `DEMAND.few` to the end of the step.
 */
export const CREW: readonly number[] = [418, 7, 623, 1034];

/** How many active users there are, if a share of all those on the ground is at work. */
export const usersAt = (active: number): number => active * DEMO.mostUsers;
/** The line of one mark, as a share of the whole beam of one satellite. */
export const widthOf = (users: number, satellites: number): number =>
	(shareOf(users, satellites) * DEMO.usersPerMark) / ONE;

/**
 * Marks for people around the place, `DEMO.usersPerMark` of them each: directions from the middle of the
 * Earth, in the order in which they become active. Invented, densest in the middle; no data of the city.
 */
export const PEOPLE: readonly Vector3[] = (() => {
	const many = DEMO.mostUsers / DEMO.usersPerMark;
	const [sigma, most, apart] = [48_000, 112_000, 5_000];
	// A fixed sequence of numbers that look random, so that the picture is always the same.
	let seed = 20_261_216;
	const next = () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
		return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
	};
	const seats: Seat[] = [{ x: 0, z: 0 }];
	let gap = apart * 1.6;
	while (seats.length < many) {
		const r = sigma * Math.sqrt(-2 * Math.log(1 - next() * 0.97));
		const a = next() * 2 * Math.PI;
		const seat = { x: r * Math.cos(a), z: r * Math.sin(a) };
		if (r > most || seats.some((s) => Math.hypot(s.x - seat.x, s.z - seat.z) < gap)) {
			gap = Math.max(apart * 0.55, gap * 0.9995);
			continue;
		}
		seats.push(seat);
	}
	const { east, north, up } = surfaceFrame(PLACE.lat, PLACE.lon, EARTH_RADIUS);
	return orderOf(seats, 0).map((i) => {
		const { x, z } = seats[i]!;
		return up
			.clone()
			.addScaledVector(east, x / EARTH_RADIUS)
			.addScaledVector(north, z / EARTH_RADIUS)
			.normalize();
	});
})();

/** Compass bearing from which the camera of `demand` looks, and degrees above the ground. */
const ASIDE = { az: 270, el: 28 };
/**
 * Which of the crew serves each person when so many of it are at work: as many people each, side by side
 * in the order in which the satellites stand in the sky of the picture, so that no beam crosses another.
 */
const SERVED: readonly (readonly number[])[] = (() => {
	const { east, north } = surfaceFrame(PLACE.lat, PLACE.lon, EARTH_RADIUS);
	const a = ASIDE.az * DEG;
	const right = new Vector3().addScaledVector(east, -Math.cos(a)).addScaledVector(north, Math.sin(a));
	const people = PEOPLE.map((p, person) => ({ person, x: p.dot(right) })).sort((p, q) => p.x - q.x);
	const at = demandClock(DEMAND.better);
	const crew = CREW.map((index, c) => ({
		c,
		x: positionAt(SATELLITES[index]!, at, new Vector3()).normalize().dot(right)
	}));
	return CREW.map((_, last) => {
		const now = crew.slice(0, last + 1).sort((p, q) => p.x - q.x);
		const by: number[] = [];
		people.forEach(({ person }, i) => {
			by[person] = now[Math.floor((i / people.length) * now.length)]!.c;
		});
		return by;
	});
})();

/** How much of the line of a person goes to one of the crew, 0 to 1, with `added` besides the first. */
export function satelliteOf(person: number, added: number, crew: number): number {
	const low = clamp(Math.floor(added), 0, CREW.length - 1);
	const before = SERVED[low]![person]!;
	const after = SERVED[Math.min(low + 1, CREW.length - 1)]![person]!;
	if (before === after) return crew === before ? 1 : 0;
	// One after the other they change over: the old line goes, then the new one comes.
	const turn = ((person * 0.6180339887) % 1) * 0.6;
	const x = saturate((added - low - turn) / 0.4);
	return crew === before ? saturate(1 - 2 * x) : crew === after ? saturate(2 * x - 1) : 0;
}

// ── What is there when ──────────────────────────────────────────────────────

const grow = track([
	[COVER.fill, 1],
	[COVER.fill + 2.6, counts.plane]
]);
/** Orbit after orbit, slowly at first, so that each can be seen to come, then faster. */
const spread = track([
	[COVER.grow, counts.plane],
	[COVER.grow + 1.7, counts.plane * 2],
	[COVER.grow + 3, counts.plane * 3],
	[COVER.grow + 4.6, counts.plane * 5],
	[COVER.closed - 0.4, counts.band]
]);

export function coverAt(time: number): Coverage {
	return {
		presence: 1,
		count: time < COVER.grow ? grow(time) : spread(time),
		area: 1,
		planes: 1,
		place: 1 - 0.6 * smoothstep(COVER.grow, COVER.grow + 3, time),
		city: 0,
		active: 0,
		added: 0
	};
}

/** Active users: in equal times by equal ratios. */
const using = track([
	[DEMAND.few, Math.log(DEMO.users[0])],
	[DEMAND.many, Math.log(DEMO.users[0])],
	[DEMAND.many + 2.6, Math.log(DEMO.users[1])],
	[DEMAND.crowded, Math.log(DEMO.users[2])]
]);
export function demandAt(time: number): Coverage {
	return {
		presence: 1,
		count: lerp(counts.band, counts.double, smoothstep(DEMAND.more, DEMAND.more + 4, time)),
		area: 1,
		planes: smoothstep(DEMAND.more, DEMAND.more + 1, time),
		place: lerp(0.4, 1, smoothstep(0, 2, time)),
		city: smoothstep(DEMAND.few - 1.6, DEMAND.few + 0.6, time),
		active: Math.exp(using(time)) / DEMO.mostUsers,
		added: (CREW.length - 1) * smoothstep(DEMAND.more + 1, DEMAND.better, time)
	};
}

// ── Cameras ─────────────────────────────────────────────────────────────────

const GROUND = surfaceFrame(PLACE.lat, PLACE.lon, EARTH_RADIUS);
const KM = 1000;
const _at = new Vector3();
/** Kilometres east, up and south of the place, as cameras of the neighbourhood have them. */
function fromPlace(v: Vector3): Triple {
	_at.copy(v).sub(GROUND.origin).divideScalar(KM);
	return [_at.dot(GROUND.east), _at.dot(GROUND.up), -_at.dot(GROUND.north)];
}
const satelliteFrom = (index: number, clock: number): Triple =>
	fromPlace(positionAt(SATELLITES[index]!, clock, new Vector3()));

/** A camera beside the place that has some points inside the free part of the window; kept for each window. */
function beside(aim: Aim): (frame: Frame) => Pose {
	const made = new Map<string, Pose>();
	return (frame) => {
		const key = `${frame.width}x${frame.height}`;
		let pose = made.get(key);
		if (!pose) {
			const shot = frameShot(frame, aim);
			const [x, y, z] = shot.focus;
			pose = {
				focus: GROUND.origin
					.clone()
					.addScaledVector(GROUND.east, x * KM)
					.addScaledVector(GROUND.up, y * KM)
					.addScaledVector(GROUND.north, -z * KM),
				dist: shot.dist * KM,
				quat: lookFrom(GROUND, shot.az, shot.el),
				shiftX: shot.shiftX,
				shiftY: shot.shiftY
			};
			if (made.size > 8) made.clear();
			made.set(key, pose);
		}
		return clonePose(pose);
	};
}

/** The edge of the ground that sees a satellite, as seen from the place. */
function edgeOf(index: number, clock: number): Triple[] {
	const up = positionAt(SATELLITES[index]!, clock, new Vector3()).normalize();
	const side = new Vector3(0, 1, 0).cross(up).normalize();
	const ahead = up.clone().cross(side);
	return Array.from({ length: 12 }, (_, i) => {
		const a = (i / 12) * 2 * Math.PI;
		return fromPlace(
			up
				.clone()
				.multiplyScalar(Math.cos(FOOTPRINT))
				.addScaledVector(side, Math.cos(a) * Math.sin(FOOTPRINT))
				.addScaledVector(ahead, Math.sin(a) * Math.sin(FOOTPRINT))
				.multiplyScalar(EARTH_RADIUS)
		);
	});
}

/** One satellite passes: the ground that sees it from its first contact with the place to the last one. */
const passView = beside({
	points: [...edgeOf(0, -95), ...edgeOf(0, 95), satelliteFrom(0, 0)],
	az: 152,
	el: 42
});
const globeView = (frame: Frame, lat: number, lon: number): Pose => over(frame, { lat, lon, size: 0.88 });

/** The camera of `cover`. */
export function coverView(frame: Frame, time: number): Pose {
	const near = passView(frame);
	if (time <= COVER.out) return near;
	const lon = lerp(48, 64, smoothstep(COVER.gaps - 2, COVER.end, time));
	const far = globeView(frame, 24, lon);
	const t = easeInOut((time - COVER.out) / (COVER.gaps - COVER.out + 0.8));
	return blendPose(near, far, t, clonePose(near));
}

/** The city from the side, with the satellites that serve it in the sky above. */
const cityView = beside({
	points: [
		...PEOPLE.filter((_, i) => i % 3 === 0).map((p) => fromPlace(p.clone().multiplyScalar(EARTH_RADIUS))),
		...CREW.flatMap((i) =>
			[DEMAND.few, (DEMAND.few + DEMAND.end) / 2, DEMAND.end].map((t) => satelliteFrom(i, demandClock(t)))
		)
	],
	...ASIDE
});
/** The camera of `demand`. */
export function demandView(frame: Frame, time: number): Pose {
	const from = coverView(frame, COVER.end);
	return blendPose(from, cityView(frame), easeInOut(time / (DEMAND.few + 0.4)), clonePose(from));
}
