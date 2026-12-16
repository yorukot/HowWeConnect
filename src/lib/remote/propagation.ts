/**
 * How long a signal is on its way, and the race of two of them.
 *
 * Everything follows from where things are: the lengths of the ways in metres, divided by the
 * speed of light. Nothing here is a measured delay. Real connections take longer, because
 * equipment has to process, queue and schedule what it carries and because the way goes on from
 * the ground station to a server; research/part-06/calculations.md lists what is left out.
 */
import { Vector3 } from 'three';
import { clamp } from '../world/math';
import { SCENE, wayOf } from './orbits';

/** Metres per second in empty space, exactly. Air slows a signal by less than one part in 3,000. */
export const LIGHT = 299_792_458;

export interface TripLeg {
	readonly from: Vector3;
	readonly to: Vector3;
	/** Metres from the beginning of the trip to the beginning of this leg, and its own length. */
	readonly start: number;
	readonly length: number;
}

/** A way through several points and back to the first one. */
export interface RoundTrip {
	readonly legs: readonly TripLeg[];
	/** Metres there and back, and seconds at the speed of light. */
	readonly length: number;
	readonly seconds: number;
}

export function roundTrip(way: readonly Vector3[]): RoundTrip {
	const stops = [...way, ...way.slice(0, -1).reverse()];
	let length = 0;
	const legs = stops.slice(1).map((to, i) => {
		const from = stops[i]!;
		const leg = { from, to, start: length, length: from.distanceTo(to) };
		length += leg.length;
		return leg;
	});
	return { legs, length, seconds: length / LIGHT };
}

/** Where a signal is after some physical time. */
export interface Runner {
	/** Index of the leg it is on, and metres from the beginning of that leg. */
	leg: number;
	along: number;
	/** Metres since it set out. */
	travelled: number;
	/** The answer is back. It then stays at the end of the last leg. */
	arrived: boolean;
	position: Vector3;
}

export function runner(trip: RoundTrip, seconds: number): Runner {
	const travelled = clamp(LIGHT * seconds, 0, trip.length);
	let leg = trip.legs.length - 1;
	while (leg > 0 && trip.legs[leg]!.start > travelled) leg--;
	const { from, to, start, length } = trip.legs[leg]!;
	const along = Math.min(length, travelled - start);
	return {
		leg,
		along,
		travelled,
		arrived: seconds >= trip.seconds,
		position: new Vector3().lerpVectors(from, to, along / length)
	};
}

/** How often one could ask and be answered in a time, if every answer were followed by a new question. */
export const roundsIn = (trip: RoundTrip, seconds: number): number => Math.floor(seconds / trip.seconds);

export type RacerId = 'high' | 'low';
/** Aircraft → satellite → ground station → satellite → aircraft. */
export const RACE_LEGS = 4;

/**
 * The two ways of the race: the first aircraft with the satellite at 35,786 km, the second one
 * with the satellite that serves it at that moment. Nothing moves during the race: in half a
 * second the low satellite goes less than 4 km, and its own signal is back long before.
 */
export const RACE: Record<RacerId, RoundTrip> = {
	high: roundTrip(wayOf('first', 0)),
	low: roundTrip(wayOf('second', SCENE.race))
};

/** The race is shown this many times slower than life. One number for both signals. */
export const SLOWED = 30;

export interface Race {
	/** Physical seconds since both requests set out. It stops when the last answer is back. */
	readonly elapsed: number;
	readonly high: Runner;
	readonly low: Runner;
}

/**
 * The race after some seconds on the one clock that both signals share.
 * @param clock seconds on screen
 * @param slowed how many times slower than life both are shown
 */
export function race(clock: number, slowed = SLOWED): Race {
	const last = Math.max(RACE.high.seconds, RACE.low.seconds);
	const elapsed = clamp(clock / slowed, 0, last);
	return { elapsed, high: runner(RACE.high, elapsed), low: runner(RACE.low, elapsed) };
}

/** Seconds on screen until the last answer is back. */
export const raceDuration = (slowed = SLOWED) => Math.max(RACE.high.seconds, RACE.low.seconds) * slowed;

/**
 * Four times straight up or down: the shortest a round trip can be, with everything in one
 * line. Only there to check the order of magnitude; never shown.
 */
export const verticalRoundTrip = (altitude: number) => (4 * altitude) / LIGHT;
