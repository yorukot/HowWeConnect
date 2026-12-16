/**
 * Cameras for the scenes of this part that show the whole Earth. Pure functions of the window and
 * of one or two numbers; the middle of the Earth is always the focus, so that one view blends
 * into the next by turning.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { type Frame, globeDistance } from '../tour/frame';
import { roomBeside } from '../travel/camera';
import { globeFrame, ORIGIN } from '../world/layout';
import { clamp, DEG, easeInOut, geoToUnit, lerp, lookFrom, loglerp, smoothstep } from '../world/math';
import type { Pose } from '../world/pose';
import type { Line } from './course';
import { TOTAL_LOOPS } from './lengths';

/** Where the camera stands over the globe, and how large the globe is. */
export interface Over {
	lat: number;
	lon: number;
	/** Diameter of the globe as a share of the free part of the window: more than 1 is cut off. */
	size: number;
	/** Moves the globe up on tall windows, as a share of the free part. */
	lift?: number;
}

export function over(frame: Frame, { lat, lon, size, lift = 0 }: Over): Pose {
	const room = roomBeside(frame);
	const wide = (room.right - room.left) * frame.aspect;
	const high = room.bottom - room.top;
	// On tall windows the width limits the globe, and it lies below the text.
	const fraction = Math.min(wide * 1.04, frame.portrait ? Infinity : high * 1.06) * size;
	return {
		focus: ORIGIN.clone(),
		dist: globeDistance(fraction),
		quat: lookFrom(globeFrame, -lon, clamp(lat, -84, 84)),
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: 0.5 - (room.top + room.bottom) / 2 + lift * high
	};
}

/** The picture in which the part before ends: both coasts of the North Pacific. */
export const PACIFIC: Over = { lat: 34, lon: 181, size: 1 };

/** The same camera, with the middle of the Earth as its focus. Nothing on screen changes. */
export function aboutEarth(pose: Pose): Pose {
	const height = pose.focus.length();
	return { ...pose, focus: ORIGIN.clone(), dist: pose.dist + height, quat: pose.quat.clone() };
}

/** The same camera, with the ground that it looks at as its focus, to go on from there to a near one. */
export function onGround(pose: Pose): Pose {
	const back = new Vector3(0, 0, EARTH_RADIUS).applyQuaternion(pose.quat);
	return {
		...pose,
		focus: pose.focus.clone().add(back),
		dist: pose.dist - EARTH_RADIUS,
		quat: pose.quat.clone()
	};
}

/** Both ends of the one cable. */
export const pacificView = (frame: Frame): Pose => over(frame, PACIFIC);

/**
 * From the Pacific towards Taiwan's northeastern coast, still above the globe: 0 both ends, 1 the
 * island and the sea before Toucheng. What follows is closer to the ground and has other cameras.
 */
export function towardsTaiwan(frame: Frame, k: number): Pose {
	const t = easeInOut(k);
	const from = pacificView(frame);
	const to = { lat: 24.5, lon: 122, altitude: frame.portrait ? 1.5e6 : 1.1e6 };
	// Turn while there is something to see of the way, then come down.
	const turn = smoothstep(0, 0.72, t);
	const pose = over(frame, {
		lat: lerp(PACIFIC.lat, to.lat, turn),
		lon: lerp(PACIFIC.lon, to.lon, turn),
		size: PACIFIC.size
	});
	const fall = smoothstep(0.1, 1, t);
	pose.dist = EARTH_RADIUS + loglerp(from.dist - EARTH_RADIUS, to.altitude, fall);
	return pose;
}

/** Where the camera stands as each group of cables appears, one for every entry of REGIONS. */
const STOPS: readonly (readonly [lat: number, lon: number])[] = [
	[24, 152],
	[22, 172],
	[16, 118],
	[12, 72],
	[18, 18],
	[24, -36],
	[12, -80],
	[-6, -172]
];

/**
 * The Earth turns westwards under the camera while the cables appear, once around in all.
 * `shown` is `Globe.regions`: 0 the one cable alone, 8 all of them.
 */
