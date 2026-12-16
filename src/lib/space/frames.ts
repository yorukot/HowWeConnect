/**
 * The two ways to look at the same motion: among the stars, and from the turning Earth.
 *
 * The world of the engine turns with the Earth. Seen in it, a place on the ground keeps still, the
 * stars go round once in a sidereal day, and satellites move as they move over the ground. The
 * picture in which the Earth turns is made by the camera alone: it goes round with the stars. If that
 * turn comes to rest, the picture becomes the one from the ground. No object changes its motion.
 *
 * All angles are turns around the y axis of the engine, in radians, positive towards the east, and
 * functions of the one clock `t` (simulated seconds). They can be asked for in any order.
 */
import type { Quaternion, Vector3 } from 'three';
import { EARTH_SPIN, intoEarthAxes } from '../remote/orbits';
import { saturate } from '../world/math';

/** From axes that keep still among the stars into those of the engine; changes its argument. */
export { intoEarthAxes };

/** And back; changes its argument. */
export const intoInertialAxes = (v: Vector3, t: number): Vector3 => intoEarthAxes(v, -t);

/** Seconds that the Earth needs for one turn against the stars, 86,164.1. A day of the clock is longer. */
export const SIDEREAL_DAY = (2 * Math.PI) / EARTH_SPIN;

/** How far the Earth has turned since time 0. */
export const earthTurn = (t: number): number => EARTH_SPIN * t;
/** How far the stars have turned in the world of the engine. It is the same in both pictures. */
export const skyTurn = (t: number): number => -EARTH_SPIN * t;

/**
 * Angle between 0° longitude and the direction of the March equinox, in radians, 0 to 2π, for
 * Unix seconds: Greenwich mean sidereal time of 1982, the one that SGP4 positions are given for.
 * UTC stands for UT1, which is right to 0.9 s or 0.004°.
 */
export function siderealAngle(unix: number): number {
	const century = (unix / 86_400 + 2_440_587.5 - 2_451_545) / 36_525;
	const seconds = 67_310.54841 + (3_164_400_184.812866 + (0.093104 - 6.2e-6 * century) * century) * century;
	const angle = ((seconds % 86_400) / 86_400) * 2 * Math.PI;
	return angle < 0 ? angle + 2 * Math.PI : angle;
}

/**
 * From moment `at` of the clock on, the picture is the one of this frame: 0 among the stars,
 * 1 on the Earth. Between two moments with different frames it changes smoothly.
 */
export interface FrameKey {
	readonly at: number;
	readonly fixed: number;
}

/** Integral from 0 to x of the soft step 6x⁵ − 15x⁴ + 10x³. It is x − 1/2 from x = 1 on. */
const integral = (x: number): number => (x <= 0 ? 0 : x >= 1 ? x - 0.5 : x * x * x * x * (x * (x - 3) + 2.5));
const soft = (x: number): number => {
	const k = saturate(x);
	return k * k * k * (k * (6 * k - 15) + 10);
};

/** How far the picture is that of the turning Earth at a moment: 0 to 1. Keys in the order of time. */
export function fixedness(keys: readonly FrameKey[], t: number): number {
	let strength = keys[0]!.fixed;
	for (let i = 1; i < keys.length; i++) {
		const [a, b] = [keys[i - 1]!, keys[i]!];
		strength += (b.fixed - a.fixed) * (b.at > a.at ? soft((t - a.at) / (b.at - a.at)) : t < b.at ? 0 : 1);
	}
	return strength;
}

/** Integral of `fixedness` from the first key to `t`, in closed form. */
function fixedTime(keys: readonly FrameKey[], t: number): number {
	let sum = keys[0]!.fixed * (t - keys[0]!.at);
	for (let i = 1; i < keys.length; i++) {
		const [a, b] = [keys[i - 1]!, keys[i]!];
		const span = b.at - a.at;
		sum += (b.fixed - a.fixed) * (span > 0 ? span * integral((t - a.at) / span) : Math.max(0, t - b.at));
	}
	return sum;
}

/**
 * The turn of the camera around the axis of the Earth. Among the stars it goes west as fast as the
 * Earth goes east; on the Earth it rests; in between its speed, not its angle, changes. (Fading the
 * angle itself would swing the camera back over everything it has gone round so far.)
 * @param anchor the moment at which the camera is where the step has put it, with a turn of 0
 */
export const cameraTurn = (keys: readonly FrameKey[], t: number, anchor: number): number =>
	-EARTH_SPIN * (t - anchor - (fixedTime(keys, t) - fixedTime(keys, anchor)));

/** The keys for the change from the stars to the ground between two moments. */
export const comeToRest = (from: number, to: number): readonly FrameKey[] => [
	{ at: from, fixed: 0 },
	{ at: to, fixed: 1 }
];

/** Turns a point around the axis of the Earth; changes its argument. */
export function turnPoint(v: Vector3, angle: number): Vector3 {
	const [c, s] = [Math.cos(angle), Math.sin(angle)];
	return v.set(v.x * c + v.z * s, v.y, v.z * c - v.x * s);
}

/** Turns an orientation around the axis of the Earth, as `turnPoint` does with points. */
export function turnQuaternion(q: Quaternion, angle: number): Quaternion {
	const [c, s] = [Math.cos(angle / 2), Math.sin(angle / 2)];
	return q.set(c * q.x + s * q.z, c * q.y + s * q.w, c * q.z - s * q.x, c * q.w - s * q.y);
}
