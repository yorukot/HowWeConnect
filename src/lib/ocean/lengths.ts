/**
 * Total length of the cables, and how often it goes round the Earth.
 *
 * Every comparison uses one circumference, `EQUATOR_KM`. A total that is a lower bound stays one:
 * "more than 1.5 million kilometers" goes round the Earth "more than 37 times".
 */
import { type Bound, EQUATOR_KM, GIVEN } from './given';

export interface Loops {
	km: number;
	bound: Bound;
	/** Trips round the equator, with the last one as a fraction. */
	exact: number;
	/** Complete trips. */
	whole: number;
	/** The rest: as a share of one trip and in kilometers. */
	rest: number;
	restKm: number;
}

export function loopsOf(km: number, bound: Bound = 'exact', circumference = EQUATOR_KM): Loops {
	if (!(km >= 0)) throw new RangeError(`not a length: ${km}`);
	const exact = km / circumference;
	const whole = Math.floor(exact);
	return { km, bound, exact, whole, rest: exact - whole, restKm: km - whole * circumference };
}

/** A length, as published or as a sum, and what is known about its error. */
export interface Length {
	km: number;
	bound: Bound;
}

/**
 * Sum of lengths. With one lower bound among them, or one that is missing, the sum is a lower
 * bound as well. An approximate part makes it approximate.
 */
export function sum(parts: readonly (Length | null)[]): Length {
	let km = 0;
	let bound: Bound = 'exact';
	for (const part of parts) {
		if (!part || part.bound === 'at least') bound = 'at least';
		else if (part.bound === 'about' && bound === 'exact') bound = 'about';
		km += part?.km ?? 0;
	}
	return { km, bound };
}

/** All cables in service. */
export const TOTAL: Length = { km: GIVEN.totalLength.value, bound: GIVEN.totalLength.bound };
export const TOTAL_LOOPS = loopsOf(TOTAL.km, TOTAL.bound);

/** How many times as long as the equator a system is. */
export const timesEquator = (km: number) => km / EQUATOR_KM;
/** The longest system, as a complete project, and by how much it is longer than the equator. */
export const LONGEST_TRIPS = timesEquator(GIVEN.longestSystem.value);
export const LONGEST_MORE_KM = GIVEN.longestSystem.value - EQUATOR_KM;
