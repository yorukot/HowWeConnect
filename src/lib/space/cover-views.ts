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
import { Quaternion, Vector3 } from 'three';
import { over } from '../ocean/globe-views';
import { EARTH_RADIUS } from '../physics/facts';
import { orderOf, type Seat } from '../remote/sharing';
import { type Frame, textEnd } from '../tour/frame';
import { type Aim, frameShot, type Room, roomBeside } from '../travel/camera';
import type { Triple } from '../travel/path';
import { globeFrame } from '../world/layout';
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
import { blendPose, clonePose, FOV_DEG, type Pose } from '../world/pose';
import { DEMO, ONE, shareOf } from './capacity';
import { FOOTPRINT, PLACE, PLACE_AT, SATELLITES, STAGES, TEACHING } from './constellation';
import { USERS } from './delhi';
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
export const COVER = {
	pass: 0,
	fill: 9.4,
	out: 12.9,
	gaps: 17.2,
	grow: 19,
	seven: 24,
	closed: 29,
	end: 31.5
} as const;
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
/**
 * Time slows down while the camera comes down, and goes on slowly. As long as this, so that the satellites
 * over the city have passed each other, seen from the camera, before the second one begins to serve.
 */
const SLOWING = 5;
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
 * Earth, in the order in which they become active. Invented: they stand on built-up land, densest in the
 * middle, but nobody has counted anything there.
 */
export const PEOPLE: readonly Vector3[] = (() => {
	const { east, north } = surfaceFrame(PLACE.lat, PLACE.lon, EARTH_RADIUS);
	const seats = USERS.map((p): Seat => ({ x: p.dot(east) * EARTH_RADIUS, z: p.dot(north) * EARTH_RADIUS }));
	return orderOf(seats, 0).map((i) => USERS[i]!);
})();

/** Compass bearing from which the camera of `demand` looks, and degrees above the ground. */
const ASIDE = { az: 270, el: 28 };
/** People and satellites from left to right, as the camera sees them while more satellites join. */
const [ROW, SKY] = (() => {
	const { east, north } = surfaceFrame(PLACE.lat, PLACE.lon, EARTH_RADIUS);
	const a = ASIDE.az * DEG;
	const right = new Vector3().addScaledVector(east, -Math.cos(a)).addScaledVector(north, Math.sin(a));
	const at = demandClock(DEMAND.better);
	const crew = CREW.map((i) => positionAt(SATELLITES[i]!, at, new Vector3()).normalize());
	const sorted = (list: readonly Vector3[]): readonly number[] =>
		list
			.map((p, i) => [p.dot(right), i] as const)
			.sort(([p], [q]) => p - q)
			.map(([, i]) => i);
	return [sorted(PEOPLE), sorted(crew)];
})();

/**
 * Deals the active people out to the satellites: everybody gets as much, every satellite gives as much,
 * and both stand in the same order from left to right, so that no beam crosses another. A mark stands for
 * many people, so one at the border between two satellites is served by both.
 * @param active marks that are active; the last one may be on its way
 * @param added satellites besides the first; the last one may be on its way, and gives less
 * @param out for each mark and each of the crew how much of the line of this mark goes there
 */
export function deal(active: number, added: number, out: Float32Array): Float32Array {
	out.fill(0);
	if (active <= 0) return out;
	const each = active / (1 + added);
	let turn = 0;
	// Up to here, counted in marks, people have been dealt out, and satellites can serve.
	let done = 0;
	let room = each * saturate(added + 1 - SKY[0]!);
	for (const person of ROW) {
		const end = done + saturate(active - person);
		while (done < end) {
			while (room <= done + 1e-6 && turn < SKY.length - 1) room += each * saturate(added + 1 - SKY[++turn]!);
			const to = turn === SKY.length - 1 || room > end - 1e-6 ? end : room;
			out[person * CREW.length + SKY[turn]!]! += to - done;
			done = to;
		}
	}
	return out;
}

// ── The edge of the belt ────────────────────────────────────────────────────

/**
 * Why a part of the Earth stays pale, in the tour and in free exploration: the northernmost ground that
 * ever sees a satellite of the model. `lon` is where the camera of the closed belt stands.
 */
export const EDGE = {
	id: 'no-further',
	at: { lat: TEACHING.inclination + FOOTPRINT / DEG, lon: 64 }
} as const;

