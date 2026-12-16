/**
 * The race: both signals set out at the same moment, and one clock decides where each of them is.
 *
 * `elapsed` is always physical time. The only thing that the picture changes is one factor of slow
 * motion, the same for both. Who wins is written nowhere: it follows from lengths and speeds.
 * It is a race of light alone. It says nothing about the delay of a connection that can be bought.
 */
import { Vector3 } from 'three';
import { clamp } from '../world/math';
import type { Path } from './route';

export type RacerId = 'glass' | 'space';
export type Paths = Readonly<Record<RacerId, Path>>;

/** Where a signal is after some physical time. */
export interface Signal {
	/** Index of the segment it is on, and the share of that segment's delay that has passed, 0 to 1. */
	readonly segment: number;
	readonly share: number;
	/** Physical seconds on the way, and metres travelled. Both stop on arrival. */
	readonly seconds: number;
	readonly travelled: number;
	readonly arrived: boolean;
	/** On the drawn line, Earth-centred metres. */
	readonly position: Vector3;
}

/** The signal on a way, `seconds` of physical time after it set out. */
export function signalAt(path: Path, seconds: number): Signal {
	const { segments, delay } = path;
	const passed = clamp(seconds, 0, delay);
	let i = segments.length - 1;
	while (i > 0 && segments[i]!.start > passed) i--;
	const segment = segments[i]!;
	const arrived = seconds >= delay;
	const share = arrived ? 1 : clamp((passed - segment.start) / segment.delay, 0, 1);
	return {
		segment: i,
		share,
		seconds: passed,
		travelled: arrived ? path.length : segment.offset + share * segment.length,
		arrived,
		position: segment.point(share, new Vector3())
	};
}

/**
 * The race is shown this many times slower than life. One number for both signals: the ocean then
 * takes about ten seconds. (Part 05 showed a single pulse a hundred times slower.)
 */
export const SLOWED = 200;

export interface Race {
	/** Physical seconds since both set out. It stops when the last one has arrived. */
	readonly elapsed: number;
	readonly glass: Signal;
	readonly space: Signal;
}

/**
 * Both signals after some seconds on the clock of the step. Depends on nothing but its arguments.
 * @param clock seconds on screen since the start of the race
 * @param slowed how many times slower than life both are shown
 */
export function raceAt(paths: Paths, clock: number, slowed = SLOWED): Race {
	const elapsed = clamp(clock / slowed, 0, Math.max(paths.glass.delay, paths.space.delay));
	return { elapsed, glass: signalAt(paths.glass, elapsed), space: signalAt(paths.space, elapsed) };
}

/** Seconds on screen until a signal arrives, or until both have. */
export const arrivalOf = (path: Path, slowed = SLOWED): number => path.delay * slowed;
export const raceDuration = ({ glass, space }: Paths, slowed = SLOWED): number =>
	Math.max(glass.delay, space.delay) * slowed;

export interface Result {
	/** Metres and seconds, one way. */
	readonly length: Readonly<Record<RacerId, number>>;
	readonly delay: Readonly<Record<RacerId, number>>;
	/** Who arrives first; null if both arrive together. */
	readonly first: RacerId | null;
	/** Seconds between the two arrivals, never negative. */
	readonly difference: number;
	/** Metres that the way through space is longer; negative if it is shorter. */
	readonly longer: number;
	/**
	 * Seconds that each satellite could hold the signal back on average until both ways were equally
	 * quick; 0 if glass is quicker anyway. What satellites really need is not published.
	 */
	readonly sparePerSatellite: number;
}

export function resultOf({ glass, space }: Paths): Result {
	const ahead = glass.delay - space.delay;
	return {
		length: { glass: glass.length, space: space.length },
		delay: { glass: glass.delay, space: space.delay },
		first: ahead > 0 ? 'space' : ahead < 0 ? 'glass' : null,
		difference: Math.abs(ahead),
		longer: space.length - glass.length,
		// A way over n satellites has n + 1 segments.
		sparePerSatellite: Math.max(0, ahead) / Math.max(1, space.segments.length - 1)
	};
}