export function regionsView(frame: Frame, shown: number): Pose {
	const at = clamp(shown, 0, STOPS.length);
	const stand = (i: number): readonly [number, number] =>
		i <= 0 ? [PACIFIC.lat, PACIFIC.lon] : STOPS[Math.min(i, STOPS.length) - 1]!;
	// Longitudes as one course: from the Pacific a little east for the crossings, then west.
	const lons: number[] = [];
	const lats: number[] = [];
	for (let i = -1; i <= STOPS.length + 1; i++) {
		const [lat, lon] = stand(i);
		const last = lons.at(-1) ?? lon;
		lons.push(lon - 360 * Math.round((lon - last) / 360));
		lats.push(lat);
	}
	// A group is seen best while it grows: the camera arrives when it is half there.
	const x = clamp(
		at + 0.5 * smoothstep(0, 0.6, at) * smoothstep(STOPS.length, STOPS.length - 0.6, at),
		0,
		STOPS.length
	);
	const i = Math.min(STOPS.length - 1, Math.floor(x));
	const size = lerp(1, frameSize(frame), smoothstep(0, 1.5, at));
	return over(frame, { lat: spline(lats, i, x - i), lon: spline(lons, i, x - i), size });
}
const frameSize = (frame: Frame) => (frame.portrait ? 1.06 : 1.02);

/** A smooth curve through keys at even distances (Catmull–Rom); `keys` has one more at each end. */
function spline(keys: readonly number[], i: number, t: number): number {
	const [a, b, c, d] = [keys[i]!, keys[i + 1]!, keys[i + 2]!, keys[i + 3] ?? keys[i + 2]!];
	const [m, n] = [(c - a) / 2, (d - b) / 2];
	const [t2, t3] = [t * t, t * t * t];
	return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * c + (t3 - t2) * n;
}

/** Longitude at which the line round the equator ends, if it begins at `start`. */
export const endOfLoops = (start: number, loops = TOTAL_LOOPS.exact) => start + 360 * loops;

/**
 * The loops in three-quarter view, with the end of the last one in sight. `k` is how far the
 * camera has come from the last view of all cables; `start` is `Network.loopStart`.
 */
export function loopsView(frame: Frame, k: number, start: number): Pose {
	const from = STOPS.at(-1)!;
	const end = endOfLoops(start);
	const to = end - 22;
	const lon = to + 360 * Math.round((from[1] - to) / 360);
	const t = easeInOut(k);
	return over(frame, {
		lat: lerp(from[0], frame.portrait ? 24 : 27, t),
		lon: lerp(from[1], lon, t),
		size: lerp(frameSize(frame), frame.portrait ? 1 : 1.04, t)
	});
}

/** Close to the end of the last loop, where the loops can be counted. */
export function loopsClose(frame: Frame, start: number): Pose {
	const pose = over(frame, { lat: 12, lon: endOfLoops(start) - 4, size: 1 });
	pose.dist = EARTH_RADIUS + (frame.portrait ? 6.2e6 : 4.4e6);
	return pose;
}

/** Africa and the seas around it, where the longest system lies. */
export const AFRICA: Over = { lat: 6, lon: 22, size: 1.02 };

/**
 * The longest system while it grows. The camera leans towards the growing end and comes to rest
 * over the whole. `grown` 0 to 1; `line` is the way from its beginning to its farthest end.
 */
export function systemView(frame: Frame, grown: number, line: Line | null, whole: Over = AFRICA): Pose {
	const middle = geoToUnit(whole.lat, whole.lon);
	const lean = 0.5 * (1 - smoothstep(0.82, 1, grown));
	if (line && lean > 0) {
		// The average of a stretch around the end: the camera does not follow every bend.
		const mean = new Vector3();
		const p = new Vector3();
		for (let i = -4; i <= 4; i++) mean.add(line.point(clamp(grown, 0, 1) + i * 0.045, p));
		middle
			.multiplyScalar(1 - lean)
			.addScaledVector(mean.normalize(), lean)
			.normalize();
	}
	return over(frame, {
		lat: Math.asin(clamp(middle.y, -1, 1)) / DEG,
		lon: Math.atan2(-middle.z, middle.x) / DEG,
		size: whole.size
	});
}

/** The last picture: the Pacific again, a little closer, with Taiwan and North America at its edges. */
export const LAST: Over = { lat: 30, lon: 184, size: 1.12 };
export const lastView = (frame: Frame): Pose =>
	over(frame, { ...LAST, size: frame.portrait ? 1.02 : LAST.size });