/** The city has a name: it is a real place, and everything else about it in this step is our own example. */
export const CITY = { id: 'delhi', at: PLACE, side: 'below' } as const;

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
	// Pause on seven complete planes, where the model has a measured surface share.
	[COVER.seven, counts.seven],
	[COVER.seven + 1.8, counts.seven],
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
		planes: 0,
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

/**
 * One satellite passes over the place. The camera stands over the Indian Ocean, so that the satellite is
 * seen above the ground; the Earth begins to the right of the sentences, or below them in a tall window.
 */
const PASS = { wide: { lat: -2, lon: 95 }, tall: { lat: -8, lon: 82 } } as const;
function passView(frame: Frame): Pose {
	const { width, height, portrait } = frame;
	const { lat, lon } = portrait ? PASS.tall : PASS.wide;
	// Where the place is in the window. Its distance from the edge of the Earth goes with the height.
	const x = portrait ? 0.55 : clamp(roomBeside(frame).left + (0.508 * height) / width, 0.56, 0.745);
	const y = portrait ? 0.585 : 0.44;
	const pose: Pose = {
		focus: new Vector3(),
		// In a tall window the width limits the ground that sees the satellite.
		dist: EARTH_RADIUS * (portrait ? Math.max(1.7, 0.8 + (0.62 * height) / width) : 1.65),
		quat: lookFrom(globeFrame, -lon, lat),
		shiftX: 0,
		shiftY: 0
	};
	_at.copy(PLACE_AT).applyQuaternion(_turn.copy(pose.quat).invert());
	const scale = 2 * Math.tan((FOV_DEG / 2) * DEG) * (pose.dist - _at.z);
	pose.shiftX = x - 0.5 - _at.x / (scale * frame.aspect);
	pose.shiftY = 0.5 - y - _at.y / scale;
	return pose;
}
const _turn = new Quaternion();
const globeView = (frame: Frame, lat: number, lon: number): Pose => over(frame, { lat, lon, size: 0.88 });

/**
 * For a way between two cameras that both look at the middle of the Earth: its place in the window goes
 * with its size there, so that its edge moves in one direction only.
 */
export function steady(a: Pose, b: Pose, pose: Pose): Pose {
	const size = ({ dist }: Pose) => 1 / Math.sqrt((dist / EARTH_RADIUS) ** 2 - 1);
	const [from, to] = [size(a), size(b)];
	if (Math.abs(to - from) < 1e-6) return pose;
	const k = saturate((size(pose) - from) / (to - from));
	pose.shiftX = lerp(a.shiftX, b.shiftX, k);
	pose.shiftY = lerp(a.shiftY, b.shiftY, k);
	return pose;
}

/** The camera of `cover`. */
export function coverView(frame: Frame, time: number): Pose {
	const near = passView(frame);
	if (time <= COVER.out) return near;
	const lon = lerp(48, EDGE.at.lon, smoothstep(COVER.gaps - 2, COVER.end, time));
	const far = globeView(frame, 24, lon);
	const t = easeInOut((time - COVER.out) / (COVER.gaps - COVER.out + 0.8));
	return steady(near, far, blendPose(near, far, t, clonePose(near)));
}

/** In a tall window two sentences stand above this picture, and the numbers: in two rows on a phone. */
export function belowNumbers(frame: Frame): Room {
	const { width, height } = frame;
	const phone = width < 480;
	// Where they begin, as in Figures.svelte.
	const begin = Math.max(
		92 + clamp(0.32 * width, 120, 200),
		textEnd(frame, phone ? [2, 1] : [1, 1]) * height + 16
	);
	return { ...roomBeside(frame), top: (begin + (phone ? 106 : 57) + 30) / height };
}
/** The city from the side, with the satellites that serve it in the sky above. */
const cityView = beside({
	points: [
		...PEOPLE.map((p) => fromPlace(p.clone().multiplyScalar(EARTH_RADIUS))),
		// The others are of interest only from when they serve.
		...CREW.flatMap((i, c) =>
			[c ? DEMAND.more : DEMAND.few, DEMAND.better, DEMAND.end].map((t) => satelliteFrom(i, demandClock(t)))
		)
	],
	...ASIDE,
	tall: { room: belowNumbers },
	// On a phone on its side the satellites stay below the buttons at the top.
	short: { room: (frame) => ({ ...roomBeside(frame), top: 54 / frame.height }) }
});
/** The camera of `demand`. */
export function demandView(frame: Frame, time: number): Pose {
	const from = coverView(frame, COVER.end);
	return blendPose(from, cityView(frame), easeInOut(time / (DEMAND.few + 0.4)), clonePose(from));
}
