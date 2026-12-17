/**
 * Who can see whom: places and satellites, and satellites among themselves.
 *
 * Geometry only. "In view" means that a straight line from the place to the satellite stands high
 * enough above the horizon. Whether a radio link works, has room for another user, is sold or is
 * allowed there are four other questions: research/part-07/satellite-coverage.md.
 *
 * Angles at the middle of the Earth are radians, angles above the horizon degrees, lengths metres.
 */
import type { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { CLEAR, elevationOf } from '../remote/orbits';
import { clamp, DEG } from '../world/math';
import { EARTH_SPIN, GM, type Orbit } from './orbit';

/** Degrees above the horizon at which `b` stands for somebody at `a`, both Earth-centred. */
export { CLEAR, elevationOf };

/**
 * Lowest elevation in degrees at which a satellite counts as in view. A filing of the largest
 * system promises 25° for homes; other systems name 10° to 40° (`fcc-21-48`).
 */
export const LIMIT = 25;

// ── A satellite and the ground ──────────────────────────────────────────────

/**
 * Half the width of the area that sees a satellite at `limit` degrees or more, as an angle at the
 * middle of the Earth: acos(R cos e / r) − e. Times the radius of the Earth it is metres on the ground.
 */
export function footprintAngle(altitude: number, limit = LIMIT): number {
	const e = limit * DEG;
	return Math.acos((EARTH_RADIUS / (EARTH_RADIUS + altitude)) * Math.cos(e)) - e;
}

/** Fraction of Earth's surface in the spherical cap visible to one satellite. */
export const footprintShare = (altitude: number, limit = LIMIT): number =>
	(1 - Math.cos(footprintAngle(altitude, limit))) / 2;

/** Elevation in degrees of a satellite that stands above a point this far away (angle at the middle). */
export function elevationAt(altitude: number, angle: number): number {
	const ratio = EARTH_RADIUS / (EARTH_RADIUS + altitude);
	return Math.atan2(Math.cos(angle) - ratio, Math.sin(angle)) / DEG;
}

/** Metres in a straight line to a satellite at some elevation in degrees. */
export function slantRange(altitude: number, elevation: number): number {
	const s = EARTH_RADIUS * Math.sin(elevation * DEG);
	return Math.sqrt(s * s + altitude * (2 * EARTH_RADIUS + altitude)) - s;
}

/**
 * Seconds for which a satellite stays in view of a place that its track passes at some distance
 * (angle at the middle). The turning of the Earth is left out; it changes the result by up to 7%.
 */
export function passDuration(altitude: number, limit = LIMIT, aside = 0): number {
	const half = footprintAngle(altitude, limit);
	if (aside >= half) return 0;
	const along = Math.acos(clamp(Math.cos(half) / Math.cos(aside), -1, 1));
	return (2 * along) / Math.sqrt(GM / (EARTH_RADIUS + altitude) ** 3);
}

/**
 * Half the width of the strip along an orbit that is never without a satellite of that orbit, if
 * `perPlane` of them follow each other at equal distances; 0 if there are too few to touch.
 */
export function streetAngle(footprint: number, perPlane: number): number {
	const ratio = Math.cos(footprint) / Math.cos(Math.PI / perPlane);
	return perPlane > 2 && ratio < 1 ? Math.acos(ratio) : 0;
}

// ── Two satellites ──────────────────────────────────────────────────────────

/**
 * Metres above the surface that the straight line between two points keeps at its lowest; negative
 * if the Earth is in the way. As `clearance` in Part 06, without making new vectors.
 */
export function clearanceOf(a: Vector3, b: Vector3): number {
	const [x, y, z] = [b.x - a.x, b.y - a.y, b.z - a.z];
	const square = x * x + y * y + z * z;
	const k = square > 0 ? clamp(-(a.x * x + a.y * y + a.z * z) / square, 0, 1) : 0;
	return Math.hypot(a.x + k * x, a.y + k * y, a.z + k * z) - EARTH_RADIUS;
}

/** Whether light can go from one to the other at least `margin` metres above the surface. */
export const seesEachOther = (a: Vector3, b: Vector3, margin = CLEAR): boolean => clearanceOf(a, b) >= margin;

/** Metres of the longest line between two heights that stays `margin` metres above the surface. */
export function longestLink(altitude: number, other = altitude, margin = CLEAR): number {
	const low = (EARTH_RADIUS + margin) ** 2;
	const reach = (h: number) => Math.sqrt(Math.max(0, (EARTH_RADIUS + h) ** 2 - low));
	return reach(altitude) + reach(other);
}

// ── Who serves a place ──────────────────────────────────────────────────────

const _place = { x: 0, y: 0, z: 0 };

/** The place in axes that keep still, so that only one vector has to be turned for all satellites. */
function intoStill(place: Vector3, t: number): number {
	const [c, s] = [Math.cos(EARTH_SPIN * t), Math.sin(EARTH_SPIN * t)];
	_place.x = place.x * c + place.z * s;
	_place.y = place.y;
	_place.z = place.z * c - place.x * s;
	return Math.hypot(place.x, place.y, place.z);
}

/** Sine of the elevation of a satellite at the place in `_place`. */
function sineOf(o: Orbit, t: number, height: number): number {
	const a = o.phase + o.rate * t;
	const [u, v] = [Math.cos(a) * o.radius, Math.sin(a) * o.radius];
	const x = o.p.x * u + o.q.x * v - _place.x;
	const y = o.p.y * u + o.q.y * v - _place.y;
	const z = o.p.z * u + o.q.z * v - _place.z;
	return (x * _place.x + y * _place.y + z * _place.z) / (Math.hypot(x, y, z) * height);
}

/**
 * The satellite that serves a place: the highest one among the first `count`, if it stands at
 * `limit` degrees or more, otherwise −1. It depends on the moment alone and not on what was before.
 * Real networks follow schedules of their own; this rule is the model's.
 */
export function serving(
	place: Vector3,
	list: readonly Orbit[],
	count: number,
	t: number,
	limit = LIMIT
): number {
	const height = intoStill(place, t);
	let best = -1;
	let most = Math.sin(limit * DEG);
	for (let i = 0; i < Math.min(count, list.length); i++) {
		const sine = sineOf(list[i]!, t, height);
		if (sine >= most) [best, most] = [i, sine];
	}
	return best;
}

/** How many of the first `count` satellites are in view of a place. */
export function inView(
	place: Vector3,
	list: readonly Orbit[],
	count: number,
	t: number,
	limit = LIMIT
): number {
	const height = intoStill(place, t);
	const least = Math.sin(limit * DEG);
	let n = 0;
	for (let i = 0; i < Math.min(count, list.length); i++) if (sineOf(list[i]!, t, height) >= least) n++;
	return n;
}

/** A change of the satellite that serves a place; −1 is nobody. */
export interface Handover {
	readonly at: number;
	readonly last: number;
	readonly next: number;
}

/**
 * Every moment from `from` to `to` at which another satellite begins to serve a place, good to a
 * millisecond. Work it out once for a step and keep it: it looks every `step` seconds, and a
 * satellite that serves for less than that between two looks is missed.
 */
export function handovers(
	place: Vector3,
	list: readonly Orbit[],
	count: number,
	from: number,
	to: number,
	limit = LIMIT,
	step = 2
): Handover[] {
	const out: Handover[] = [];
	let last = serving(place, list, count, from, limit);
	let before = from;
	while (before < to) {
		const after = Math.min(to, before + step);
		const then = serving(place, list, count, after, limit);
		// Between two looks there may be more than one change; each is found in turn.
		while (last !== then) {
			let [low, high] = [before, after];
			while (high - low > 5e-4) {
				const middle = (low + high) / 2;
				if (serving(place, list, count, middle, limit) === last) low = middle;
				else high = middle;
			}
			const next = serving(place, list, count, high, limit);
			out.push({ at: high, last, next });
			[last, before] = [next, high];
		}
		before = after;
	}
	return out;
}

/** Share of the time from `from` to `to` in which a place has at least one of the first `count` in view. */
export function shareOfTime(
	place: Vector3,
	list: readonly Orbit[],
	count: number,
	from: number,
	to: number,
	limit = LIMIT,
	step = 10
): number {
	let sum = 0;
	let since = serving(place, list, count, from, limit) >= 0 ? from : NaN;
	for (const { at, last, next } of handovers(place, list, count, from, to, limit, step)) {
		if (last < 0) since = at;
		else if (next < 0) sum += at - since;
	}
	if (serving(place, list, count, to, limit) >= 0) sum += to - since;
	return sum / (to - from);
}
