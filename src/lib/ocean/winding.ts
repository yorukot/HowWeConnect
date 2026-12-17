/**
 * All cables laid round the equator, one after the other.
 *
 * The picture is one line of `TOTAL_LOOPS.exact` trips. Every point of every cable has a fixed
 * place on it, the running length, measured in trips: the sum of the drawn lengths is stretched
 * evenly so that it makes the published total (`DRAWN` in the actor says by how much). Where that
 * place is, and when a point arrives there, depends on the running length and on nothing else, so
 * the shader needs two numbers per point and one for the moment, and running back is the same
 * thing in the other direction.
 *
 * `wound` goes from 0, every cable on the ground in its place, to 1, all of it laid. The length
 * that is laid at a moment is `laidLoops(wound)`: a point arrives exactly when the front has
 * reached its running length, so the counter and the picture cannot disagree.
 *
 * One trip is always one circumference of the equator (`EQUATOR_KM`), also for the loops that are
 * drawn beside it. `PITCH` is an illustration: without it all loops would lie on each other.
 */
import { DEG, track } from '../world/math';
import { EQUATOR_KM } from './given';
import { TOTAL_LOOPS } from './lengths';

/** Degrees of latitude between neighbouring loops, on wide and on tall windows. */
export const PITCH = { wide: 0.62, tall: 0.9 } as const;

/** Share of `wound` in which the cables rise from the ground, before the first is laid. */
export const RISE = 0.19;
/** Share of `wound` that the flight of one point takes. The first ones start before all have risen. */
export const FLIGHT = 0.15;

/** Trips laid (of 37.4) at moments between the first and the last: slow, then faster and faster. */
const PACE = track([
	[0, 0],
	[0.17, 1],
	[0.28, 2.2],
	[0.42, 5],
	[0.6, 12.5],
	[0.82, 28.5],
	[1, 37.43]
]);
const PACE_LOOPS = PACE(1);

const STEPS = 1024;
/** Share of the total that is laid, at even steps of `wound`. Both directions read this table. */
const LAID = Float64Array.from({ length: STEPS + 1 }, (_, i) => {
	const x = (i / STEPS - RISE) / (1 - RISE);
	return x <= 0 ? 0 : x >= 1 ? 1 : PACE(x) / PACE_LOOPS;
});

/** Share of the whole length that has been laid. */
export function laidShare(wound: number): number {
	const x = Math.min(1, Math.max(0, wound)) * STEPS;
	const i = Math.min(STEPS - 1, Math.floor(x));
	return LAID[i]! + (LAID[i + 1]! - LAID[i]!) * (x - i);
}
export const laidLoops = (wound: number, loops = TOTAL_LOOPS.exact) => laidShare(wound) * loops;
/**
 * The counter of trips: complete ones only. The published total is a lower bound, so at the end
 * it is "37+" and never 37.4: the 38th trip stays open.
 */
export const laidTrips = (wound: number): string =>
	`${Math.floor(laidLoops(wound))}${laidShare(wound) >= 1 ? '+' : ''}`;
export const laidKm = (wound: number, loops = TOTAL_LOOPS.exact) => laidLoops(wound, loops) * EQUATOR_KM;

/** The value of `wound` at which a share of the length has just been laid. */
export function arrivalOf(share: number): number {
	if (share <= 0) return RISE;
	if (share >= 1) return 1;
	let low = 0;
	let high = STEPS;
	while (high - low > 1) {
		const middle = (low + high) >> 1;
		if (LAID[middle]! <= share) low = middle;
		else high = middle;
	}
	const step = LAID[high]! - LAID[low]!;
	return (low + (step > 0 ? (share - LAID[low]!) / step : 0)) / STEPS;
}

/**
 * One system laid on its own, to compare its length with the equator: where its first trip begins,
 * and degrees of latitude between that trip and what goes beyond it, which lies beside its beginning.
 */
export const ALONE = { start: 0, pitch: 5 } as const;

/** Where a running length lies, in degrees. Loops go east, the first one lies in the south. */
export function placeOnLoops(
	run: number,
	start: number,
	pitch: number,
	loops = TOTAL_LOOPS.exact
): { lat: number; lon: number } {
	const lon = start + 360 * run;
	return { lat: (run - loops / 2) * pitch, lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
}

/** One stretch of cable that is laid as a whole. */
export interface Stretch {
	/** Length in any unit; only the proportions matter. */
	length: number;
	/** Longitude of its middle, in degrees. */
	middle: number;
	/** Whether its first point lies west of its last. */
	eastwards: boolean;
}

export interface Laid {
	/** Running length at its western end, in trips. */
	from: number;
	/** Its first point is the one that is laid last. */
	reversed: boolean;
}

const turn = (x: number) => x - Math.floor(x);
/** Distance on a circle of circumference 1, with its sign. */
const apart = (a: number, b: number) => turn(a - b + 0.5) - 0.5;

/**
 * Chooses the order in which the stretches are laid, so that each comes down close to where it
 * is: lines then glide to the equator beside each other instead of flying across the whole Earth.
 *
 * Cables are not spread evenly over the longitudes, loops are. So every stretch first gets the
 * longitude it would have if the whole network were drawn apart evenly without any stretch
 * overtaking another. Then, going round and round, the next one is always the one that fits best
 * at the place that has been reached. `first` is laid before all others.
 */
export function layOut(
	stretches: readonly Stretch[],
	loops: number,
	first = -1
): { laid: Laid[]; start: number } {
	const total = stretches.reduce((s, x) => s + x.length, 0);
	const order = stretches.map((_, i) => i).sort((a, b) => lonShare(a) - lonShare(b));
	function lonShare(i: number): number {
		return turn(stretches[i]!.middle / 360);
	}
	const even = new Float64Array(stretches.length);
	let sum = 0;
	let [c, s] = [0, 0];
	for (const i of order) {
		const { length } = stretches[i]!;
		even[i] = (sum + length / 2) / total;
		sum += length;
		const off = 2 * Math.PI * (lonShare(i) - even[i]!);
		c += length * Math.cos(off);
		s += length * Math.sin(off);
	}
	const shift = Math.atan2(s, c) / (2 * Math.PI);
	const wanted = even.map((x) => turn(x + shift));

	const share = (i: number) => (stretches[i]!.length / total) * loops;
	const laid: Laid[] = stretches.map(() => ({ from: 0, reversed: false }));
	const left = new Set(stretches.keys());
	const start = first >= 0 ? lonShare(first) - share(first) / 2 : wanted[order[0]!]! - share(order[0]!) / 2;
	let at = 0;
	const put = (i: number) => {
		laid[i] = { from: at, reversed: !stretches[i]!.eastwards };
		at += share(i);
		left.delete(i);
	};
	if (first >= 0) put(first);
	while (left.size) {
		let best = -1;
		let least = Infinity;
		for (const i of left) {
			const size = share(i);
			const cost = Math.abs(apart(wanted[i]!, start + at + size / 2));
			if (cost < least) [least, best] = [cost, i];
		}
		put(best);
	}
	return { laid, start: start * 360 };
}

/** The same in radians, for the shader. */
export const pitchFor = (tall: boolean) => (tall ? PITCH.tall : PITCH.wide) * DEG;
