/**
 * Light in a fiber: how long it takes, and where it is at a moment.
 *
 * Physical time and playing time are different things and have different names here: `seconds`
 * is always the time that light needs, `playing` the time that the visitor watches. These are
 * times of the light alone, without routers, queues or the way on land.
 */
import { saturate } from '../world/math';
import { GIVEN, SPEED_OF_LIGHT_KM_S } from './given';

export const FIBER_SPEED_KM_S = GIVEN.fiberSpeed.value;
export const EXAMPLE_KM = GIVEN.exampleFiber.value;
/** How many times slower the second showing is. */
export const SLOWER = 100;

/** Speed in a glass with this group index. 1.468 is usual for the fiber in cables. */
export const speedInGlass = (groupIndex: number) => SPEED_OF_LIGHT_KM_S / groupIndex;

/** Seconds that light needs for a length of fiber. */
export const oneWay = (km: number, speed: number = FIBER_SPEED_KM_S) => km / speed;
export const bothWays = (km: number, speed: number = FIBER_SPEED_KM_S) => (2 * km) / speed;

/** One showing of a pulse on a line. */
export interface Showing {
	/** When it starts, on the clock of the step, in seconds. */
	start: number;
	km: number;
	/** 1 in real time, 100 a hundred times slower. */
	slower: number;
	/** Whether a pulse comes back as soon as the first has arrived. */
	returns?: boolean;
}

export interface Pulse {
	/** Place on the line: 0 where it starts, 1 the far end. */
	at: number;
	/** 1 outwards, −1 on the way back. */
	heading: 1 | -1;
	/** Physical time that has passed, in seconds. It stops when the light has arrived. */
	seconds: number;
	started: boolean;
	arrived: boolean;
}

/** Seconds that a showing takes to watch. */
export const playingTime = ({ km, slower, returns }: Pick<Showing, 'km' | 'slower' | 'returns'>) =>
	(returns ? bothWays(km) : oneWay(km)) * slower;

/** The pulse at a moment of the clock of the step. Depends on nothing but its arguments. */
export function pulseAt(clock: number, showing: Showing): Pulse {
	const { start, km, slower, returns = false } = showing;
	const whole = returns ? bothWays(km) : oneWay(km);
	const seconds = Math.min(whole, Math.max(0, (clock - start) / slower));
	const run = whole > 0 ? seconds / oneWay(km) : 0;
	return {
		at: saturate(run <= 1 ? run : 2 - run),
		heading: run <= 1 ? 1 : -1,
		seconds,
		started: clock >= start,
		arrived: clock >= start && seconds >= whole
	};
}

/** The shortest and the longest streak that still looks like one pulse. */
const STREAK = [0.05, 0.6] as const;

/**
 * Share of the line that the pulse leaves marked behind it: what the light covers while the eye
 * (or a shutter) keeps an image. In real time that is half an ocean, so a few frames show a
 * streak and not three separate dots; a hundred times slower it is a short tail.
 */
export function streak({ km, slower }: Pick<Showing, 'km' | 'slower'>, exposure = 1 / 30): number {
	return Math.min(STREAK[1], Math.max(STREAK[0], exposure / slower / oneWay(km)));
}

export const milliseconds = (seconds: number) => seconds * 1000;
